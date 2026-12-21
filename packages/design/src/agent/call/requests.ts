import type { MessageCatalogue } from '../../react/messages/catalogue';
import type { AgentStore, AgentSnapshot } from '../core/store';
import type { AgentCallRecord as Call, AgentStatusValue, AskUserInput, PresentOptionsInput } from '../core/types';

export const active = (s: AgentStatusValue) => ['thinking', 'working', 'paused', 'waiting'].includes(s);
// Remote tool names can coincide with local tools (including the built-ins).
// Only a backend hold permits a decision. An observed result stands on its own.
export const elsewhere = (c: Call) => c.executes === 'remote' && c.status !== 'failed' &&
  c.status !== 'forming' && c.status !== 'running' && (c.hold !== 'held' || c.status === 'done');
export const waiting = (c: Call) => c.executes === 'remote'
  ? c.hold === 'held' && c.status === 'awaiting' && !c.confirmed
  : ['awaiting', 'handoff', 'conflict'].includes(c.status) ||
    (!!c.previewOnly && c.status === 'done' && c.effect === 'write');
export const target = (c: Call) => c.changes[0]?.target ?? c.targets?.[0];
export function describe(store: AgentStore, c: Call) {
  if (c.executes === 'remote') return c.tool;
  const tool = store.tool(c.tool);
  const title = tool?.title ?? c.tool;
  if (c.input === undefined || c.status === 'forming') return title;
  if (c.tool === 'ask_user') return (c.input as AskUserInput)?.question ?? title;
  if (c.tool === 'present_options') return (c.input as PresentOptionsInput)?.title ?? title;
  try { return tool?.describe?.(c.input) ?? title; }
  catch { return title; }
}

const rank = { physical: 6, irreversible: 5, consequential: 4, reversible: 3, draft: 2, view: 1 };
export const byRisk = (a: Call, b: Call) => rank[b.risk] - rank[a.risk];

export function requests(state: AgentSnapshot, machine = false) {
  const groups = new Map<string, Call[]>();
  for (const c of state.calls) {
    if (!waiting(c) || state.dismissedReviews.has(c.id)) continue;
    if (c.status === 'conflict' && c.endedAt != null && active(state.status) && c.runId === state.session.runId) continue;
    const single = machine || c.status !== 'awaiting' || ['ask_user', 'present_options'].includes(c.tool);
    const id = single ? 'call:' + c.id : JSON.stringify([c.sessionId, c.turnId]);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id)!.push(c);
  }
  return [...groups.values()].map(group => group.sort(byRisk));
}

export function requestTitle(calls: readonly Call[], store: AgentStore, name: string, m: MessageCatalogue['agentCall']) {
  const c = calls[0]!;
  const caller = c.caller?.name ?? name;
  if (c.executes === 'app' && (c.tool === 'ask_user' || c.tool === 'present_options')) return describe(store, c);
  if (!calls.every(item => item.tool === c.tool)) return m.batch(caller, calls.length, store.locale);
  const title = calls.length === 1 || c.executes === 'remote' ? describe(store, c) : store.tool(c.tool)?.title ?? c.tool;
  return m.request(caller, title, calls.length, store.locale);
}

export function outcome(calls: readonly Call[], m: MessageCatalogue['agentCall'], locale: string) {
  const count = (...states: Call['status'][]) => calls.filter(c => states.includes(c.status) && !c.undone).length;
  return m.outcome(count('done'), count('denied', 'cancelled', 'expired', 'conflict'), count('failed'),
    calls.filter(c => c.undone).length, locale);
}

export function progress(state: AgentSnapshot, m: MessageCatalogue['agentDock'], locale: string) {
  const writes = state.calls.filter(c => c.runId === state.session.runId && c.effect === 'write');
  if (state.mode !== 'auto' || !writes.length) return '';
  const done = writes.filter(c => c.endedAt != null).length.toLocaleString(locale);
  return state.session.capped ? m.capped(done) : m.progress(done, writes.length.toLocaleString(locale));
}
