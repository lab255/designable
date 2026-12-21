import type { Purpose } from '../../kit';
import { scopeOf } from './registry';
import type { AgentCallRecord, AgentGrant, AgentMode, AgentPolicy, AgentTool, BackendDecision } from './types';

export function modesFor(purpose: Purpose, modes?: readonly AgentMode[], policy?: AgentPolicy): AgentMode[] {
  if (policy?.blocked) return ['ask'];
  const available: AgentMode[] = ['ask', 'assist'];
  if (purpose === 'product') available.push('auto');
  return available.filter(mode => mode === 'ask' || !modes || modes.includes(mode));
}

export function grantable(tool: AgentTool, policy?: AgentPolicy) {
  return ['view', 'draft', 'reversible'].includes(tool.risk) && (policy?.grantable?.(tool) ?? true);
}

export interface Permission {
  decision: NonNullable<AgentCallRecord['decision']>;
  decidedBy: NonNullable<AgentCallRecord['decidedBy']>;
  reason?: string;
  /** In Ask a write gets a dry run and an immediate result. Only Apply may commit it. */
  previewOnly?: boolean;
}

function ceiling(call: AgentCallRecord, mode: AgentMode, purpose: Purpose, grants: readonly AgentGrant[],
  policy: AgentPolicy, tool: AgentTool): Permission {
  const machine = purpose === 'machine';
  const run = { decision: 'run', decidedBy: 'mode' } as const;
  const ask = { decision: 'ask', decidedBy: 'mode' } as const;
  const refuse = { decision: 'refuse', decidedBy: 'policy' } as const;
  const handoff = { decision: 'handoff', decidedBy: 'mode' } as const;
  if (tool.risk === 'physical') return machine && tool.effect === 'write' ? handoff : refuse;
  if (tool.effect === 'read' || tool.effect === 'preview') return run;
  if (tool.effect !== 'write') return refuse;
  if (tool.risk === 'view') return machine ? ask : run;
  if (tool.risk === 'irreversible') return purpose === 'product' && mode !== 'ask' ? handoff : refuse;
  if (tool.risk === 'consequential' && purpose === 'marketing') return handoff;
  if (mode === 'ask') return { ...ask, previewOnly: true };
  if (tool.risk === 'consequential' || machine) return ask;
  if (tool.risk === 'draft') return run;
  if (tool.risk !== 'reversible') return refuse;
  if (!tool.undo) return ask;
  const scopes = [...call.changes.map(c => c.target), ...call.targets ?? []].map(scopeOf);
  const within = (allowed?: readonly string[]) => scopes.length > 0 && scopes.every(s => allowed?.includes(s));
  if (grantable(tool, policy) && grants.some(g => g.tool === tool.name && g.caller === call.caller?.name &&
    g.sessionId === (call.caller ? call.sessionId : undefined) &&
    (g.duration === 'conversation' || (g.duration === 'always' && !call.caller)) &&
    (g.scope == null || within([g.scope])))) return { decision: 'run', decidedBy: 'grant' };
  return mode === 'auto' && within(policy.auto?.scopes) ? run : ask;
}

/** App declarations set the ceiling. A backend or policy may only lower it. */
export function permission(call: AgentCallRecord, mode: AgentMode, purpose: Purpose, grants: readonly AgentGrant[],
  policy: AgentPolicy = {}, backend?: BackendDecision, tool?: AgentTool): Permission {
  if (backend?.decision === 'deny') return { decision: 'refuse', decidedBy: 'backend', reason: backend.reason };
  if (call.executes === 'remote') {
    const held = call.hold ? call.hold === 'held' : backend?.decision === 'ask';
    if (!held || call.confirmed) return { decision: 'run', decidedBy: 'backend' };
    const limit = policy.restrict?.(call);
    if (limit && limit !== 'ask') return { decision: 'refuse', decidedBy: 'policy', reason: limit.refuse };
    if (call.effect !== 'read' && call.effect !== 'preview') {
      if (policy.blocked) return { decision: 'refuse', decidedBy: 'policy', reason: policy.blocked };
      if (mode === 'ask' || call.risk === 'physical' ||
        purpose !== 'product' && ['irreversible', 'consequential'].includes(call.risk))
        return { decision: 'refuse', decidedBy: 'policy' };
    }
    return { decision: 'ask', decidedBy: 'backend' };
  }
  if (!tool || tool.name !== call.tool || tool.risk !== call.risk || tool.effect !== call.effect)
    return { decision: 'refuse', decidedBy: 'policy' };
  if (policy.blocked && tool.effect === 'write') return { decision: 'refuse', decidedBy: 'policy', reason: policy.blocked };
  if (mode === 'auto' && (purpose !== 'product' || call.caller)) mode = 'assist';
  if (call.caller && policy.external?.maxMode === 'ask') mode = 'ask';
  const result = ceiling(call, mode, purpose, grants, policy, tool);
  const limit = policy.restrict?.(call);
  if (limit && limit !== 'ask') return { decision: 'refuse', decidedBy: 'policy', reason: limit.refuse };
  if (result.decision !== 'run') return result;
  if (backend?.decision === 'ask') return { decision: 'ask', decidedBy: 'backend', reason: backend.reason };
  if (limit === 'ask') return { decision: 'ask', decidedBy: 'policy' };
  return result;
}
