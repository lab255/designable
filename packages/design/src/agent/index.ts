'use client';

// — A: core —
export * from './core/types';
export * from './core/store';
export * from './core/script';
export type { ScopeOptions } from './core/registry';
export { AgentProvider, useAgent, useAgentActions, useAgentScope, useAgentPane, type AgentProviderProps } from './core/AgentProvider';
export * from './diff/AgentDiff';

export * from './target/AgentTarget';
export * from './target/AgentScope';

// — B: conversation —
export * from './pane/AgentPane';
export * from './thread/AgentThread';
export { AgentMessage, type AgentMessageProps } from './thread/AgentMessage';
export * from './streaming/StreamingText';
export { AgentComposer, type AgentComposerProps } from './composer/AgentComposer';
export { AgentStatus, type AgentStatusProps } from './status/AgentStatus';
export * from './prompts/SuggestedPrompts';
export * from './sources/AgentSources';
export * from './steps/AgentSteps';

// — C: review —
export * from './proposal/ProposalCard';
export * from './proposal/ChangeList';
export { AgentActivity, type AgentActivityProps } from './activity/AgentActivity';
export * from './machine/MachineProposal';
