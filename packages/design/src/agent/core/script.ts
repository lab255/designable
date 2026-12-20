import type { AgentAdapter, AgentEvent, AgentInput } from './types';

type Timeline = readonly (AgentEvent | { wait: number })[];
/** Deterministic adapter. A wait consumes virtual milliseconds only. */
export function createScriptedAgent(script: Timeline | ((input: AgentInput) => Timeline)) {
  let time = 0;
  const timers = new Set<() => void>();
  return {
    now: () => time,
    advance(ms: number) {
      time += ms;
      for (const tick of timers) tick();
    },
    async *send(input, { signal }) {
      let due = time;
      for (const event of typeof script === 'function' ? script(input) : script) {
        if (signal.aborted) return;
        if (!('wait' in event)) { yield event; continue; }
        due += event.wait;
        if (due > time) await new Promise<void>(resolve => {
          const tick = () => {
            if (!signal.aborted && time < due) return;
            timers.delete(tick);
            signal.removeEventListener('abort', tick);
            resolve();
          };
          timers.add(tick);
          signal.addEventListener('abort', tick);
        });
      }
    },
  } satisfies AgentAdapter & { advance(ms: number): void; now(): number };
}
