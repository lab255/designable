import type { AgentAdapter, AgentContext, AgentEvent, AgentResult, AgentStream, TurnEnding } from '@able.online/design/agent';

type AssistantBlock = { type: string; id?: string };
type Message = { role: 'user'; content: unknown[]; mode: AgentContext['mode'] } |
  { role: 'assistant'; content: AssistantBlock[]; proof: string };
export type Request = { messages: Message[]; tools: string[] };
export type Frame = Exclude<AgentEvent, { type: 'turn.end' }> |
  { type: 'response'; content: AssistantBlock[]; proof: string; reason: TurnEnding; detail?: string };
type Transport = (request: Request, signal: AbortSignal) => AsyncIterable<Frame>;

async function* stream(request: Request, signal: AbortSignal): AsyncGenerator<Frame> {
  const response = await fetch('/__workspace/claude', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request), signal,
  });
  if (!response.ok || !response.body) throw Error('Check the local Claude server and try again.');
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      pending += value;
      const lines = pending.split('\n');
      pending = lines.pop()!;
      for (const line of lines) yield JSON.parse(line);
    }
  } finally { await reader.cancel(); }
}

function resultBlock(result: AgentResult) {
  const problem = result.denial ?? result.error;
  return { type: 'tool_result', tool_use_id: result.id, is_error: problem !== undefined,
    content: problem !== undefined ? problem || 'The person denied this action' :
      JSON.stringify({ input: result.input, output: result.output, children: result.children }) };
}

/** One history per store. Only the store validates schemas, asks for approval and runs tools. */
export function claudeAdapter(transport: Transport = stream): AgentAdapter {
  let conversation: string | undefined;
  let history: Message[] = [];
  let tools: string[] | undefined;
  let outstanding = new Set<string>();
  // The store hands off each result once. Retain it through transport errors
  // without committing the person's prompt to history until a response arrives.
  const queued = new Map<string, AgentResult>();
  let notices: unknown[] = [];
  async function* turn(ctx: AgentContext, results: readonly AgentResult[] = [], text?: string): AgentStream {
    if (ctx.reset || conversation !== ctx.conversationId) {
      conversation = ctx.conversationId;
      history = [];
      outstanding.clear();
      tools = undefined;
      queued.clear();
      notices = [];
    }
    tools ??= ctx.tools.map(t => t.name);
    for (const r of [...ctx.pendingResults ?? [], ...results]) {
      if (outstanding.has(r.id)) queued.set(r.id, r);
    }
    if (queued.size !== outstanding.size) throw Error('A tool still needs a result.');
    const content: unknown[] = [...queued.values()].map(resultBlock);
    notices.push(...ctx.notices ?? []);
    if (notices.length) content.push({ type: 'text', text: 'Later changes: ' + JSON.stringify(notices) });
    if (text !== undefined) {
      const context = ctx.context.map(({ label, target, file }) => ({ label, target, file: file?.name }));
      if (context.length) content.push({ type: 'text', text: 'Workspace context: ' + JSON.stringify(context) });
      if (text.trim() || !content.length) content.push({ type: 'text', text: text || 'Review the current order.' });
    }
    const messages = [...history];
    if (content.length) messages.push({ role: 'user', content, mode: ctx.mode });
    for await (const event of transport({ messages, tools }, ctx.signal)) {
      if (ctx.signal.aborted) return;
      if (event.type === 'response') {
        history = messages;
        outstanding = new Set();
        queued.clear();
        notices = [];
        if (event.reason !== 'declined' && event.content.length) {
          history = [...messages, { role: 'assistant', content: event.content, proof: event.proof }];
          // The fallback model may supersede calls observed during streaming.
          for (const block of event.content) {
            if (block.type === 'tool_use' && block.id) outstanding.add(block.id);
          }
          // A truncated call is never executed. Keep its original block and
          // close it with an error before the next user message or Continue.
          if (event.reason !== 'tool_use') for (const id of outstanding)
            queued.set(id, { id, error: 'The response ended before the tool could run.' });
        }
        yield { type: 'turn.end', reason: event.reason, detail: event.detail };
        return;
      }
      yield event;
    }
    if (!ctx.signal.aborted) throw Error('The Claude stream ended early.');
  }
  return {
    send: ({ text }, ctx) => turn(ctx, [], text),
    respond: (results, ctx) => turn(ctx, results),
    resume: ctx => turn(ctx),
    continue: ctx => turn(ctx, [], 'Continue from the interruption.'),
    confirm() {}, // Only client tools are advertised.
    stop() {}, // The store aborts ctx.signal, including the streaming fetch.
  };
}
