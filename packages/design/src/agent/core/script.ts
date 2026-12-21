import type { AgentAdapter, AgentEvent, AgentInput, AgentResult, ExternalSession } from './types';

type Wait = { wait: number };
export type AgentTimeline = readonly (AgentEvent | Wait)[];
export interface ScriptOptions {
  /** Use wall time in a demo. Tests may still fast-forward a running wait. */
  realtime?: boolean;
  onRespond?(results: readonly AgentResult[]): AgentTimeline | void;
  onConfirm?(id: string, decision: 'allow' | 'deny', message?: string): void;
}

function clock(realtime = false) {
  let time = 0;
  const timers = new Set<() => void>();
  const advance = (ms: number) => {
    time += ms;
    for (const tick of timers) tick();
  };
  function until(due: number, signal: AbortSignal) {
    if (time >= due || signal.aborted) return;
    return new Promise<void>(resolve => {
      const tick = () => {
        if (!signal.aborted && time < due) return;
        clearTimeout(timer);
        timers.delete(tick);
        signal.removeEventListener('abort', tick);
        resolve();
      };
      const timer = realtime ? setTimeout(() => advance(Math.max(0, due - time)), due - time) : undefined;
      timers.add(tick);
      signal.addEventListener('abort', tick);
    });
  }
  return { now: () => time, advance, until };
}

/** A timeline continues after tool results and backend pauses. Each send starts a fresh script. */
export function createScriptedAgent(script: AgentTimeline | ((input: AgentInput) => AgentTimeline), options: ScriptOptions = {}) {
  const { now, advance, until } = clock(options.realtime);
  let events: AgentTimeline = [];
  let position = 0;
  let due = 0;
  async function* turn(signal: AbortSignal) {
    while (!signal.aborted && position < events.length) {
      const event = events[position++]!;
      if ('wait' in event) {
        await until(due += event.wait, signal);
      } else {
        yield event;
        if (event.type === 'turn.end') return;
      }
    }
    if (!signal.aborted) yield { type: 'turn.end', reason: 'complete' } as const;
  }
  return {
    now, advance,
    send(input, { signal }) {
      events = typeof script === 'function' ? script(input) : script;
      position = 0;
      due = now();
      return turn(signal);
    },
    respond(results, { signal }) {
      const next = options.onRespond?.(results);
      if (next) { events = next; position = 0; }
      due = now();
      return turn(signal);
    },
    resume: ({ signal }) => turn(signal),
    confirm: (id, decision, message) => options.onConfirm?.(id, decision, message),
    stop() { position = events.length; },
  } satisfies AgentAdapter & { advance(ms: number): void; now(): number };
}

/** Drive the same promise-based contract as an incoming MCP relay. */
export function createScriptedSession(script: readonly (Wait | { tool: string; input: unknown })[], options: ScriptOptions = {}) {
  const { now, advance, until } = clock(options.realtime);
  return {
    now, advance,
    async play(session: Pick<ExternalSession, 'call'>, signal = new AbortController().signal) {
      const results: unknown[] = [];
      let due = now();
      for (const step of script) {
        if (signal.aborted) break;
        if ('wait' in step) await until(due += step.wait, signal);
        else {
          results.push(await session.call(step.tool, step.input, { signal }));
          due = now();
        }
      }
      return results;
    },
  };
}
