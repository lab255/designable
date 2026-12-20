import type { AgentChange, AgentOptions, RiskClass } from './types';

const ladder: RiskClass[] = ['view', 'draft', 'reversible', 'consequential', 'irreversible', 'physical'];

export function declaration(options: AgentOptions, action: string) {
  if (!Object.hasOwn(options.actions, action)) return;
  const value = options.actions[action];
  return typeof value === 'string' ? { risk: value } : value;
}

/** Compute the ceiling from trusted action ids only. */
export function permission(options: AgentOptions, changes: readonly AgentChange[]) {
  const { purpose, policy } = options;
  const machine = purpose === 'machine';
  let risk: RiskClass = 'view';
  let direct = !machine;
  if (!changes.length || (machine && changes.length > 1)) return;
  for (const change of changes) {
    const action = declaration(options, change.action)?.risk;
    if (!action || !ladder.includes(action)) return;
    if (action === 'physical' && !machine) return;
    if (action === 'irreversible' && purpose !== 'product') return;
    if (action === 'consequential' && purpose === 'marketing') return;
    if (ladder.indexOf(action) > ladder.indexOf(risk)) risk = action;
    const limit = policy?.restrict?.(change);
    if (limit && limit !== 'propose') return { reason: limit.reason };
    if (limit || action === 'consequential' || action === 'irreversible') direct = false;
    if (action === 'reversible' && (changes.length > 1 || (policy?.reversible ?? (purpose === 'marketing' ? 'direct' : 'propose')) !== 'direct')) direct = false;
  }
  return { risk, direct };
}
