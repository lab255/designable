import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { createRequire } from 'node:module';
import { createAgentStore } from '@able.online/design/agent';
import type { Connect } from 'vite';
import { fillDeclaration, orderTools } from './src/app/assistant';
import type { Frame, Request } from './src/app/claude';

// The SDK lives only in the optional dev installation. Read its raw SSE
// iterator so malformed eager JSON cannot terminate the SDK snapshot parser.
type Block = { type: string; id?: string; name?: string; input?: unknown; text?: string; tool_use_id?: string;
  thinking?: string; signature?: string; citations?: unknown[]; content?: unknown };
type StreamEvent = { type: string; index: number; content_block?: Block;
  delta?: { type: string; text?: string; partial_json?: string; stop_reason?: string;
    thinking?: string; signature?: string; citation?: unknown; content?: unknown } };
type Client = { beta: { messages: { create(params: object, options: { signal: AbortSignal }): Promise<AsyncIterable<StreamEvent>> } } };
const endings = { tool_use: 'tool_use', end_turn: 'complete', stop_sequence: 'complete',
  max_tokens: 'cut_off', refusal: 'declined', pause_turn: 'paused', model_context_window_exceeded: 'failed' } as const;
const system = 'You assist with Quayside sample orders. Files stay local. Only PO-2291.pdf has sample data. ' +
  'Compare with present_options. Never assume a change succeeded.';
const declarations = [...createAgentStore({ purpose: 'product', tools: orderTools }).getTools(), fillDeclaration];
const catalogue = new Map(declarations.map(({ name, description, input }) => [name,
  { name, description, input_schema: input, eager_input_streaming: true }]));

// The browser holds the transcript. Only accept assistant blocks previously
// issued by this server for this tool list, including opaque thinking metadata.
const secret = randomBytes(32);
function attest(tools: string[], content: unknown[]) {
  return createHmac('sha256', secret).update(JSON.stringify([tools, content])).digest();
}
class BadRequest extends Error {}
function check(condition: unknown): asserts condition {
  if (!condition) throw new BadRequest();
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function keys(value: object, allowed: string[]) {
  return Object.keys(value).every(key => allowed.includes(key));
}
function parameters(request: Request) {
  check(record(request) && keys(request, ['tools', 'messages']) && Array.isArray(request.tools) &&
    request.tools.length === new Set(request.tools).size && request.tools.every(name => catalogue.has(name)) &&
    Array.isArray(request.messages) && request.messages[0]?.role === 'user');
  const messages: { role: string; content: unknown[] | string }[] = [];
  let mode: string | undefined;
  const pending = new Set<string>();
  for (const [index, message] of request.messages.entries()) {
    check(record(message) && Array.isArray(message.content) && message.content.length);
    const { role, content } = message;
    if (role === 'assistant') {
      check(keys(message, ['role', 'content', 'proof']) && typeof message.proof === 'string' &&
        /^[a-f0-9]{64}$/.test(message.proof) &&
        timingSafeEqual(attest(request.tools, content), Buffer.from(message.proof, 'hex')));
      for (const block of content) {
        check(record(block));
        if (block.type === 'tool_use') {
          check(typeof block.id === 'string' && !pending.has(block.id));
          pending.add(block.id);
        }
      }
      messages.push({ role, content });
      continue;
    }
    check(role === 'user' && keys(message, ['role', 'content', 'mode']) && ['ask','assist','auto'].includes(message.mode));
    for (const block of content) {
      check(record(block));
      if (block.type === 'text') {
        check(!pending.size && keys(block, ['type', 'text']) && typeof block.text === 'string');
      } else {
        check(block.type === 'tool_result' && keys(block, ['type','tool_use_id','is_error','content']) &&
          typeof block.content === 'string' && typeof block.is_error === 'boolean' &&
          typeof block.tool_use_id === 'string' && pending.delete(block.tool_use_id));
      }
    }
    check(!pending.size);
    messages.push({ role, content });
    // Mid-conversation system instructions belong after the user message,
    // including its tool results. Never interpolate arbitrary client text.
    // A refusal leaves adjacent user turns. A system instruction may
    // precede an assistant turn or end the array, never precede another user.
    if (mode !== message.mode && request.messages[index + 1]?.role !== 'user') {
      mode = message.mode;
      messages.push({ role: 'system', content: 'Current mode: ' + mode });
    }
  }
  check(!pending.size);
  return { system, messages, tools: request.tools.map(name => catalogue.get(name)!) };
}

export async function* reply(client: Client, request: Request, signal: AbortSignal): AsyncGenerator<Frame> {
  const response = await client.beta.messages.create({
    ...parameters(request), model: 'claude-opus-5-5', thinking: { type: 'adaptive' }, max_tokens: 64000,
    output_config: { effort: 'high' }, stream: true, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
  }, { signal });
  const blocks: Block[] = [];
  const ready = new Map<number, Extract<Frame, { type: 'call.ready' }>>();
  let json = '';
  let stop: string | undefined;
  for await (const { type, index, content_block, delta } of response) {
    if (signal.aborted) return;
    if (type === 'content_block_start' && content_block) {
      blocks[index] = { ...content_block };
      json = '';
      if (content_block.type === 'tool_use' && content_block.id && content_block.name)
        yield { type: 'call.start', id: content_block.id, tool: content_block.name, executes: 'app' };
    }
    const block = blocks[index];
    if (type === 'content_block_delta' && block && delta) {
      if (delta.type === 'text_delta' && delta.text) {
        block.text = (block.text ?? '') + delta.text;
        yield { type: 'text', delta: delta.text };
      }
      if (delta.type === 'thinking_delta') block.thinking = (block.thinking ?? '') + delta.thinking;
      if (delta.type === 'signature_delta') block.signature = delta.signature;
      if (delta.type === 'citations_delta') (block.citations ??= []).push(delta.citation);
      if (delta.type === 'compaction_delta') block.content = delta.content;
      if (delta.type === 'input_json_delta' && delta.partial_json && block.id) {
        json += delta.partial_json;
        yield { type: 'call.input', id: block.id, fragment: delta.partial_json };
      }
    }
    if (type === 'content_block_stop' && block?.type === 'tool_use' && block.id) {
      // Keep the received start block intact on invalid JSON. Report the raw
      // fragments only in the error result, never as substitute tool input.
      try {
        if (json) block.input = JSON.parse(json);
      } catch {
        ready.set(index, { type: 'call.ready', id: block.id, error: JSON.stringify({ INVALID_JSON: json }) });
        continue;
      }
      ready.set(index, { type: 'call.ready', id: block.id, input: block.input });
    }
    if (type === 'message_delta' && delta?.stop_reason) stop = delta.stop_reason;
    if (type === 'message_stop' && stop) {
      const reason = endings[stop as keyof typeof endings] ?? 'failed';
      // A fallback can supersede a whole client call after its block
      // stopped. Never release that call to the store for execution.
      // https://platform.claude.com/docs/en/build-with-claude/refusals-and-fallback/server-side-fallback/responses
      const boundary = blocks.findLastIndex(b => b.type === 'fallback');
      const content = reason === 'declined' ? [] : blocks.filter((b, i) => {
        if (i >= boundary) return true;
        if (b.type === 'server_tool_use') return blocks.some(r => r.tool_use_id === b.id);
        return !['tool_use', 'thinking', 'redacted_thinking', 'connector_text'].includes(b.type);
      });
      if (reason === 'tool_use') for (const [i, event] of ready) {
        yield i < boundary ? { type: 'call.ready', id: event.id, error: 'Withdrawn during model fallback.' } : event;
      }
      const detail = stop === 'model_context_window_exceeded' ? 'The conversation is full. Start a new conversation.' : undefined;
      yield { type: 'response', reason, content, proof: attest(request.tools, content).toString('hex'), detail };
      return;
    }
  }
  throw Error('Incomplete Claude response.');
}

export function claudeRoute(apiKey: string, fetch?: typeof globalThis.fetch): Connect.NextHandleFunction {
  const require = createRequire(new URL('../../.cache/claude-workspace/package.json', import.meta.url));
  const { Anthropic } = require('@anthropic-ai/sdk');
  const client: Client = new Anthropic({ apiKey, fetch, logLevel: 'off' });
  return async (req, res) => {
    const host = req.headers.host;
    if (!host || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) ||
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
        req.headers.origin !== 'http://' + host || req.method !== 'POST' || req.headers['content-type'] !== 'application/json') {
      res.writeHead(403).end();
      return;
    }
    const controller = new AbortController();
    res.on('close', () => controller.abort());
    try {
      let body = '';
      let bytes = 0;
      req.setEncoding('utf8');
      for await (const chunk of req) {
        bytes += Buffer.byteLength(chunk);
        if (bytes > 1_000_000) { res.writeHead(413).end(); return; }
        body += chunk;
      }
      let request: Request;
      try { request = JSON.parse(body); } catch { throw new BadRequest(); }
      res.setHeader('Content-Type', 'application/x-ndjson');
      res.setHeader('Cache-Control', 'no-store');
      for await (const frame of reply(client, request, controller.signal)) res.write(JSON.stringify(frame) + '\n');
      res.end();
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof BadRequest) { res.writeHead(400).end(); return; }
      const status = record(error) && typeof error.status === 'number' ? error.status : undefined;
      console.error('Claude request failed', error instanceof Error ? error.constructor.name : 'Error', status ?? 'no status');
      if (!res.headersSent) res.writeHead(502);
      res.end();
    }
  };
}
