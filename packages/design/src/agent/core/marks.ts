import type { AgentCallRecord, AgentChange, AgentMessage, AgentSource, TargetState } from './types';

export interface AgentMark {
  state: Exclude<TargetState, 'idle'>;
  call?: AgentCallRecord;
  change?: AgentChange;
  source?: AgentSource;
  number?: number;
}

function stateOf(c: AgentCallRecord): AgentMark['state'] | undefined {
  if (c.undone) return;
  switch (c.status) {
    case 'forming': return 'looking';
    case 'running': return 'applying';
    case 'handoff': return 'proposed';
    case 'conflict': return 'conflict';
    case 'failed': return 'failed';
    case 'awaiting':
      if (c.tool === 'ask_user') return 'question';
      return c.tool === 'present_options' || c.previewOnly ? 'preview' : 'proposed';
    case 'done':
      if (c.previewOnly) return 'preview';
      if (c.executes === 'remote' || c.tool === 'show_target') return 'evidence';
      if (c.effect === 'write' && !c.undoUnavailable) return 'changed';
  }
}

/** Latest active marks take precedence over history. A remounted row reads this synchronously. */
export function marks(calls: readonly AgentCallRecord[], messages: readonly AgentMessage[], dismissedReviews?: ReadonlySet<string>) {
  const result = new Map<string, AgentMark>();
  for (const m of messages) m.sources?.forEach((source, i) => {
    if (source.target) result.set(source.target, { state: 'evidence', source, number: i + 1 });
  });
  for (const call of calls) {
    if (dismissedReviews?.has(call.id)) continue;
    const state = stateOf(call);
    if (!state) continue;
    const targets = new Set([...call.targets ?? [], ...call.changes.map(c => c.target)]);
    for (const target of targets) {
      const change = call.changes.find(c => c.target === target);
      if (state === 'changed' && !change) continue;
      const preview = state === 'question' && !call.targets?.includes(target);
      result.set(target, { state: preview ? 'preview' : state, call, change });
    }
  }
  return result;
}
