import type { Purpose } from '../../kit';

export type RiskClass = 'view' | 'draft' | 'reversible' | 'consequential' | 'irreversible' | 'physical';
export type TargetState = 'idle' | 'suggested' | 'applying' | 'applied' | 'conflict' | 'failed' | 'rejected' | 'stale';
export type ChangeStatus = Exclude<TargetState, 'idle'> | 'accepted' | 'undone';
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

export interface AgentChange {
  id: string;
  target: string;
  label: string;
  action: string;
  before: AgentValue;
  after: AgentValue;
  reason?: string;
  limits?: { low: number; high: number; unit: string };
}
export interface AgentProposal {
  id: string;
  finding: string;
  reason?: string;
  changes: readonly AgentChange[];
  /** Recomputed by the store from the application's action definitions. */
  risk: RiskClass;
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
export type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'step'; id: string; label: string; status: 'running' | 'done' | 'failed'; detail?: string }
  | { type: 'propose'; proposal: AgentProposal }
  | { type: 'act'; change: AgentChange }
  | { type: 'source'; source: AgentSource }
  | { type: 'error'; message: string }
  | { type: 'done' };

export interface AgentAdapter {
  send(input: AgentInput, ctx: { context: AgentContextItem[]; signal: AbortSignal }): AsyncIterable<AgentEvent>;
  onDecision?(record: ChangeRecord): void;
  onRevise?(record: ChangeRecord): void;
}
export interface AgentRun {
  id: string;
  /** Connectivity is tracked separately by the store. Offline is also available for externally supplied runs. */
  status: 'idle' | 'thinking' | 'working' | 'waiting' | 'done' | 'stopped' | 'failed' | 'offline';
  steps: readonly Extract<AgentEvent, { type: 'step' }>[];
  error?: string;
}
export interface AgentMessage {
  id: string;
  runId: string;
  /** Built-in turns use user, agent and notice. Steps and errors belong to the run. */
  role: 'user' | 'agent' | 'step' | 'notice' | 'error';
  status: 'streaming' | 'complete' | 'stopped' | 'failed' | 'queued';
  text: string;
  time: number;
  context?: AgentContextItem[];
  sources?: AgentSource[];
  proposalIds?: string[];
}
export interface AgentPolicy {
  reversible?: 'direct' | 'propose';
  /** Can only restrict. Return a translated explanation to refuse an action. */
  restrict?(change: AgentChange): 'propose' | { reason: string } | undefined;
  /** Active high-priority alarm or other explanation-only condition. */
  blocked?: string;
}
export interface AgentActions {
  read(target: string): AgentValue;
  apply(change: AgentChange): Promise<void>;
  undo?(change: AgentChange): Promise<void>;
  /** A single application transaction. Must check every base and commit all or none. */
  applyBatch?(changes: readonly AgentChange[], direction: 'apply' | 'undo'): Promise<void>;
  /** Machine actions require this check. Return the reason when unsafe. */
  check?(change: AgentChange): string | undefined;
  edit?(change: AgentChange): void;
}
export interface ChangeRecord {
  change: AgentChange;
  proposalId: string;
  risk: RiskClass;
  status: ChangeStatus;
  direct: boolean;
  /** The host completed an irreversible action through its own confirmation flow. */
  resolution?: 'done-by-person';
  /** A newer change for this target retired this suggestion. The old record stays stale. */
  supersededBy?: string;
  reviewed?: boolean;
  error?: string;
  current?: AgentValue;
  appliedAt?: number;
  undoUnavailable?: string;
  edited?: boolean;
}
/** The host owns both the risk classification and the wording used for confirmation. */
export type AgentActionDeclaration = RiskClass | {
  risk: RiskClass;
  consequence?: string | ((change: AgentChange) => string);
};

export interface AgentOptions {
  adapter?: AgentAdapter;
  /** Action ids are defined by the host. Unknown actions are refused. */
  actions: Readonly<Record<string, AgentActionDeclaration>>;
  purpose: Purpose;
  policy?: AgentPolicy;
  offline?: boolean;
  now?: () => number;
}
