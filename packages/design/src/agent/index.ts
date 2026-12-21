'use client';

// — A: core —
export * from './core/types';
export { AgentStore, createAgentStore, type AgentSnapshot } from './core/store';
export * from './core/script';
export type { ScopeOptions } from './core/registry';
export type { AgentMark } from './core/marks';
export { AgentProvider, useAgent, useAgentTools, useAgentScope, type AgentProviderProps } from './core/AgentProvider';
export * from './diff/AgentDiff';

export * from './target/AgentTarget';
export * from './target/AgentScope';

// — C: pane —
export * from './pane/AgentPane';
export * from './thread/AgentThread';
export { AgentMessage, type AgentMessageProps } from './thread/AgentMessage';
export * from './streaming/StreamingText';
export { AgentComposer, type AgentComposerProps } from './composer/AgentComposer';
export * from './prompts/SuggestedPrompts';
export * from './sources/AgentSources';
export { AgentDock, type AgentDockProps } from './dock/AgentDock';
export { AgentCall, type AgentCallProps } from './call/AgentCall';
export { AgentCallGroup, type AgentCallGroupProps, type CallDecision } from './call/AgentCallGroup';
export * from './question/AgentQuestion';
export * from './preview/AgentPreview';
export { AgentModeSwitch, type AgentModeSwitchProps } from './mode/AgentModeSwitch';
export * from './mode/AgentPermissions';
export * from './launcher/AgentLauncher';
export * from './session/AgentSessionBar';
export * from './machine/MachineHandoff';
