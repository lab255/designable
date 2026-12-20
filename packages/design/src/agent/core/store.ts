import { enMessages } from '../../react/messages/catalogue';
import { declaration, permission } from './policy';
import { scopeOf, TargetRegistry } from './registry';
import type {
  AgentActions, AgentChange, AgentContextItem, AgentInput, AgentMessage, AgentOptions, AgentProposal,
  AgentRun, AgentValue, ChangeRecord, TargetState,
} from './types';

export interface AgentSnapshot {
  runs: readonly AgentRun[];
  run: AgentRun;
  messages: readonly AgentMessage[];
  proposals: readonly AgentProposal[];
  changes: ReadonlyMap<string, ChangeRecord>;
  offline: boolean;
  located?: string;
}

export interface PaneBridge {
  element(): HTMLElement | null;
  open(changeId?: string): void;
  beforeShow?(): Promise<void> | void;
  shortcut?: boolean | { key?: string };
}
interface CommitOptions {
  operator?: boolean;
  confirmed?: boolean;
  edited?: AgentValue;
  useSuggestion?: boolean;
}
type Refusal = {
  reason: string;
  effect?: 'fail' | 'check' | 'refresh' | 'editing';
  change?: AgentChange;
};
type Prepared = { actions: AgentActions; changes: AgentChange[] };

const idle: AgentRun = { id: '', status: 'idle', steps: [] };
const same = (a: AgentValue, b: AgentValue) => a.value === b.value && a.unit === b.unit;
/** Superseded suggestions remain in history without keeping a run waiting. */
export function isPendingChange(r: ChangeRecord) {
  return r.supersededBy === undefined && ['suggested', 'failed', 'conflict', 'stale'].includes(r.status);
}
const message = (error: unknown, fallback: string) => error instanceof Error && error.message || fallback;

export class AgentStore {
  readonly registry = new TargetRegistry();
  readonly scopes = new Map<string, AgentActions>();
  private writing = new Set<string>();
  private claims = new Map<string, number>();
  private listeners = new Set<() => void>();
  private state: AgentSnapshot;
  private serial = 0;
  private noticeId = 0;
  private targets = new Map<string, ChangeRecord>();
  private rowRefs = new Map<string, (node: HTMLElement | null) => void | (() => void)>();
  private active?: AbortController;
  private queue: AgentMessage[] = [];
  pane?: PaneBridge;
  consoleFocus?: HTMLElement;
  strings = enMessages.agentCore;
  locale = 'en';
  announce?: (text: string, options?: { delay?: number }) => void;
  constructor(public options: AgentOptions) {
    this.state = { runs: [], run: idle, messages: [], proposals: [], changes: new Map(), offline: !!options.offline };
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private update(patch: Partial<AgentSnapshot>) {
    if (patch.changes) {
      // Build the latest visible mark once per change, not once per rendered row.
      this.targets.clear();
      for (const r of patch.changes.values()) {
        if (!r.reviewed && r.status !== 'undone' && r.status !== 'rejected') this.targets.set(r.change.target, r);
      }
    }
    this.state = { ...this.state, ...patch };
    this.listeners.forEach(fn => fn());
  }
  private now = () => this.options.now?.() ?? Date.now();
  private setRun(run: AgentRun) {
    this.update({ run, runs: [...this.state.runs.filter(r => r.id !== run.id), run] });
  }
  private record(id: string, patch: Partial<ChangeRecord>) {
    const changes = new Map(this.state.changes);
    const next = { ...changes.get(id)!, ...patch };
    changes.set(id, next);
    this.update({ changes });
    if (patch.error) this.announce?.(patch.error, { delay: 150 });
    if (['rejected', 'applied', 'undone'].includes(patch.status ?? '')) this.options.adapter?.onDecision?.(next);
  }
  private settle() {
    if (this.state.run.status === 'waiting' && !Array.from(this.state.changes.values()).some(isPendingChange))
      this.setRun({ ...this.state.run, status: 'done' });
  }
  registerAgentTarget = this.registry.registerAgentTarget;
  waitForTarget = this.registry.waitForTarget;
  locate = (located?: string) => { if (this.state.located !== located) this.update({ located }); };
  show = async (id: string) => {
    await this.pane?.beforeShow?.();
    const result = await this.registry.reveal(id, this.strings.unavailable, this.options.purpose === 'machine');
    if (result.status === 'shown') {
      this.locate(id);
      result.node.addEventListener('blur', () => {
        if (this.state.located === id) this.locate();
      }, { once: true });
    }
    return result;
  };
  open = (changeId?: string) => this.pane?.open(changeId);
  claim = (target: string) => {
    this.claims.set(target, (this.claims.get(target) ?? 0) + 1);
    let held = true;
    return () => {
      if (!held) return;
      held = false;
      const count = this.claims.get(target)!;
      if (count > 1) this.claims.set(target, count - 1);
      else this.claims.delete(target);
      this.refresh(target);
    };
  };
  private busy(target: string) {
    const registered = this.registry.nodes.get(target);
    const node = registered?.closest('[data-grid-column], [role=gridcell]') ?? registered;
    const focus = node?.ownerDocument.activeElement;
    return this.writing.has(target) || this.claims.has(target) || !!(node && focus && node.contains(focus) && !focus.closest('.able-AgentMarker'));
  }
  target = (id: string) => this.targets.get(id);
  /** Hook-free attributes for a row factory. React 19 releases the node on unmount. */
  targetAttributes = (id: string) => {
    const r = this.target(id);
    const state: TargetState = !r || r.status === 'undone' ? 'idle' : r.status === 'accepted' ? 'applying' : r.status;
    const ref = this.rowRefs.get(id) ?? ((node: HTMLElement | null) => {
      if (!node) return;
      this.rowRefs.set(id, ref);
      const detach = this.registerAgentTarget(id, node);
      const leave = (event: FocusEvent) => {
        if (node.contains(event.relatedTarget as Node)) return;
        this.refresh(id);
        const current = this.target(id);
        if (current?.status === 'applied') this.review(current.change.id);
      };
      node.addEventListener('focusout', leave);
      return () => {
        node.removeEventListener('focusout', leave);
        if (this.registry.nodes.get(id) === node) this.rowRefs.delete(id);
        detach();
      };
    });
    return { ref, 'data-agent-target': id, 'data-agent-state': state,
      'data-agent-located': this.state.located === id || undefined };
  };
  private issue(change: AgentChange) {
    const { purpose, policy } = this.options;
    const actions = this.scopes.get(scopeOf(change.target));
    if (this.state.offline) return this.strings.offline;
    if (policy?.blocked) return policy.blocked;
    if (purpose === 'machine' && declaration(this.options, change.action)?.risk !== 'view' && !actions?.check) return this.strings.stale;
    return actions?.check?.(change);
  }
  /** Re-read after a local commit, remote update or change in machine conditions. */
  refresh = (target?: string) => {
    for (const [id, r] of this.state.changes) {
      const { change } = r;
      if (r.resolution || r.supersededBy !== undefined || (target && target !== change.target)) continue;
      const actions = this.scopes.get(scopeOf(change.target));
      if (!actions) {
        if (this.state.offline && this.options.purpose === 'machine' && isPendingChange(r) && r.status !== 'stale')
          this.record(id, { status: 'stale', error: this.strings.offline });
        continue;
      }
      const current = actions.read(change.target);
      if (r.status === 'applied' && !r.current && !same(current, change.after)) {
        const manual = same(current, change.before);
        this.record(id, { reviewed: true, current, status: manual ? 'rejected' : 'applied',
          undoUnavailable: manual ? this.strings.manual : this.strings.later });
      } else if (isPendingChange(r) && r.status !== 'stale') {
        const issue = this.options.purpose === 'machine' && this.issue(change);
        if (issue) this.record(id, { status: 'stale', error: issue, current });
        // The value came back to the one the agent saw: the suggestion holds again.
        else if (r.status === 'conflict' && same(current, change.before))
          this.record(id, { status: 'suggested', current: undefined, error: undefined });
        else if (!same(current, change.before) && (!r.current || !same(current, r.current)))
          this.record(id, { status: 'conflict', current, error: this.strings.changed });
      }
    }
  };
  private notice(text: string) {
    const notice: AgentMessage = { id: 'notice-' + ++this.noticeId, runId: this.state.run.id,
      role: 'notice', time: this.now(), status: 'complete', text };
    this.update({ messages: [...this.state.messages.filter(m => m.status !== 'queued'), notice, ...this.queue] });
    this.announce?.(text, { delay: 150 });
  }
  private async submit(proposal: AgentProposal, direct: boolean) {
    const changes = structuredClone(proposal.changes);
    const decision = permission(this.options, changes);
    const ids = changes.map(c => c.id);
    if (!decision?.risk || this.options.policy?.blocked ||
      this.state.proposals.some(p => p.id === proposal.id) || ids.some(id => this.state.changes.has(id)) ||
      new Set(ids).size !== ids.length || new Set(changes.map(c => c.target)).size !== ids.length)
      return this.notice(this.options.policy?.blocked ?? decision?.reason ?? this.strings.refused);
    const risk = decision.risk;
    const act = direct && decision.direct && !this.state.offline &&
      (risk !== 'reversible' || changes.every(c => !!this.scopes.get(scopeOf(c.target))?.undo)) &&
      changes.every(c => !this.busy(c.target) && this.scopes.has(scopeOf(c.target)));
    const records = new Map(this.state.changes);
    // Publish replacements in the same snapshot as the new proposal. A refused
    // proposal must never invalidate an earlier suggestion.
    const replacements = new Map(changes.map(c => [c.target, c.id]));
    for (const [id, record] of records) {
      const supersededBy = replacements.get(record.change.target);
      if (supersededBy !== undefined && isPendingChange(record)) {
        records.set(id, { ...record, status: 'stale', reviewed: true, supersededBy, error: this.strings.superseded });
      }
    }
    for (const change of changes) records.set(change.id, {
      change, risk, direct: act, proposalId: proposal.id, status: 'suggested',
    });
    this.update({ proposals: [...this.state.proposals, { ...proposal, changes, risk }], changes: records });
    for (const c of changes) this.refresh(c.target);
    const suggestions = changes.filter(c => this.state.changes.get(c.id)?.status === 'suggested');
    if (act && suggestions.length === changes.length) await this.accept(ids);
    else if (suggestions.length) this.announce?.(this.strings.proposed(suggestions.length, this.locale), { delay: 150 });
    return proposal.id;
  }
  private single(change: AgentChange): AgentProposal {
    return { id: change.id, finding: change.label, changes: [change], risk: 'view' };
  }
  propose = async (proposal: AgentProposal, direct = false) => { await this.submit(proposal, direct); };
  act = (change: AgentChange) => this.propose(this.single(change), true);
  reject = (id: string) => {
    const record = this.state.changes.get(id);
    if (!record || !isPendingChange(record)) return;
    this.record(id, { status: 'rejected', error: undefined });
    this.announce?.(this.strings.rejected, { delay: 150 });
    this.settle();
  };
  /** Record a completed host confirmation without performing a write or offering Undo. */
  resolve = (id: string, resolution: 'done-by-person'): boolean => {
    const record = this.state.changes.get(id);
    if (resolution !== 'done-by-person' || !record || record.risk !== 'irreversible' || !isPendingChange(record)) return false;
    this.record(id, { status: 'applied', resolution, reviewed: true, direct: false, appliedAt: this.now(),
      error: undefined, current: undefined, undoUnavailable: this.strings.unavailable });
    this.settle();
    return true;
  };
  review = (id: string) => {
    if (this.state.changes.get(id)?.status === 'applied') this.record(id, { reviewed: true });
  };
  edit = (id: string) => {
    const record = this.state.changes.get(id);
    if (record && isPendingChange(record) && record.status !== 'stale' && record.risk !== 'irreversible') this.scopes.get(scopeOf(record.change.target))?.edit?.(record.change);
  };
  accept = (ids: string | readonly string[], options: { confirmed?: boolean; edited?: AgentValue; useSuggestion?: boolean } = {}) =>
    this.commit(ids, 'apply', { confirmed: options.confirmed, edited: options.edited, useSuggestion: options.useSuggestion });
  /** Only call from the host's guarded operator control, after its deliberate gesture. */
  confirmOnScreen = (id: string) => this.commit(id, 'apply', { operator: true });
  undo = (ids: string | readonly string[], options: { confirmed?: boolean } = {}) =>
    this.commit(ids, 'undo', { confirmed: options.confirmed });
  /** Host-authored wording for an individual change, including a change inside a batch. */
  consequence = (id: string): string | undefined => {
    const change = this.state.changes.get(id)?.change;
    if (!change) return;
    const text = declaration(this.options, change.action)?.consequence;
    return typeof text === 'function' ? text(change) : text;
  };
  /** The original batch and the current policy can each require confirmation. */
  requiresConfirmation = (id: string) => {
    const r = this.state.changes.get(id);
    return !!r && (r.risk === 'consequential' || declaration(this.options, r.change.action)?.risk === 'consequential');
  };
  /** Eligibility to start review. Confirmation is still enforced at commit time. */
  canAccept = (ids: string | readonly string[], options: { useSuggestion?: boolean } = {}): true | string => {
    const result = this.prepare(ids, 'apply', { confirmed: true, useSuggestion: options.useSuggestion });
    return 'reason' in result ? result.reason : true;
  };
  canUndo = (ids: string | readonly string[]): true | string => {
    const result = this.prepare(ids, 'undo', { confirmed: true });
    return 'reason' in result ? result.reason : true;
  };
  decide = async (decisions: Record<string, 'accept' | 'reject'>, confirmed = false): Promise<boolean> => {
    const accept = [];
    for (const [id, action] of Object.entries(decisions)) {
      if (action === 'reject') this.reject(id);
      else if (action === 'accept') accept.push(id);
    }
    if (!accept.length) return true;
    return this.accept(accept, { confirmed });
  };
  /** The same checks serve affordances and the transaction. Probing never changes state. */
  private prepare(input: string | readonly string[], direction: 'apply' | 'undo', options: CommitOptions): Prepared | Refusal {
    const ids = typeof input === 'string' ? [input] : input;
    const undo = direction === 'undo';
    const machine = this.options.purpose === 'machine';
    const refused = { reason: this.strings.refused };
    if (options.operator && !machine) return refused;
    if (!ids.length || new Set(ids).size !== ids.length) return refused;
    if (this.state.offline) return { reason: this.strings.offline };
    if (machine && undo) return refused;
    const records: ChangeRecord[] = [];
    for (const id of ids) {
      const r = this.state.changes.get(id);
      if (r?.supersededBy !== undefined) return { reason: r.error ?? this.strings.superseded };
      if (!r || (undo ? r.status !== 'applied' : !isPendingChange(r))) return { reason: this.strings.unavailable };
      if (undo && r.undoUnavailable) return { reason: r.undoUnavailable };
      if (r.status === 'stale') return { reason: r.error ?? this.strings.stale };
      if (r.status === 'conflict' && (!options.useSuggestion || machine)) return { reason: this.strings.changed };
      if (r.risk === 'irreversible' || (r.risk === 'physical' && !options.operator) ||
        (machine && r.risk !== 'view' && !options.operator) ||
        (!machine && this.requiresConfirmation(id) && !options.confirmed)) return refused;
      if (this.writing.has(r.change.target)) return { reason: this.strings.editing };
      records.push(r);
    }
    const scope = scopeOf(records[0]!.change.target);
    const actions = this.scopes.get(scope);
    const changes = records.map(r => ({
      ...r.change, before: options.useSuggestion && r.status === 'conflict' && r.current ? r.current : r.change.before,
      after: options.edited ?? r.change.after,
    }));
    if (!actions || (undo && !actions.undo)) return { reason: this.strings.unavailable, effect: 'fail' };
    if (ids.length > 1 && (!actions.applyBatch || changes.some(c => scopeOf(c.target) !== scope) ||
      new Set(changes.map(c => c.target)).size !== ids.length || options.edited))
      return { reason: this.strings.atomic, effect: 'fail' };
    const allowed = permission(this.options, changes);
    if (!allowed?.risk || allowed.risk === 'irreversible' ||
        (allowed.risk === 'physical' && !options.operator) ||
        (allowed.risk === 'consequential' && !options.confirmed && !options.operator))
      return { reason: allowed?.reason ?? this.strings.refused };
    for (const change of changes) {
      const issue = this.issue(change);
      if (issue) return { reason: issue, effect: 'check', change };
      const current = actions.read(change.target);
      if (!same(current, undo ? change.after : change.before))
        return { reason: undo ? this.strings.later : this.strings.changed, effect: 'refresh', change };
      if (this.busy(change.target) && !options.edited && !options.operator)
        return { reason: this.strings.editing, effect: 'editing', change };
    }
    return { actions, changes };
  }
  private undoRestriction(change: AgentChange, actions: AgentActions) {
    if (!actions.undo || this.options.purpose === 'machine') return this.strings.unavailable;
    if (this.options.policy?.blocked) return this.options.policy.blocked;
    const allowed = permission(this.options, [change]);
    if (!allowed?.risk || allowed.risk === 'irreversible' || allowed.risk === 'physical')
      return allowed?.reason ?? this.strings.refused;
  }
  private async commit(input: string | readonly string[], direction: 'apply' | 'undo', options: CommitOptions) {
    const ids = typeof input === 'string' ? [input] : input;
    const undo = direction === 'undo';
    const fail = (error: string) => {
      for (const id of ids) this.record(id, { status: undo ? 'applied' : 'failed', error });
      return false;
    };
    const result = this.prepare(ids, direction, options);
    if ('reason' in result) {
      const { reason, effect, change } = result;
      if (effect === 'fail') return fail(reason);
      if (change && effect === 'refresh') this.refresh(change.target);
      if (change && effect === 'editing') this.record(change.id, { error: reason });
      if (change && effect === 'check') this.record(change.id, {
        status: undo ? 'applied' : this.options.purpose === 'machine' ? 'stale' : 'failed', error: reason,
      });
      return false;
    }
    const { actions, changes } = result;
    for (const c of changes) this.writing.add(c.target);
    if (!undo) for (const id of ids) this.record(id, { status: 'accepted', error: undefined });
    for (const id of ids) this.record(id, { status: 'applying', error: undefined });
    // No abort signal crosses the transaction boundary. Stop interrupts the
    // event stream, never a write already entrusted to the application.
    try {
      if (changes.length > 1) await actions.applyBatch!(changes, direction);
      else if (undo) await actions.undo!(changes[0]!);
      else await actions.apply(changes[0]!);
    } catch (error) {
      return fail(message(error, this.strings.failed));
    } finally {
      for (const c of changes) this.writing.delete(c.target);
    }
    for (const change of changes) this.record(change.id, undo ? { status: 'undone', reviewed: true } : {
      change, status: 'applied', appliedAt: this.now(), edited: !!options.edited, current: undefined,
      undoUnavailable: this.undoRestriction(change, actions),
    });
    if (undo) this.announce?.(this.strings.undone);
    this.settle();
    return true;
  }
  send = (input: AgentInput | string, context: AgentContextItem[] = []) => {
    const runId = String(++this.serial);
    const user: AgentMessage = { id: 'user-' + runId, role: 'user', runId, time: this.now(),
      text: typeof input === 'string' ? input : input.text, context, status: 'queued' };
    this.queue.push(user);
    this.update({ messages: [...this.state.messages, user] });
    return this.drain();
  };
  cancel = (id: string) => {
    this.queue = this.queue.filter(m => m.id !== id);
    this.update({ messages: this.state.messages.filter(m => m.id !== id || m.status !== 'queued') });
  };
  setOffline = (offline: boolean) => {
    if (offline === this.state.offline) return;
    this.update({ offline });
    if (offline) { this.stop(); this.refresh(); }
    else void this.drain();
  };
  stop = () => {
    this.active?.abort();
  };
  /** Send a revision request only through the host adapter. */
  revise = (id: string) => {
    const record = this.state.changes.get(id);
    if (record?.status === 'conflict') this.options.adapter?.onRevise?.(record);
  };
  private async drain() {
    if (this.active || this.state.offline) return;
    const user = this.queue.shift();
    if (!user) return;
    const controller = this.active = new AbortController();
    const { signal } = controller;
    const id = user.runId;
    this.setRun({ id, status: 'thinking', steps: [] });
    let reply: AgentMessage = { id: 'agent-' + id, role: 'agent', runId: id, time: this.now(), text: '', status: 'streaming' };
    const history = this.state.messages.filter(m => m.status !== 'queued');
    this.update({ messages: [...history, { ...user, status: 'complete' }, reply, ...this.queue] });
    // Preserve notices and queued turns appended while the reply streams.
    const render = () => this.update({ messages: this.state.messages.map(m => m.id === reply.id ? reply : m) });
    try {
      const adapter = this.options.adapter;
      if (!adapter) throw new Error(this.strings.unavailable);
      // Stop must not wait for an adapter that ignores its signal. Only the
      // wait for the next event is raced: a write in progress still finishes.
      const events = adapter.send({ text: user.text }, { context: user.context ?? [], signal })[Symbol.asyncIterator]();
      const stopped = new Promise<IteratorResult<never>>(resolve => {
        const end = () => resolve({ done: true, value: undefined as never });
        if (signal.aborted) end(); else signal.addEventListener('abort', end, { once: true });
      });
      try { while (true) {
        const next = await Promise.race([events.next(), stopped]);
        if (signal.aborted || next.done) break;
        const event = next.value;
        if (event.type === 'done') break;
        if (event.type === 'error') throw new Error(event.message);
        const run = this.state.run;
        const steps = [...run.steps];
        if (event.type === 'step') {
          const index = steps.findIndex(s => s.id === event.id);
          steps[index < 0 ? steps.length : index] = event;
        }
        this.setRun({ ...run, status: 'working', steps });
        if (event.type === 'text') reply = { ...reply, text: reply.text + event.delta };
        if (event.type === 'source') reply = { ...reply, sources: [...reply.sources ?? [], event.source] };
        if (event.type === 'act' || event.type === 'propose') {
          const proposalId = await this.submit(event.type === 'act' ? this.single(event.change) : event.proposal, event.type === 'act');
          if (proposalId === undefined) continue;
          reply = { ...reply, proposalIds: [...reply.proposalIds ?? [], proposalId] };
        }
        render();
      } } finally {
        // Do not wait: the adapter may be stuck in its own await.
        void events.return?.()?.catch(() => {});
      }
    } catch (e) {
      if (!signal.aborted) this.setRun({ ...this.state.run, status: 'failed', error: message(e, this.strings.failed) });
    } finally {
      const waiting = Array.from(this.state.changes.values()).some(isPendingChange);
      const status = signal.aborted ? 'stopped' : this.state.run.error ? 'failed' : waiting ? 'waiting' : 'done';
      reply = { ...reply, status: status === 'stopped' || status === 'failed' ? status : 'complete' };
      render();
      this.setRun({ ...this.state.run, status });
      this.active = undefined;
      void this.drain();
    }
  }
}
export const createAgentStore = (options: AgentOptions) => new AgentStore(options);
