import type { AgentCallRecord, AgentNotice, AgentResult } from './types';

function resultOf(id: string, c: AgentCallRecord): AgentResult {
  return { id, input: c.input, output: c.output, error: c.error ?? c.denial, denial: c.denial };
}

function noticeOf(id: string, c: AgentCallRecord): AgentNotice {
  return { ...resultOf(id, c), tool: c.tool, status: c.status, undone: c.undone,
    ...(c.parentId && { childId: c.id, changes: c.changes }) };
}

/** Only app-executed wire calls own a tool result. Children and external
 * sessions have a different recipient. Index by local id even when wire ids repeat. */
export class Outcomes {
  private open = new Map<string, string>();
  private delivered = new Map<string, string>();
  private notices: AgentNotice[] = [];
  private children = new Map<string, string[]>();
  child(parent: string, child: string) {
    if (this.open.has(parent)) this.children.set(parent, [...this.children.get(parent) ?? [], child]);
  }
  result(id: string, c: AgentCallRecord, call: (id: string) => AgentCallRecord | undefined) {
    const result = resultOf(id, c);
    const children = this.children.get(c.id);
    if (children) result.children = children.map(child => noticeOf(id, call(child)!));
    return result;
  }
  start(local: string, wire: string) { this.open.set(local, wire); }
  sent(ids: Iterable<string>) {
    for (const local of ids) {
      const wire = this.open.get(local);
      if (wire !== undefined) this.delivered.set(local, wire);
      this.open.delete(local);
      this.children.delete(local);
    }
  }
  changed(c: AgentCallRecord) {
    const id = this.delivered.get(c.parentId ?? c.id);
    if (id === undefined) return;
    this.notices.push(noticeOf(id, c));
  }
  /** Snapshot before starting a send. A write that outlasts Stop may still
   * be running. Its eventual outcome then belongs to the notices channel. */
  next(call: (id: string) => AgentCallRecord | undefined, incomplete: string, interrupted: string) {
    const pendingResults: AgentResult[] = [];
    const ids = [...this.open.keys()];
    const notices = [...this.notices];
    for (const id of ids) {
      const c = call(id)!;
      const result = this.result(this.open.get(id)!, c, call);
      const writing = c.status === 'running' && c.effect === 'write' ||
        result.children?.some(child => child.status === 'running');
      if (c.inReview || writing) result.error = interrupted;
      else if (c.endedAt == null || c.status === 'cancelled') result.error ??= incomplete;
      pendingResults.push(result);
    }
    return { pendingResults, notices, sent: () => {
      this.sent(ids);
      this.notices.splice(0, notices.length);
    } };
  }
}
