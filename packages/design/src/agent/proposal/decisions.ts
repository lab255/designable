import { isPendingChange } from '../core/store';
import type { ChangeRecord } from '../core/types';

export type AgentDecisions = Record<string, 'accept' | 'reject'>;

/** Unchecked rows stay pending. Only an explicit rejection clears the mark. */
export function decisions(records: readonly ChangeRecord[], action: 'accept' | 'reject'): AgentDecisions {
  return Object.fromEntries(records.filter(isPendingChange).map(r => [r.change.id, action]));
}

export function consequences(records: readonly ChangeRecord[], wording: (id: string) => string | undefined) {
  return Array.from(new Set(records.map(r => wording(r.change.id)).filter(Boolean))).join(' · ');
}
