import type { AgentCallRecord, AgentChange, AgentOption } from './types';

/** Keep the edited target out of every alternative, even after Adjust or Current. */
export class Comparison {
  calls = new Map<string, AgentCallRecord[]>();
  private excluded = new Set<string>();
  private pending = new Map<string, symbol>();

  begin(id: string) {
    const token = Symbol();
    this.pending.set(id, token);
    return () => {
      if (this.pending.get(id) !== token) return false;
      this.pending.delete(id);
      return true;
    };
  }
  adjusting(id: string) { return this.pending.has(id); }
  drop(target: string) {
    if (this.excluded.has(target)) return false;
    this.excluded.add(target);
    return true;
  }
  remaining(id: string, edited?: ReadonlySet<string>) {
    const keep = (target: string) => !this.excluded.has(target) && !edited?.has(target);
    return this.calls.get(id)?.flatMap(call => {
      const changes = call.changes.filter(ch => keep(ch.target));
      if (changes.length === call.changes.length) return [call];
      if (!changes.length || call.risk === 'physical' || call.risk === 'irreversible') return [];
      return [{ ...call, changes, targets: call.targets?.filter(keep) }];
    });
  }
  options(): AgentOption[] {
    return Array.from(this.calls.keys(), id => ({
      id, changes: this.remaining(id)!.flatMap(call => call.changes),
    }));
  }
}

export function splitDraft(call: AgentCallRecord, claimed: AgentChange[], id: string) {
  const free = call.changes.filter(ch => !claimed.includes(ch));
  return {
    held: { changes: claimed, targets: claimed.map(ch => ch.target) },
    available: { ...call, id, parentId: call.id, changes: free, targets: free.map(ch => ch.target) },
  };
}
