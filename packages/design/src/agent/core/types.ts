import type { Purpose } from '../../kit';

export type RiskClass = 'view' | 'draft' | 'reversible' | 'consequential' | 'irreversible' | 'physical';
export type TargetState = 'idle' | 'looking' | 'proposed' | 'preview' | 'question' | 'applying'
  | 'changed' | 'conflict' | 'failed' | 'evidence';
export type RevealResult =
  | { status: 'shown'; node: HTMLElement }
  | { status: 'hidden'; reason: string; unhide(): void }
  | { status: 'gone'; reason: string };

export interface AgentValue {
  value: string | number | boolean | null;
  display?: string;
  unit?: string;
  precision?: number;
}

export interface AgentContextItem {
  id: string;
  label: string;
  target?: string;
  file?: File;
}
export interface AgentSource {
  id: string;
  kind: 'record' | 'document' | 'page' | 'chart' | 'external';
  title: string;
  detail?: string;
  target?: string;
  href?: string;
}
export interface AgentInput { text: string }

export type AgentMode = 'ask' | 'assist' | 'auto';
export type CallStatus =
  | 'forming' | 'awaiting' | 'handoff' | 'running' | 'done'
  | 'failed' | 'conflict' | 'denied' | 'cancelled' | 'expired';

export type RemoteHold = 'held' | 'done-elsewhere';

export interface AgentCallRecord {
  id: string;
  sessionId: string;
  turnId: string;                       // calls of one turn form a group
  tool: string;
  source: { kind: 'app' } | { kind: 'mcp'; server: string } | { kind: 'backend'; name: string };
  executes: 'app' | 'remote';
  hold?: RemoteHold;
  caller?: { name: string; via: 'mcp' };// external sessions
  input?: unknown;                      // complete and valid, or undefined while forming
  partial?: unknown;                    // best-effort parse of the input so far; never executed
  status: CallStatus;
  decision?: 'run' | 'ask' | 'handoff' | 'refuse';
  decidedBy?: 'mode' | 'grant' | 'person' | 'policy' | 'backend';
  risk: RiskClass;
  changes: readonly AgentChange[];      // from the tool's preview
  output?: unknown; error?: string; denial?: string;
  runId?: string;
  effect?: AgentTool['effect'];
  targets?: readonly string[];
  previewOnly?: boolean;
  current?: Readonly<Record<string, AgentValue>>;
  outOfDate?: string;
  inReview?: boolean;
  confirmed?: boolean;
  undone?: boolean;
  undoUnavailable?: string;
  skipped?: boolean;
  /** The comparison or partially filled draft that produced this call. */
  parentId?: string;
  optionId?: string;
  options?: readonly AgentOption[];
  startedAt: number; endedAt?: number;
}

export interface AgentChange {
  id: string;
  target: string;                 // 'orders/MP-58214/promised'
  label: string;                  // 'Promised'
  before: AgentValue; after: AgentValue;   // { value, display?, unit?, precision? }
  kind?: 'set' | 'add' | 'remove';
}

export interface AgentGrant {
  id: string; tool: string; scope?: string;
  caller?: string;                // undefined: the app's own assistant
  sessionId?: string;             // external grants end with the connection
  duration: 'conversation' | 'always';
}

export interface AgentPolicy {
  /** Can only restrict. */
  restrict?(call: AgentCallRecord): 'ask' | { refuse: string } | undefined;
  /** Explain-only, with the reason shown (machine alarm, no editing access). */
  blocked?: string;
  auto?: { scopes?: readonly string[]; maxCalls?: number };
  external?: { maxMode?: 'ask' | 'assist' | 'auto'; unattended?: 'none' | 'read' };
  /** May this tool be granted beyond one call? Default: reversible and below. */
  grantable?(tool: AgentTool): boolean;
}

export interface AgentTool<Input = unknown, Output = unknown> {
  name: string;                         // 'reschedule_order'
  title: string;                        // 'Reschedule order', shown to the person
  description: string;                  // for the model
  input: JsonSchema;                    // validated by the store at call.ready
  risk: RiskClass;
  effect: 'read' | 'preview' | 'write';
  source?: { kind: 'app' } | { kind: 'mcp'; server: string };
  /** Targets named by input that may still be incomplete. Drives the Looking mark. */
  targets?(input: Partial<Input>): string[];
  /** One line in the person's words: "Move MP-58153 to Gdańsk · promise 14 Nov". */
  describe?(input: Input): string;
  /** The dry run. What would change, with the values read now. Writes nothing. */
  preview?(input: Input): AgentChange[] | Promise<AgentChange[]>;
  /** Commit only ctx.changes, checking before values again. A claimed field or a
   * manually edited preview target may have been removed from the dry run. */
  run?(input: Input, ctx: { changes: readonly AgentChange[]; signal: AbortSignal }): Promise<Output>;
  undo?(input: Input, ctx: { changes: readonly AgentChange[] }): Promise<void>;
  /** Consequential tools: what happens, in a sentence. */
  consequence?(input: Input): string;
  /** Irreversible and physical tools: open the app's own flow. Never performs it. */
  handoff?(input: Input, ctx: { callId: string }): void;
  /** A reason blocks the hand-off. Check again inside the guarded action. */
  check?(input: Input, ctx: { changes: readonly AgentChange[] }): string | undefined;
  /** The app's own editor for Edit, instead of the generated form. */
  edit?(input: Input): Promise<Input | undefined>;
}

export type AskUserInput = {
  question: string;
  context?: string;
  kind: 'choice' | 'multi' | 'text' | 'form';
  options?: { id: string; label: string; detail?: string; preview?: { tool: string; input: unknown } }[];
  fields?: { id: string; label: string; type: 'text' | 'number' | 'date' | 'select' | 'switch'; options?: string[]; required?: boolean }[];
  allowOther?: boolean;             // default true for choice and multi
  target?: string;
};

export type PresentOptionsInput = {
  title: string;
  options: { id: string; label: string; summary?: string; calls: { tool: string; input: unknown }[] }[];
  recommended?: string;
};

export type CallDecision =
  | { decision: 'approve'; input?: unknown; grant?: GrantRequest }
  | { decision: 'deny'; reason?: string };

export type AgentAnswer = string | string[] | Record<string, string | number | boolean>;
export interface AgentOption {
  id: string;
  changes: readonly AgentChange[];
  error?: string;
}
export type GrantRequest = Omit<AgentGrant, 'id' | 'duration'> & { duration?: AgentGrant['duration'] };
export interface Approval {
  input?: unknown;
  grant?: GrantRequest;
  confirmed?: boolean;
  useSuggestion?: boolean;
}
export type HandoffOutcome = 'done' | 'dismissed' | { outOfDate: string };
export type AgentCaller = NonNullable<AgentCallRecord['caller']>;
export type AgentStatusValue = 'idle' | 'thinking' | 'working' | 'waiting' | 'paused' | 'done'
  | 'stopped' | 'cut_off' | 'declined' | 'failed';

export interface AgentSession {
  id: string;
  caller?: AgentCaller;
  status: AgentStatusValue;
  mode: AgentMode;
  runId?: string;
  error?: string;
  resumes?: number;
  capped?: boolean;
}
export interface ExternalSession extends AgentSession {
  caller: AgentCaller;
  call(tool: string, input: unknown, options?: { signal?: AbortSignal }): Promise<unknown>;
  pause(): void;
  resume(): void;
  close(): void;
}

export interface AgentMessage {
  id: string;
  runId: string;
  sessionId: string;
  turnId?: string;
  role: 'user' | 'agent' | 'notice';
  note?: boolean;
  status: 'streaming' | 'complete' | 'stopped' | 'failed' | 'queued' | 'cut_off' | 'declined';
  text: string;
  time: number;
  context?: AgentContextItem[];
  sources?: AgentSource[];
  /** Call ids in stream order, for interleaving prose and work. */
  callIds?: string[];
}

export type JsonType = 'object' | 'array' | 'string' | 'number' | 'integer' | 'boolean' | 'null';
export interface JsonSchema {
  type?: JsonType | readonly JsonType[];
  const?: string | number | boolean | null;
  pattern?: string;
  anyOf?: readonly JsonSchema[];
  oneOf?: readonly JsonSchema[];
  title?: string;
  description?: string;
  properties?: Readonly<Record<string, JsonSchema>>;
  required?: readonly string[];
  additionalProperties?: boolean;
  enum?: readonly (string | number | boolean | null)[];
  items?: JsonSchema;
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number;
  exclusiveMaximum?: number;
  minLength?: number;
  maxLength?: number;
  minItems?: number;
  maxItems?: number;
}
export type BackendDecision = { decision: 'allow' | 'ask' | 'deny'; reason?: string };
export type TurnEnding = 'complete' | 'tool_use' | 'cut_off' | 'declined' | 'paused' | 'failed';
export type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'note'; text: string }
  | { type: 'call.start'; id: string; tool: string; executes: 'app' | 'remote'; source?: AgentCallRecord['source']; caller?: AgentCaller;
      hold?: RemoteHold; risk?: RiskClass; effect?: AgentTool['effect'] }
  | { type: 'call.input'; id: string; fragment: string }
  | { type: 'call.ready'; id: string; input: unknown; error?: never }
  | { type: 'call.ready'; id: string; error: string; input?: never }
  | ({ type: 'call.decision'; id: string } & BackendDecision)
  | { type: 'call.result'; id: string; output?: unknown; error?: string }
  | { type: 'source'; source: AgentSource }
  | { type: 'turn.end'; reason: TurnEnding; detail?: string };

export interface AgentResult {
  id: string;
  input?: unknown;
  output?: unknown;
  error?: string;
  denial?: string;
  /** Outcomes of individual writes made for this single wire call. */
  children?: readonly AgentNotice[];
}
export interface AgentNotice extends AgentResult {
  /** Child notices keep the parent's wire id in id. */
  childId?: string;
  changes?: readonly AgentChange[];
  tool: string;
  status: CallStatus;
  undone?: boolean;
}
export interface AgentContext {
  conversationId?: string;
  reset?: boolean;
  /** Close interrupted client tool uses before appending the next user message. */
  pendingResults?: readonly AgentResult[];
  /** Later changes to already returned results. Never emit a second tool_result for these. */
  notices?: readonly AgentNotice[];
  context: AgentContextItem[];
  signal: AbortSignal;
  mode: AgentMode;
  tools: readonly Pick<AgentTool, 'name' | 'description' | 'input'>[];
}
export type AgentStream = AsyncIterable<AgentEvent>;
export interface AgentAdapter {
  send(input: AgentInput, context: AgentContext): AgentStream;
  respond(results: readonly AgentResult[], context: AgentContext): AgentStream;
  confirm(callId: string, decision: 'allow' | 'deny', message?: string): void | Promise<void>;
  resume(context: AgentContext): AgentStream;
  continue?(context: AgentContext): AgentStream;
  stop(): void;
}

export interface AgentOptions {
  purpose: Purpose;
  adapter?: AgentAdapter;
  tools?: readonly AgentTool[];
  modes?: readonly AgentMode[];
  defaultMode?: AgentMode;
  policy?: AgentPolicy;
  /** Persisted local 'always' grants only. Conversation and external grants stay in the store. */
  grants?: readonly AgentGrant[];
  onGrantsChange?(grants: readonly AgentGrant[]): void;
  announce?: 'paragraphs' | 'end';
  offline?: boolean;
  now?: () => number;
}
