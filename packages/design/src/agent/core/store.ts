import { enMessages } from '../../react/messages/catalogue';
import { grantable, modesFor, permission } from './permissions';
import { scopeOf, TargetRegistry } from './registry';
import { marks, type AgentMark } from './marks';
import { parsePartial } from './partial';
import { Outcomes } from './outcomes';
import { Comparison, splitDraft } from './previews';
import { Connection, sessionStrings } from './sessions';
import { validAnswer } from './questions';
import { validates } from './schema';
import { ToolRegistry, validBuiltin } from './tools';
import type {
  AgentAdapter, AgentAnswer, AgentCallRecord, AgentChange, AgentContext, AgentContextItem, AgentEvent,
  AgentGrant, AgentInput, AgentMessage, AgentMode, AgentOptions, AgentResult, AgentSession,
  AgentStatusValue, AgentStream, AgentTool, AgentValue, Approval, AskUserInput, BackendDecision,
  AgentCaller, ExternalSession, GrantRequest, HandoffOutcome, PresentOptionsInput,
} from './types';

export interface AgentSnapshot {
  session: AgentSession;
  sessions: readonly AgentSession[];
  mode: AgentMode;
  modes: readonly AgentMode[];
  status: AgentStatusValue;
  messages: readonly AgentMessage[];
  calls: readonly AgentCallRecord[];
  grants: readonly AgentGrant[];
  offline: boolean;
  located?: string;
  marks: ReadonlyMap<string, AgentMark>;
  /** Local call ids whose completed conflict reviews have been closed. History is unchanged. */
  dismissedReviews: ReadonlySet<string>;
  retained: ReadonlyMap<string, readonly string[]>;
  announce: 'paragraphs' | 'end';
}
export interface PaneBridge {
  element(): HTMLElement | null;
  open(callId?: string): void;
  beforeShow?(): Promise<void> | void;
  shortcut?: boolean | { key?: string };
}

type Ids = string | readonly string[];
type Turn = { id: string; ids: Map<string, string>; fragments: Map<string, string> };
const list = (ids: Ids) => typeof ids === 'string' ? [ids] : ids;
const same = (a: AgentValue, b: AgentValue) => a.value === b.value && a.unit === b.unit;
const message = (error: unknown, fallback: string) => error instanceof Error && error.message || fallback;
const needsConfirmation = (risk?: AgentCallRecord['risk']) => risk === 'consequential' || risk === 'irreversible';
const persisted = (grants: readonly AgentGrant[] = []) =>
  grants.filter(g => g.duration === 'always' && g.caller == null && g.sessionId == null);
const pending = (c: AgentCallRecord) => c.endedAt == null && ['awaiting', 'conflict', 'handoff'].includes(c.status);

export class AgentStore {
  readonly registry = new TargetRegistry();
  private tools = new ToolRegistry();
  private writing = new Set<string>();
  private claims = new Map<string, number>();
  private listeners = new Set<() => void>();
  private state: AgentSnapshot;
  private serial = 0;
  private rowRefs = new Map<string, (node: HTMLElement | null) => void | (() => void)>();
  private active?: AbortController;
  private adapter?: AgentAdapter;
  private queue: AgentMessage[] = [];
  private backend = new Map<string, BackendDecision>();
  private wireIds = new Map<string, string>();
  private outcomes = new Outcomes();
  private conversation = 1;
  private reset = true;
  private autoCount = 0;
  private paused = false;
  pane?: PaneBridge;
  consoleFocus?: HTMLElement;
  strings = enMessages.agentCore;
  locale = 'en';
  constructor(public options: AgentOptions) {
    this.warnExternal(options);
    const modes = modesFor(options.purpose, options.modes, options.policy);
    const mode = options.defaultMode === 'ask' || !modes.includes('assist') ? 'ask' : 'assist';
    const session: AgentSession = { id: 'assistant', status: 'idle', mode };
    this.state = { session, sessions: [session], mode, modes, status: 'idle', calls: [], messages: [],
      grants: persisted(options.grants), marks: new Map(), dismissedReviews: new Set(), retained: new Map(), offline: !!options.offline,
      announce: options.announce ?? 'paragraphs' };
  }
  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  private update(patch: Partial<AgentSnapshot>) {
    if (patch.calls || patch.dismissedReviews) {
      const visible = (patch.calls ?? this.state.calls).filter(c => this.local(c) || this.connections.has(c.sessionId));
      patch.marks = marks(visible, patch.messages ?? this.state.messages, patch.dismissedReviews ?? this.state.dismissedReviews);
    }
    if (patch.status || patch.mode || patch.session) {
      const session = { ...this.state.session, ...patch.session,
        status: patch.status ?? this.state.status, mode: patch.mode ?? this.state.mode };
      patch.session = session;
    }
    this.state = { ...this.state, ...patch };
    this.state.sessions = [this.state.session, ...Array.from(this.connections.values(), s => s.snapshot())];
    this.listeners.forEach(fn => fn());
  }
  private connections = new Map<string, Connection>();
  private externalReads = new Map<string, AbortController>();
  sessionStrings = sessionStrings;
  private local = (c: AgentCallRecord) => c.sessionId === this.state.session.id;
  private unavailable(c: AgentCallRecord) {
    if (this.local(c)) return false;
    const session = this.connections.get(c.sessionId);
    return !session || session.paused || session.closed;
  }
  /** The relay sets unattended when no app is open for the person. Only
   * explicitly enabled reads that require no decision may run there. */
  openSession = ({ caller, unattended = false }: { caller: AgentCaller; unattended?: boolean }): ExternalSession => {
    const id = 'session-' + crypto.randomUUID();
    const connection: Connection = new Connection(id, caller, {
      mode: () => this.options.policy?.external?.maxMode === 'ask' || !this.state.modes.includes('assist') ? 'ask' : 'assist',
      calls: () => this.state.calls,
      notify: () => this.update({}),
      close: () => this.disconnect(id),
      call: (tool, input, options) => this.externalCall(connection, tool, input, unattended, options?.signal),
    });
    this.connections.set(id, connection);
    this.update({});
    return connection;
  };
  pauseSession = (id: string) => this.connections.get(id)?.pause();
  resumeSession = (id: string) => this.connections.get(id)?.resume();
  closeSession = (id: string) => this.connections.get(id)?.close();
  private withdraw(c: AgentCallRecord, expired: boolean): AgentCallRecord {
    this.clearPreview(c.id);
    if (c.endedAt != null) return c.previewOnly ?
      { ...c, changes: [], targets: [], previewOnly: false, undoUnavailable: this.strings.dismissed } : c;
    if (c.inReview || c.status === 'running' && c.effect === 'write') return c;
    this.externalReads.get(c.id)?.abort();
    return { ...c, endedAt: this.now(), inReview: false, changes: [], targets: [], ...(expired ?
      { status: 'expired', error: this.sessionStrings.expired(c.caller!.name) } :
      { status: 'denied', decidedBy: 'person', denial: this.sessionStrings.disconnected }) };
  }
  private disconnect(id: string) {
    this.connections.delete(id);
    const grants = this.state.grants.filter(g => g.sessionId !== id);
    this.update({ grants, calls: this.state.calls.map(c => c.sessionId === id ? this.withdraw(c, false) : c) });
  }
  private async externalCall(session: Connection, name: string, input: unknown, unattended: boolean, signal?: AbortSignal) {
    if (session.closed) throw Error(this.sessionStrings.disconnected);
    if (this.state.offline) throw Error(this.strings.offline);
    const tool = this.tool(name);
    const allowed = () => {
      const current = this.tool(name);
      return this.options.policy?.external?.unattended === 'read' &&
        current?.effect === 'read' && current.risk === 'view' && name !== 'ask_user' && name !== 'show_target';
    };
    if (unattended && !allowed()) throw Error(this.sessionStrings.unattended);
    const id = this.callId('external');
    const controller = new AbortController();
    const c: AgentCallRecord = {
      id, sessionId: session.id, caller: session.caller, runId: id, turnId: id, tool: name, executes: 'app',
      source: tool?.source ?? { kind: 'app' }, risk: tool?.risk ?? 'view', effect: tool?.effect,
      changes: [], status: 'forming', startedAt: this.now(),
    };
    const entry: AgentMessage = { id: 'message-' + id, sessionId: session.id, runId: id, turnId: id,
      role: 'agent', status: 'complete', text: '', time: this.now(), callIds: [id] };
    const expire = () => {
      if (this.call(id)?.endedAt != null) return;
      this.update({ calls: this.state.calls.map(r => r.id === id || r.parentId === id ? this.withdraw(r, true) : r) });
    };
    this.externalReads.set(id, controller);
    this.update({ calls: [...this.state.calls, c], messages: [...this.history(), entry, ...this.queue] });
    signal?.addEventListener('abort', expire, { once: true });
    try {
      if (signal?.aborted) expire();
      else if (this.call(id) === c) {
        // Waiting for the record (not the tool promise) also releases the relay if a
        // preview or read ignores cancellation. A started write finishes atomically.
        const dispatch = async () => {
          const turn: Turn = { id, ids: new Map([[id, id]]), fragments: new Map() };
          const request = structuredClone(input);
          const ready = () => !session.paused && !this.state.offline;
          await this.waitUntil(ready, controller.signal);
          if (controller.signal.aborted) return;
          await this.receive({ type: 'call.ready', id, input: request }, turn);
          await this.waitUntil(ready, controller.signal);
          if (controller.signal.aborted) return;
          const current = this.call(id)!;
          if (unattended && current.status === 'forming' && (!allowed() || this.decideCall(current).decision !== 'run')) {
            this.finish(id, { status: 'denied', denial: this.sessionStrings.unattended });
            return;
          }
          await this.dispatch(current, controller.signal);
        };
        void dispatch().catch(e => {
          if (!controller.signal.aborted) this.finish(id, { status: 'failed', error: message(e, this.strings.failed) });
        });
      }
      await this.waitUntil(() => this.call(id)?.endedAt != null, controller.signal);
      const result = this.call(id)!;
      if (result.status === 'done') return result.output;
      throw Error(result.denial ?? result.error ?? this.strings.failed);
    } finally {
      signal?.removeEventListener('abort', expire);
      this.externalReads.delete(id);
    }
  }
  private callId(prefix: string) {
    let id = prefix + '-' + this.id();
    while (this.call(id)) id = prefix + '-' + this.id();
    return id;
  }
  private now = () => this.options.now?.() ?? Date.now();
  private id = () => String(++this.serial);
  call = (id: string) => this.state.calls.find(c => c.id === id);
  private record(id: string, patch: Partial<AgentCallRecord>) {
    const next = { ...this.call(id)!, ...patch };
    this.update({ calls: this.state.calls.map(c => c.id === id ? next : c) });
    return next;
  }
  private finish(id: string, patch: Partial<AgentCallRecord>) {
    const c = this.call(id)!;
    if (!patch.skipped) this.clearPreview(id);
    const result = this.record(id, { ...patch, ...(c.inReview && { inReview: false }), endedAt: this.now() });
    if (c.status === 'handoff' && c.parentId && this.call(c.parentId)?.status === 'running') {
      this.finish(c.parentId, { ...patch, changes: [], output: patch.status === 'done' ?
        { optionId: c.optionId, inputs: [c.input] } : undefined });
    } else this.outcomes.changed(result);
    return result;
  }
  getTools = () => this.tools.list(this.options.tools, this.strings);
  tool = (name: string) => this.getTools().find(t => t.name === name);
  private toolSignature = '';
  private notifyTools = () => {
    // A page may recreate its callbacks on each render. Only changed tool
    // metadata should invalidate a mode picker or permissions popover.
    const signature = JSON.stringify(this.getTools());
    if (signature !== this.toolSignature) {
      this.toolSignature = signature;
      this.update({});
    }
  };
  registerTools = (tools: readonly AgentTool[]) => {
    const remove = this.tools.register(tools);
    queueMicrotask(this.notifyTools);
    return () => { remove(); queueMicrotask(this.notifyTools); };
  };
  private warnExternal(options: AgentOptions) {
    if (options.policy?.external?.maxMode === 'auto' &&
      (typeof process !== 'undefined' && process.env.NODE_ENV !== 'production' ||
        (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env?.DEV))
      console.warn('External agent sessions are capped at Assist. The external Auto setting is ignored.');
  }
  configure(options: AgentOptions) {
    const previous = this.options;
    if (previous.policy?.external?.maxMode !== options.policy?.external?.maxMode) this.warnExternal(options);
    this.options = options;
    if (previous.tools !== options.tools) this.notifyTools();
    const modes = modesFor(options.purpose, options.modes, options.policy);
    if (modes.join() !== this.state.modes.join())
      this.update({ modes, mode: modes.includes(this.state.mode) ? this.state.mode : 'ask' });
    else if (previous.policy?.external?.maxMode !== options.policy?.external?.maxMode) this.update({});
    if (previous.grants !== options.grants && options.grants) {
      const conversation = this.state.grants.filter(g => g.duration === 'conversation');
      const saved = persisted(options.grants);
      const grants = [...saved, ...conversation];
      if (JSON.stringify(grants) !== JSON.stringify(this.state.grants)) this.update({ grants });
    }
    const announce = options.announce ?? 'paragraphs';
    if (announce !== this.state.announce) this.update({ announce });
    this.setOffline(!!options.offline);
    this.refresh();
  }
  setMode = (mode: AgentMode) => {
    if (!this.state.modes.includes(mode) || mode === this.state.mode) return;
    const notice: AgentMessage = { id: 'notice-' + this.id(), sessionId: this.state.session.id,
      runId: this.state.session.runId ?? '', role: 'notice', text: this.strings.mode(mode), time: this.now(), status: 'complete' };
    this.update({ mode, messages: [...this.history(), notice, ...this.queue] });
  };
  private save(grants: readonly AgentGrant[]) {
    this.update({ grants });
    this.options.onGrantsChange?.(persisted(grants));
  }
  grant = (request: GrantRequest) => {
    const tool = this.tool(request.tool);
    const duration = request.duration ?? 'conversation';
    if (!tool || !grantable(tool, this.options.policy) || this.options.purpose === 'machine' ||
      (duration === 'always' && (request.caller || !this.options.onGrantsChange))) return;
    let id = 'grant-' + this.id();
    while (this.state.grants.some(g => g.id === id)) id = 'grant-' + this.id();
    let sessionId = request.sessionId;
    if (request.caller != null) {
      const matches = [...this.connections.values()].filter(s => s.caller.name === request.caller && (!sessionId || s.id === sessionId));
      if (matches.length !== 1 || duration === 'always') return;
      sessionId = matches[0]!.id;
    } else if (sessionId) return;
    const grant = { ...request, duration, id, sessionId };
    this.save([...this.state.grants.filter(g => !(g.tool === grant.tool &&
      g.scope === grant.scope && g.caller === grant.caller && g.sessionId === sessionId)), grant]);
    return grant;
  };
  revoke = (id: string) => {
    if (this.state.grants.some(g => g.id === id)) this.save(this.state.grants.filter(g => g.id !== id));
  };
  revokeAll = () => this.save([]);
  newConversation = () => {
    this.queue = [];
    this.stop();
    this.conversation++;
    this.reset = true;
    this.outcomes = new Outcomes();
    this.backend.clear();
    this.wireIds.clear();
    for (const c of this.state.calls) if (this.local(c)) this.clearPreview(c.id);
    this.save(this.state.grants.filter(g => g.duration === 'always' || !!g.sessionId));
    const calls = this.state.calls.filter(c => !this.local(c) || c.status === 'running' || c.inReview);
    this.update({ messages: this.state.messages.filter(m => m.sessionId !== this.state.session.id), calls,
      dismissedReviews: new Set(calls.filter(c => this.state.dismissedReviews.has(c.id)).map(c => c.id)),
      status: 'idle', located: undefined, retained: new Map() });
  };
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
  open = (callId?: string) => this.pane?.open(callId);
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
    return this.writing.has(target) || this.claims.has(target) || !!(node && focus && node.contains(focus) && !focus.closest('.able-AgentBadge,.able-AgentMarker'));
  }
  target = (id: string) => this.state.marks.get(id);
  /** Hook-free attributes for a row factory. React 19 releases the node on unmount. */
  targetAttributes = (id: string) => {
    const r = this.target(id);
    const state = r?.state ?? 'idle';
    const ref = this.rowRefs.get(id) ?? ((node: HTMLElement | null) => {
      if (!node) return;
      this.rowRefs.set(id, ref);
      const detach = this.registerAgentTarget(id, node);
      const leave = (event: FocusEvent) => {
        if (node.contains(event.relatedTarget as Node)) return;
        this.refresh(id);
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
  releaseRetained = (scope: string) => {
    const retained = new Map(this.state.retained);
    if (retained.delete(scope)) this.update({ retained });
  };
  private retain(changes: readonly AgentChange[]) {
    const retained = new Map(this.state.retained);
    for (const { target } of changes) {
      const [scope, row] = target.split('/');
      if (scope && row) retained.set(scope, [...new Set([...retained.get(scope) ?? [], row])]);
    }
    this.update({ retained });
  }
  private decideCall(c: AgentCallRecord) {
    const mode = this.connections.get(c.sessionId)?.mode ?? this.state.mode;
    const grants = this.state.grants.filter(g => g.sessionId === (this.local(c) ? undefined : c.sessionId));
    return permission(c, mode, this.options.purpose, grants,
      this.options.policy, this.backend.get(c.id), c.executes === 'app' ? this.tool(c.tool) : undefined);
  }
  private valid(tool: AgentTool, input: unknown) {
    return validates(tool.input, input) && validBuiltin(tool.name, input, this.options.purpose === 'machine');
  }
  private async preview(c: AgentCallRecord, input: unknown) {
    const tool = this.tool(c.tool);
    if (!tool || !this.valid(tool, input)) throw Error(this.strings.invalid);
    const targets = tool.targets?.(input as Partial<unknown>) ?? [];
    const changes = structuredClone(await tool.preview?.(input) ?? []);
    if (new Set(changes.map(change => change.target)).size !== changes.length ||
      (tool.effect === 'write' && targets.length && !tool.preview)) throw Error(this.strings.invalid);
    return { ...c, input, targets, changes };
  }
  private moved(c: AgentCallRecord, undo = false) {
    const current: Record<string, AgentValue> = Object.create(null);
    for (const change of c.changes) {
      const value = this.registry.scopes.get(scopeOf(change.target))?.read?.(change.target);
      if (!value) return;
      if (!same(value, undo ? change.after : change.before)) current[change.target] = { ...value };
    }
    return current;
  }
  /** Re-read after a local commit, remote update or change in machine conditions. */
  refresh = (target?: string) => {
    for (const c of this.state.calls) {
      if (c.status === 'awaiting' && this.comparisons.has(c.id)) {
        this.refreshComparison(c, target);
        continue;
      }
      if (target && !c.changes.some(ch => ch.target === target)) continue;
      if (c.status === 'done' && c.previewOnly) {
        const changes = c.changes.filter(ch => !this.edited(ch));
        if (changes.length !== c.changes.length) {
          if (!changes.length || c.risk === 'irreversible' || c.risk === 'physical') this.dismiss(c.id);
          else this.record(c.id, { changes, targets: changes.map(ch => ch.target) });
        }
        continue;
      }
      const done = c.status === 'done' && c.effect === 'write' && !c.previewOnly;
      if ((!pending(c) && !done) || c.undone || c.undoUnavailable || c.executes !== 'app') continue;
      if (c.tool === 'present_options' || c.tool === 'ask_user') continue;
      const current = this.moved(c, done);
      const changed = current && Object.keys(current).length > 0;
      if (done) {
        if (changed) {
          const manual = c.changes.every(ch => current[ch.target] && same(current[ch.target]!, ch.before));
          this.record(c.id, { current, undoUnavailable: manual ? this.strings.manual : this.strings.later, undone: manual });
        }
      } else if (c.status === 'handoff') {
        const reason = this.issue(c) ?? (changed ? this.strings.changed : undefined);
        // The operator's own action may have moved the reading. Show the
        // warning, but only the guarded control can report the outcome.
        if (c.error !== reason) this.record(c.id, { error: reason });
      } else if (changed && JSON.stringify(c.current) !== JSON.stringify(current)) {
        this.record(c.id, { status: 'conflict', current, error: this.strings.changed });
      } else if (current && !changed && c.status === 'conflict') {
        this.record(c.id, { status: 'awaiting', current: undefined, error: undefined });
      }
    }
  };
  requiresConfirmation = (id: string) => {
    const c = this.call(id);
    return !!c && (needsConfirmation(c.risk) || c.executes === 'app' && needsConfirmation(this.tool(c.tool)?.risk));
  };
  consequence = (id: string) => {
    const c = this.call(id);
    return c?.executes === 'app' ? this.tool(c.tool)?.consequence?.(c.input) : undefined;
  };
  private remoteIssue(c: AgentCallRecord) {
    if (c.hold !== 'held' || c.confirmed) return this.strings.unavailable;
    if (this.state.offline) return this.strings.offline;
    if (c.error || c.input === undefined) return c.error ?? this.strings.incomplete;
    const limit = this.decideCall(c);
    if (limit.decision !== 'ask') return limit.reason ?? this.strings.refused;
  }
  private issue(c: AgentCallRecord) {
    if (this.state.offline) return this.strings.offline;
    const tool = this.tool(c.tool);
    if (!tool || !this.valid(tool, c.input)) return this.strings.unavailable;
    const limit = this.decideCall(c);
    if (limit.decision === 'refuse') return limit.reason ?? this.strings.refused;
    if (c.risk === 'physical' && !tool.check) return this.strings.stale;
    return tool.check?.(c.input, { changes: c.changes });
  }
  private eligible(id: string, undo: boolean, useSuggestion = false): true | string {
    const c = this.call(id);
    if (!c || !undo && (this.unavailable(c) || !this.local(c) && c.endedAt != null)) return this.strings.unavailable;
    if (!undo && this.state.dismissedReviews.has(id)) return this.strings.dismissed;
    if (c.executes === 'remote')
      return !undo && c.status === 'awaiting' ? this.remoteIssue(c) ?? true : this.strings.unavailable;
    const tool = this.tool(c.tool);
    if (undo) {
      if (c.undoUnavailable) return c.undoUnavailable;
      if (c.status !== 'done' || c.undone || c.previewOnly || c.executes !== 'app' ||
        !tool?.undo || c.effect !== 'write' || this.options.purpose === 'machine') return this.strings.unavailable;
    } else if (!(c.status === 'awaiting' || c.status === 'conflict' || c.previewOnly && c.status === 'done' ||
      c.status === 'failed' && c.executes === 'app' && c.input !== undefined) ||
      c.tool === 'ask_user' || c.tool === 'present_options') return this.strings.unavailable;
    if (c.risk === 'physical' || c.risk === 'irreversible' ||
      c.decision === 'handoff' || (c.status !== 'awaiting' && (c.effect === 'preview' || c.tool === 'show_target'))) return this.strings.refused;
    const issue = this.issue(c);
    if (issue) return issue;
    if (c.changes.some(ch => this.busy(ch.target))) return this.strings.editing;
    const current = this.moved(c, undo);
    if (!current) return this.strings.unavailable;
    if (Object.keys(current).length) {
      if (undo) return this.strings.later;
      if (!useSuggestion || this.options.purpose === 'machine' || JSON.stringify(c.current) !== JSON.stringify(current))
        return this.strings.changed;
    }
    return true;
  }
  private check(ids: Ids, undo: boolean, useSuggestion?: boolean): true | string {
    const group = list(ids);
    if (!group.length || new Set(group).size !== group.length) return this.strings.refused;
    for (const id of group) {
      const reason = this.eligible(id, undo, useSuggestion);
      if (reason !== true) return reason;
    }
    return true;
  }
  canApprove = (ids: Ids, options?: Approval) => this.check(ids, false, options?.useSuggestion);
  canUndo = (ids: Ids) => this.check(ids, true);
  /** Each call is one transaction. Stop may interrupt reads, never half a write. */
  private async execute(c: AgentCallRecord, undo = false) {
    const tool = this.tool(c.tool);
    if (!undo && c.executes === 'app' && tool?.effect === 'preview') {
      this.finish(c.id, { status: 'done', previewOnly: true, output: c.changes });
      return true;
    }
    if (!undo && c.executes === 'app' && c.tool === 'show_target') {
      this.finish(c.id, { status: 'done', output: c.targets });
      return true;
    }
    if (c.executes === 'remote') {
      if (this.remoteIssue(c)) return false;
      this.record(c.id, { status: 'running' });
      try {
        await this.adapter!.confirm(this.wireIds.get(c.id)!, 'allow');
        if (this.call(c.id)?.status === 'running') this.record(c.id, { confirmed: true });
        return true;
      } catch (e) {
        if (this.call(c.id)?.status === 'running')
          this.finish(c.id, { status: 'failed', error: message(e, this.strings.failed) });
        return false;
      }
    }
    if (!tool || c.risk === 'physical' || c.risk === 'irreversible' || tool.handoff || tool.effect === 'preview' ||
      !(undo ? tool.undo : tool.run)) {
      this.finish(c.id, { status: 'failed', error: this.strings.unavailable });
      return false;
    }
    const changes = c.changes;
    for (const ch of changes) this.writing.add(ch.target);
    this.record(c.id, { status: 'running', current: undefined, error: undefined, endedAt: undefined, previewOnly: false });
    try {
      const read = this.local(c) ? this.active : this.externalReads.get(c.id);
      const signal = tool.effect === 'write' ? new AbortController().signal : read?.signal ?? new AbortController().signal;
      const output = undo ? await tool.undo!(c.input, { changes }) : await tool.run!(c.input, { changes, signal });
      if (signal.aborted) return false;
      if (!undo && tool.effect === 'write') this.retain(changes);
      this.finish(c.id, undo ? { status: 'done', undone: true } : { status: 'done', output });
      return true;
    } catch (e) {
      if (this.call(c.id)?.status === 'running')
        this.finish(c.id, { status: undo ? 'done' : 'failed', error: message(e, this.strings.failed) });
      return false;
    } finally {
      for (const ch of changes) this.writing.delete(ch.target);
    }
  }
  /** Replace a pending suggestion only after its new preview has arrived. */
  previewInput = async (id: string, input: unknown) => {
    const c = this.call(id);
    if (!c || this.unavailable(c) || c.executes !== 'app' || !pending(c) || c.status === 'handoff' ||
      c.tool === 'ask_user' || c.tool === 'present_options') return false;
    try {
      const next = await this.preview(c, structuredClone(input));
      if (this.call(id) !== c || this.decideCall(next).decision === 'refuse') return false;
      this.record(id, { ...next, status: 'awaiting', current: undefined, error: undefined });
      return true;
    } catch { return false; }
  };
  approve = async (ids: Ids, options: Approval = {}) => {
    const group = [...list(ids)];
    if (options.input !== undefined && (group.length !== 1 || !await this.previewInput(group[0]!, options.input))) return false;
    if (options.confirmed !== true && group.some(this.requiresConfirmation)) return false;
    let ok = group.length > 0;
    for (const id of group) {
      if (this.eligible(id, false, options.useSuggestion) !== true) {
        this.refresh();
        ok = false;
        continue;
      }
      const c = this.call(id)!;
      const changes = c.changes.map(ch => options.useSuggestion && c.current?.[ch.target] ?
        { ...ch, before: c.current[ch.target]! } : ch);
      const approved = this.record(id, { changes, decidedBy: 'person', decision: 'run' });
      if (c.executes === 'app' && options.grant?.tool === c.tool && options.grant.caller === c.caller?.name)
        this.grant({ ...options.grant, sessionId: this.local(c) ? undefined : c.sessionId });
      if (!await this.execute(approved)) ok = false;
    }
    return ok;
  };
  undo = async (ids: Ids, options: { confirmed?: boolean } = {}) => {
    const group = list(ids);
    if (!options.confirmed && group.some(this.requiresConfirmation)) return false;
    let ok = group.length > 0;
    for (const id of [...group].reverse()) {
      if (this.canUndo(id) !== true) { this.refresh(); ok = false; continue; }
      if (!await this.execute(this.call(id)!, true)) ok = false;
    }
    if (ok) this.closeRestoredReviews(group);
    return ok;
  };
  private closeRestoredReviews(ids: readonly string[]) {
    // A partial Undo must leave the rest of the run available for review.
    const selected = new Set(ids);
    const restored = new Set<string>();
    const outstanding = new Set<string>();
    // The store assigns a unique run id to each send and external request.
    for (const c of this.state.calls) {
      if (c.runId == null || c.executes !== 'app' || c.effect !== 'write' || c.risk !== 'reversible' || c.previewOnly) continue;
      if (c.undone && selected.has(c.id)) restored.add(c.runId);
      if (!c.undone && (c.status === 'done' || c.status === 'running')) outstanding.add(c.runId);
    }
    this.closeReviews(this.state.calls.filter(c => c.executes === 'app' && c.status === 'conflict' &&
      c.endedAt != null && c.runId != null && restored.has(c.runId) && !outstanding.has(c.runId)));
  }
  private closeReviews(calls: readonly AgentCallRecord[]) {
    if (!calls.length) return;
    const dismissedReviews = new Set(this.state.dismissedReviews);
    for (const c of calls) dismissedReviews.add(c.id);
    if (dismissedReviews.size !== this.state.dismissedReviews.size) this.update({ dismissedReviews });
  }
  private async declineRemote(c: AgentCallRecord, reason: string, decidedBy: 'person' | 'policy') {
    const adapter = this.adapter!;
    const wire = this.wireIds.get(c.id)!;
    this.record(c.id, { status: 'running', hold: 'held', decision: 'refuse', decidedBy });
    let error: string | undefined;
    try { await adapter.confirm(wire, 'deny', reason); }
    catch (e) { error = message(e, this.strings.failed); }
    // A transport error does not change the decision. A late remote result
    // still takes precedence if execution was reported in the meantime.
    if (this.call(c.id)?.status === 'running')
      this.finish(c.id, { status: 'denied', denial: reason, error });
  }
  deny = (ids: Ids, reason = this.strings.denied) => {
    for (const id of list(ids)) {
      const c = this.call(id);
      if (!c || c.inReview) continue;
      if (c.executes === 'app' && c.status === 'conflict' && c.endedAt != null) {
        this.closeReviews([c]);
        continue;
      }
      if (!pending(c)) continue;
      if (c.executes === 'remote') {
        if (c.hold !== 'held' || c.confirmed) continue;
        void this.declineRemote(c, reason, 'person');
      } else this.finish(id, { status: 'denied', decidedBy: 'person', denial: reason });
    }
  };
  skip = (id: string) => {
    const c = this.call(id);
    if (c?.status === 'awaiting' && c.executes === 'app') {
      this.finish(id, { status: 'denied', skipped: true, decidedBy: 'person', denial: this.strings.denied });
    }
  };
  restore = (id: string) => {
    const c = this.call(id);
    if (c?.skipped && this.state.calls.some(other => other.turnId === c.turnId && pending(other)))
      this.record(id, { status: 'awaiting', skipped: false, endedAt: undefined, denial: undefined });
  };
  handoff = (id: string) => {
    const c = this.call(id);
    if (!c || this.unavailable(c) || c.status !== 'handoff' || c.inReview || c.executes !== 'app') return false;
    const tool = this.tool(c.tool);
    const current = this.moved(c);
    const issue = this.issue(c) ?? (!current || Object.keys(current).length ? this.strings.changed : undefined);
    if (issue || !tool?.handoff) {
      this.record(id, { error: issue ?? this.strings.unavailable });
      return false;
    }
    // Once the host owns the review, only its completion can settle either
    // the hand-off or its parent comparison.
    this.update({ calls: this.state.calls.map(call => call.id === id || call.id === c.parentId ?
      { ...call, inReview: true, error: undefined } : call) });
    try { tool.handoff(c.input, { callId: id }); return true; }
    catch (e) { this.completeHandoff(id, { outOfDate: message(e, this.strings.failed) }); return false; }
  };
  completeHandoff = (id: string, outcome: HandoffOutcome) => {
    const c = this.call(id);
    if (c?.status !== 'handoff' || (outcome === 'done' && !c.inReview)) return false;
    if (outcome === 'dismissed')
      this.finish(id, { status: 'denied', decidedBy: 'person', denial: this.strings.dismissed, error: undefined });
    else if (typeof outcome === 'object') this.finish(id, { status: 'failed', error: outcome.outOfDate, outOfDate: outcome.outOfDate });
    else this.finish(id, { status: 'done', decidedBy: 'person', output: outcome, error: undefined });
    return true;
  };
  answer = (id: string, answer: AgentAnswer) => {
    const c = this.call(id);
    if (c?.tool !== 'ask_user' || c.status !== 'awaiting' || this.unavailable(c) ||
      !validAnswer(c.input as AskUserInput, answer, this.options.purpose === 'machine')) return false;
    this.finish(id, { status: 'done', output: structuredClone(answer), decidedBy: 'person',
      optionId: undefined, changes: [] });
    return true;
  };
  /** Custom field editors call this on commit, never on each keystroke or a background sync. */
  answerTarget = (target: string, value: string) => {
    const c = this.target(target)?.call;
    if (c?.tool !== 'ask_user' || !c.targets?.includes(target)) return false;
    const q = c.input as AskUserInput;
    const choice = q.options?.find(o => o.label === value || o.id === value);
    return this.answer(c.id, choice ? q.kind === 'multi' ? [choice.id] : choice.id : value);
  };
  /** Keep the person's value. A completed review has already returned its tool result. */
  dismiss = (id: string) => {
    const c = this.call(id);
    if (c?.status === 'done' && c.current && c.undoUnavailable) this.closeReviews([c]);
    else if (c?.previewOnly && c.status === 'done')
      this.record(id, { previewOnly: false, changes: [], targets: [], undoUnavailable: this.strings.dismissed });
    else if (c?.tool === 'present_options' && pending(c))
      this.finish(id, { status: 'done', output: { dismissed: true }, changes: [], optionId: undefined });
    else this.deny(id, c?.tool === 'ask_user' ? this.strings.skipped : this.strings.dismissed);
  };
  private comparisons = new Map<string, Comparison>();
  private clearPreview(id: string) { this.comparisons.delete(id); }
  private async optionsPreview(c: AgentCallRecord) {
    const input = c.input as PresentOptionsInput;
    const alternatives = c.tool === 'ask_user' ? (c.input as AskUserInput).options?.map(o =>
      ({ id: o.id, calls: o.preview ? [o.preview] : [] })) ?? [] : input.options;
    const comparison = new Comparison();
    for (const option of alternatives) {
      const calls = [];
      for (const request of option.calls) {
        if (this.call(c.id)?.status !== 'forming') return;
        const tool = this.tool(request.tool);
        if (!tool?.preview || tool.effect === 'read') throw Error(this.strings.unavailable);
        const draft = await this.preview({
          id: this.callId('option'), parentId: c.id, optionId: option.id,
          runId: c.runId, turnId: c.turnId, sessionId: c.sessionId, caller: c.caller,
          tool: tool.name, source: tool.source ?? { kind: 'app' }, executes: 'app', status: 'awaiting',
          changes: [], effect: tool.effect, risk: tool.risk, startedAt: this.now(),
        }, request.input);
        if (this.decideCall(draft).decision === 'refuse') throw Error(this.strings.refused);
        calls.push(draft);
      }
      comparison.calls.set(option.id, calls);
    }
    if (this.call(c.id)?.status !== 'forming') return;
    this.comparisons.set(c.id, comparison);
    const options = comparison.options();
    const selected = options.find(o => o.id === input.recommended);
    this.record(c.id, { options, optionId: selected?.id, status: 'awaiting', changes: selected?.changes ?? [] });
  }
  private edited(ch: AgentChange) {
    const current = this.registry.scopes.get(scopeOf(ch.target))?.read?.(ch.target);
    return !!current && !same(ch.before, current);
  }
  private comparisonEdits(c: AgentCallRecord, target?: string) {
    const edited = new Set<string>();
    for (const option of c.options ?? []) for (const ch of option.changes)
      if ((!target || target === ch.target) && this.edited(ch)) edited.add(ch.target);
    return edited;
  }
  private refreshComparison(c: AgentCallRecord, target?: string) {
    const comparison = this.comparisons.get(c.id)!;
    const edited = this.comparisonEdits(c, target);
    if (!edited.size) return;
    for (const id of edited) comparison.drop(id);
    const options = comparison.options();
    this.record(c.id, { options, changes: options.find(o => o.id === c.optionId)?.changes ?? [] });
  }
  /** Also used on focus or hover for question options. Omit optionId to clear. */
  selectOption = (id: string, optionId?: string) => {
    const c = this.call(id);
    if (c?.status !== 'awaiting' || !this.comparisons.has(id)) return;
    this.refreshComparison(c);
    const option = this.call(id)?.options?.find(o => o.id === optionId);
    this.record(id, { optionId: option?.id, changes: option?.changes ?? [] });
  };
  /** Live Adjust preview. Only the newest edit may publish its dry run. */
  previewOption = async (id: string, optionId: string, input: unknown) => {
    const c = this.call(id);
    const comparison = this.comparisons.get(id);
    const calls = comparison?.calls.get(optionId);
    if (c?.tool !== 'present_options' || c.status !== 'awaiting' || this.unavailable(c) ||
      !comparison || calls?.length !== 1) return false;
    this.refreshComparison(c);
    const publish = comparison.begin(optionId);
    try {
      const next = await this.preview(calls[0]!, structuredClone(input));
      if (!publish() || this.call(id)?.status !== 'awaiting' || this.decideCall(next).decision === 'refuse') return false;
      comparison.calls.set(optionId, [next]);
      const options = comparison.options();
      const selected = this.call(id)?.optionId;
      this.record(id, { options, changes: options.find(o => o.id === selected)?.changes ?? [] });
      return true;
    } catch { publish(); return false; }
  };
  private optionPlan(id: string, optionId: string, options: Pick<Approval, 'confirmed'>, phase: 'check' | 'apply') {
    const c = this.call(id);
    const comparison = this.comparisons.get(id);
    if (this.state.offline) return this.strings.offline;
    if (c?.tool !== 'present_options' || c.status !== 'awaiting' || this.unavailable(c) || !comparison)
      return this.strings.unavailable;
    if (comparison.adjusting(optionId)) return this.strings.editing;
    const option = c.options?.find(o => o.id === optionId);
    if (!option) return this.strings.unavailable;
    if (option.error) return option.error;
    // Account for edits since the last refresh without publishing changes during render.
    if (phase === 'apply') this.refreshComparison(c);
    const calls = comparison.remaining(optionId, phase === 'check' ? this.comparisonEdits(c) : undefined);
    if (!calls?.length) return this.strings.stale;
    for (const call of calls) {
      if (call.effect !== 'write') return this.strings.previewed;
      const issue = this.issue(call);
      if (issue) return issue;
      if (call.changes.some(ch => this.busy(ch.target))) return this.strings.editing;
      const current = this.moved(call);
      if (!current) return this.strings.unavailable;
      if (Object.keys(current).length) return this.strings.changed;
    }
    const guarded = calls.find(call => this.decideCall(call).decision === 'handoff');
    if (guarded && (calls.length !== 1 || !this.tool(guarded.tool)?.handoff)) return this.strings.refused;
    if (options.confirmed !== true && calls.some(call => call.risk === 'consequential')) return this.strings.consequential;
    return { calls, guarded };
  }
  /** Check the latest option preview without selecting it or changing any marks.
   * Pass confirmed only after the person has confirmed the consequences. */
  canApplyOption = (id: string, optionId: string, options: Pick<Approval, 'confirmed'> = {}): true | string => {
    const plan = this.optionPlan(id, optionId, options, 'check');
    return typeof plan === 'string' ? plan : true;
  };
  applyOption = async (id: string, optionId: string, input?: unknown, options: Approval = {}) => {
    if (input !== undefined && !await this.previewOption(id, optionId, input)) return false;
    const plan = this.optionPlan(id, optionId, options, 'apply');
    if (typeof plan === 'string') return false;
    const { calls, guarded } = plan;
    // Reserve fresh ids on insertion: an adapter may have reused a wire id during review.
    const children = calls.map(call => ({ ...call, id: this.callId('option'), ...(guarded && {
      status: 'handoff' as const, decision: 'handoff' as const, decidedBy: 'person' as const,
    }) }));
    this.record(id, { status: 'running', changes: [], optionId });
    let ok = true;
    for (const child of children) {
      if (this.call(id)?.status !== 'running') return false;
      this.addChild(id, child);
      if (guarded) return this.handoff(child.id);
      if (!await this.approve(child.id, { confirmed: options.confirmed })) {
        // A previous write may have changed conditions for this one. Never
        // leave a second unanswered request behind a completed comparison.
        if (this.call(child.id)?.endedAt == null) this.finish(child.id, { status: 'failed', error: this.strings.changed });
        ok = false;
        break;
      }
    }
    if (this.call(id)?.status !== 'running') return false;
    this.finish(id, ok ? { status: 'done', output: { optionId, inputs: calls.map(call => call.input) } } :
      { status: 'failed', error: this.strings.failed });
    return ok;
  };
  private addChild(parent: string, child: AgentCallRecord) {
    this.outcomes.child(parent, child.id);
    this.update({ calls: [...this.state.calls, child], messages: this.state.messages.map(m =>
      m.callIds?.includes(parent) ? { ...m, callIds: [...m.callIds, child.id] } : m) });
  }
  private history() { return this.state.messages.filter(m => m.status !== 'queued'); }
  send = (input: AgentInput | string, context: AgentContextItem[] = []) => {
    const text = typeof input === 'string' ? input : input.text;
    const waiting = this.state.calls.filter(c => this.local(c) && !c.inReview && pending(c));
    const first = waiting[0];
    if (first?.tool === 'ask_user' && this.answer(first.id, text)) return Promise.resolve();
    if (first) {
      // The adapter receives the redirect in this turn's tool results. A
      // second send would ask the same question again on the next turn.
      const redirect: AgentMessage = { id: 'user-' + this.id(), role: 'user', status: 'complete',
        text, context, time: this.now(), runId: first.runId!, sessionId: first.sessionId };
      this.update({ messages: [...this.history(), redirect, ...this.queue] });
      this.deny(waiting.map(c => c.id), text);
      return Promise.resolve();
    }
    if (this.paused) this.stop();
    const runId = this.id();
    const user: AgentMessage = { id: 'user-' + runId, role: 'user', runId, sessionId: this.state.session.id,
      time: this.now(), text, context, status: 'queued' };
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
    this.refresh();
    if (!offline) void this.drain();
  };
  pause = () => {
    if (!this.active || this.paused) return;
    this.paused = true;
    this.update({ status: 'paused' });
  };
  resume = () => {
    if (!this.paused) return;
    this.paused = false;
    if (this.state.session.capped) this.autoCount = 0;
    this.update({ status: 'working', session: { ...this.state.session, capped: false } });
  };
  stop = () => {
    const active = this.active;
    this.paused = false;
    active?.abort();
    for (const c of this.state.calls) {
      if (c.executes !== 'remote' || c.endedAt != null || c.status === 'running') continue;
      if (c.hold === 'held' || c.hold == null && this.backend.get(c.id)?.decision === 'ask')
        void this.declineRemote(c, this.strings.denied, 'person');
    }
    this.update({ calls: this.state.calls.map(c => {
      if (!this.local(c) || c.inReview || c.executes === 'remote' && (c.hold === 'done-elsewhere' || c.status === 'running')) return c;
      this.clearPreview(c.id);
      if (c.previewOnly && c.status === 'done')
        return { ...c, previewOnly: false, changes: [], targets: [], undoUnavailable: this.strings.dismissed };
      if (c.endedAt != null || c.status === 'running' && c.effect === 'write' && c.executes === 'app') return c;
      return { ...c, status: 'cancelled', endedAt: this.now() };
    }), ...(active && { status: 'stopped' }) });
    if (active) this.adapter?.stop();
  };
  private waitUntil(ready: () => boolean, signal: AbortSignal) {
    if (signal.aborted || ready()) return;
    return new Promise<void>(resolve => {
      const off = this.subscribe(() => {
        if (signal.aborted || ready()) { off(); resolve(); }
      });
    });
  }
  private async dispatch(c: AgentCallRecord, signal: AbortSignal) {
    const id = c.id;
    if (signal.aborted) return;
    if (c.status !== 'forming') return;
    if (c.executes === 'remote') {
      // Only a backend hold gives this app a decision. No app tool with
      // the same name supplies validation, preview, risk or execution.
      const hold = c.hold ?? (this.backend.get(id)?.decision === 'ask' ? 'held' : 'done-elsewhere');
      if (hold === 'done-elsewhere') {
        this.record(id, { hold, status: 'running', decision: 'run', decidedBy: 'backend' });
        return;
      }
      const reason = this.remoteIssue({ ...c, hold });
      if (reason) {
        await this.declineRemote(c, reason, 'policy');
      } else this.record(id, { hold, status: 'awaiting', decision: 'ask', decidedBy: 'backend' });
      return;
    }
    if (c.input === undefined) {
      this.finish(id, { status: 'cancelled', error: this.strings.incomplete });
      return;
    }
    const tool = this.tool(c.tool);
    const { decision, decidedBy, reason, previewOnly } = this.decideCall(c);
    this.record(id, { decision, decidedBy, previewOnly });
    if (!tool || decision === 'refuse') {
      this.finish(id, { status: 'denied', denial: reason ?? this.strings.refused });
    } else if (decision === 'handoff') {
      this.record(id, { status: 'handoff', error: this.issue(c) });
    } else if (c.tool === 'ask_user') {
      if ((c.input as AskUserInput).options?.some(o => o.preview)) await this.optionsPreview(c);
      else this.record(id, { status: 'awaiting' });
    } else if (c.tool === 'present_options') {
      await this.optionsPreview(c);
    } else if (previewOnly) {
      this.finish(id, { status: 'done', output: this.strings.previewed });
    } else if (decision === 'run' && tool.risk === 'draft' && c.changes.some(ch => this.busy(ch.target))) {
      const claimed = c.changes.filter(ch => this.busy(ch.target));
      const { held, available } = splitDraft(this.call(id)!, claimed, this.callId('draft'));
      if (available.changes.length) {
        this.record(id, held);
        this.addChild(id, available);
        await this.dispatch(available, signal);
      }
      if (!signal.aborted && this.call(id)?.status === 'forming') {
        this.record(id, { status: 'awaiting' });
        this.refresh();
      }
    } else if (decision === 'run' && this.local(c) && this.state.mode === 'auto' && tool.risk === 'reversible' &&
      c.changes.some(ch => this.busy(ch.target))) {
      this.finish(id, { status: 'conflict', error: this.strings.editing });
    } else if (decision === 'ask' || (tool.effect === 'write' && c.changes.some(ch => this.busy(ch.target)))) {
      this.record(id, { status: 'awaiting' });
      this.refresh();
    } else if (tool.effect === 'preview' || c.tool === 'show_target') {
      await this.execute(c);
    } else {
      const issue = this.issue(c);
      const current = this.moved(c);
      if (issue || !current) this.finish(id, { status: 'failed', error: issue ?? this.strings.unavailable });
      else if (Object.keys(current).length) {
        this.finish(id, { status: 'conflict', current, error: this.strings.changed });
      } else {
        if (this.local(c) && this.state.mode === 'auto' && tool.effect === 'write') this.autoCount++;
        await this.execute(c);
      }
    }
  }
  private async resolveTurn(turn: Turn, signal: AbortSignal) {
    const ids = [...turn.ids.values()];
    for (const id of ids) {
      if (signal.aborted) return [];
      const cap = this.options.policy?.auto?.maxCalls ?? 50;
      if (this.state.mode === 'auto' && this.autoCount >= cap && this.call(id)?.effect === 'write') {
        this.paused = true;
        this.update({ status: 'paused', session: { ...this.state.session, capped: true } });
      }
      await this.waitUntil(() => !this.paused && !this.state.offline, signal);
      if (signal.aborted) return [];
      const c = this.call(id)!;
      // Stop releases the adapter loop immediately. A write already started
      // keeps its own signal and reports its final outcome when it settles.
      let stop!: () => void;
      const stopped = new Promise<void>(resolve => { stop = resolve; });
      signal.addEventListener('abort', stop, { once: true });
      try { await Promise.race([this.dispatch(c, signal), stopped]); }
      catch (e) { if (!signal.aborted) this.finish(id, { status: 'failed', error: message(e, this.strings.failed) }); }
      finally { signal.removeEventListener('abort', stop); }
    }
    const settled = () => ids.every(id => {
      const c = this.call(id)!;
      return c.endedAt != null || (c.status === 'running' && c.executes === 'remote' && (c.hold === 'done-elsewhere' || c.confirmed));
    });
    if (signal.aborted) return [];
    if (!settled()) {
      this.update({ status: 'waiting' });
      await this.waitUntil(settled, signal);
    }
    await this.waitUntil(() => !this.paused && !this.state.offline, signal);
    if (signal.aborted) return [];
    this.update({ status: 'working' });
    const results: AgentResult[] = [];
    for (const [id, local] of turn.ids) {
      const c = this.call(local)!;
      if (c.executes === 'app') results.push(this.outcomes.result(id, c, this.call));
    }
    return results;
  }
  private append(event: Extract<AgentEvent, { type: 'text' | 'note' | 'source' | 'call.start' }>, turn: Turn) {
    const history = this.history();
    const previous = history.at(-1);
    const join = previous?.turnId === turn.id && previous.role === 'agent' && !previous.note &&
      !previous.callIds && event.type !== 'note' && event.type !== 'call.start';
    const reply: AgentMessage = join ? { ...history.pop()! } : {
      id: 'agent-' + this.id(), runId: this.state.session.runId!, sessionId: this.state.session.id,
      turnId: turn.id, role: 'agent', status: 'streaming', text: '', time: this.now(),
    };
    if (!join && previous?.status === 'streaming') history[history.length - 1] = { ...previous, status: 'complete' };
    if (event.type === 'text') reply.text += event.delta;
    if (event.type === 'note') { reply.note = true; reply.text = event.text; }
    if (event.type === 'source') reply.sources = [...reply.sources ?? [], event.source];
    if (event.type === 'call.start') reply.callIds = [turn.ids.get(event.id)!];
    const messages = [...history, reply, ...this.queue];
    this.update({ messages, ...(event.type === 'source' && { calls: this.state.calls }) });
  }
  private async receive(event: Exclude<AgentEvent, { type: 'turn.end' }>, turn: Turn) {
    if (event.type === 'text' || event.type === 'note' || event.type === 'source') return this.append(event, turn);
    if (event.type === 'call.start') {
      if (turn.ids.has(event.id)) throw Error(this.strings.invalid);
      let id = event.id;
      while (this.call(id)) id = event.id + '-' + this.id();
      turn.ids.set(event.id, id);
      this.wireIds.set(id, event.id);
      const remote = event.executes === 'remote';
      if (!remote) this.outcomes.start(id, event.id);
      const tool = remote ? undefined : this.tool(event.tool);
      const c: AgentCallRecord = { id, turnId: turn.id, runId: this.state.session.runId, sessionId: this.state.session.id,
        tool: event.tool, executes: event.executes, caller: event.caller, source: tool?.source ?? event.source ??
          (remote ? { kind: 'backend', name: event.tool } : { kind: 'app' }),
        hold: remote ? event.hold : undefined, risk: remote ? event.risk ?? 'irreversible' : tool?.risk ?? 'view',
        effect: remote ? event.effect : tool?.effect, status: 'forming', changes: [], startedAt: this.now() };
      this.update({ calls: [...this.state.calls, c] });
      return this.append(event, turn);
    }
    const local = turn.ids.get(event.id);
    const c = local ? this.call(local) : this.state.calls.findLast(r =>
      r.executes === 'remote' && this.wireIds.get(r.id) === event.id);
    if (!c) throw Error(this.strings.invalid);
    const id = c.id;
    if (event.type === 'call.result') {
      if (c.executes !== 'remote' || c.status === 'done') return;
      this.finish(id, { status: event.error ? 'failed' : 'done', output: event.output, error: event.error,
        hold: c.hold ?? 'done-elsewhere', denial: undefined, decision: 'run', decidedBy: c.confirmed ? 'person' : 'backend' });
      return;
    }
    if (c.status !== 'forming') return;
    const tool = c.executes === 'app' ? this.tool(c.tool) : undefined;
    if (event.type === 'call.decision') {
      const earlier = this.backend.get(id);
      if (!earlier || earlier.decision === 'allow' || event.decision === 'deny') this.backend.set(id, event);
      if (event.decision === 'deny')
        this.finish(id, { status: 'denied', decision: 'refuse', decidedBy: 'backend', denial: event.reason ?? this.strings.refused });
    } else if (event.type === 'call.input' && c.input === undefined) {
      const text = (turn.fragments.get(id) ?? '') + event.fragment;
      turn.fragments.set(id, text);
      const partial = parsePartial(text);
      let targets: string[] | undefined;
      try { if (partial != null) targets = tool?.targets?.(partial); } catch { /* incomplete input */ }
      this.record(id, { partial, targets });
    } else if (event.type === 'call.ready') {
      if (c.input !== undefined) throw Error(this.strings.invalid);
      if (c.executes === 'remote') {
        this.record(id, { input: event.input, error: event.error, partial: undefined });
        return;
      }
      if (event.error !== undefined) {
        this.finish(id, { status: 'failed', error: event.error || this.strings.invalid, partial: undefined });
        return;
      }
      if (!tool || !this.valid(tool, event.input)) {
        this.finish(id, { status: 'denied', decision: 'refuse', decidedBy: 'policy',
          error: tool ? this.strings.invalid : this.strings.unknown });
        return;
      }
      try {
        const next = await this.preview(c, structuredClone(event.input));
        if (this.call(id) === c) this.record(id, { ...next, partial: undefined });
      } catch (e) {
        if (this.call(id) === c) this.finish(id, { status: 'failed', error: message(e, this.strings.failed) });
      }
    }
  }
  private async consume(stream: AgentStream, turn: Turn, signal: AbortSignal) {
    const iterator = stream[Symbol.asyncIterator]();
    let abort!: () => void;
    const stopped = new Promise<undefined>(resolve => { abort = () => resolve(undefined); });
    signal.addEventListener('abort', abort, { once: true });
    try {
      while (!signal.aborted) {
        const next = await Promise.race([iterator.next(), stopped]);
        if (!next || next.done || signal.aborted) break;
        const event = next.value;
        if (event.type === 'turn.end') return event;
        if (this.state.status === 'thinking') this.update({ status: 'working' });
        await Promise.race([this.receive(event, turn), stopped]);
      }
      return { reason: 'complete' } as const;
    } finally {
      signal.removeEventListener('abort', abort);
      void iterator.return?.()?.catch(() => {});
    }
  }
  private async drive(user: AgentMessage, signal: AbortSignal, continuing: boolean) {
    const adapter = this.adapter;
    if (!adapter) throw Error(this.strings.unavailable);
    const context = (): AgentContext => ({ signal, context: user.context ?? [], mode: this.state.mode,
      conversationId: String(this.conversation),
      tools: this.getTools().map(({ name, description, input }) => ({ name, description, input })) });
    const nextTurn = (): Turn => ({ id: this.id(), ids: new Map(), fragments: new Map() });
    let turn = nextTurn();
    const outgoing = this.outcomes.next(this.call, this.strings.incomplete, this.sessionStrings.interrupted);
    const initial = { ...context(), reset: this.reset, pendingResults: outgoing.pendingResults, notices: outgoing.notices };
    let stream = continuing ? adapter.continue?.(initial) ?? adapter.resume(initial) : adapter.send({ text: user.text }, initial);
    outgoing.sent();
    this.reset = false;
    while (!signal.aborted) {
      const end = await this.consume(stream, turn, signal);
      if (signal.aborted) break;
      if (end.reason === 'paused') {
        this.update({ session: { ...this.state.session, resumes: (this.state.session.resumes ?? 0) + 1 } });
        stream = adapter.resume(context());
        continue;
      }
      if (end.reason === 'failed') throw Error(end.detail ?? this.strings.failed);
      if (end.reason !== 'tool_use') return end.reason === 'complete' ? 'done' : end.reason;
      if (!turn.ids.size) throw Error(this.strings.invalid);
      const results = await this.resolveTurn(turn, signal);
      if (signal.aborted) break;
      stream = results.length ? adapter.respond(results, context()) : adapter.resume(context());
      this.outcomes.sent(turn.ids.values());
      turn = nextTurn();
      if (this.state.session.resumes) this.update({ session: { ...this.state.session, resumes: 0 } });
    }
    return 'stopped';
  }
  /** Continue a cut-off response without adding a second user message. */
  continue = async () => {
    if (this.state.status !== 'cut_off') return;
    const user = this.state.messages.find(m => m.runId === this.state.session.runId && m.role === 'user');
    if (user) await this.drain(user);
  };
  private async drain(continuation?: AgentMessage) {
    if (this.active || this.state.offline) return;
    const user = continuation ?? this.queue.shift();
    if (!user) return;
    const controller = this.active = new AbortController();
    this.adapter = this.options.adapter;
    this.autoCount = 0;
    this.update({ status: 'thinking', messages: continuation ? this.state.messages : [...this.history(), { ...user, status: 'complete' }, ...this.queue],
      session: { ...this.state.session, runId: user.runId, resumes: 0, capped: false, error: undefined } });
    let status: AgentStatusValue = 'failed', error: string | undefined;
    try { status = await this.drive(user, controller.signal, !!continuation); }
    catch (e) { error = message(e, this.strings.failed); }
    if (controller.signal.aborted) status = 'stopped';
    if (!this.state.messages.some(m => m.runId === user.runId)) {
      this.active = undefined;
      this.adapter = undefined;
      void this.drain();
      return;
    }
    const final = status === 'done' ? 'complete' : status;
    const messages = this.state.messages.map(m => m.status === 'streaming' ?
      { ...m, status: final as AgentMessage['status'] } : m);
    if (final !== 'complete' && !messages.some(m => m.runId === user.runId && m.role === 'agent')) {
      messages.splice(messages.length - this.queue.length, 0, {
        id: 'agent-' + this.id(), runId: user.runId, sessionId: user.sessionId,
        role: 'agent', time: this.now(), text: error ?? '', status: final,
      });
    }
    const unfinished = this.state.calls.filter(c => c.runId === user.runId && c.endedAt == null && !c.inReview && c.status !== 'running');
    for (const c of unfinished) {
      if (c.executes === 'remote' && c.hold !== 'held' && this.backend.get(c.id)?.decision !== 'ask')
        this.record(c.id, { status: 'running', hold: 'done-elsewhere' });
      else this.finish(c.id, { status: 'cancelled', error: this.strings.incomplete });
    }
    this.active = undefined;
    this.adapter = undefined;
    this.paused = false;
    this.update({ status, messages, session: { ...this.state.session, error } });
    void this.drain();
  }
}
export const createAgentStore = (options: AgentOptions) => new AgentStore(options);
