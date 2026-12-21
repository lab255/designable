'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

import { useLocale } from 'react-aria-components';
import { useKit } from '../../react/provider/DesignProvider';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { formatAgentValue } from '../diff/AgentDiff';
import { AgentStore, type PaneBridge } from './store';
import type { AgentTool, AgentOptions } from './types';
import type { ScopeOptions } from './registry';

interface ContextValue { store: AgentStore; name: string }
const Context = createContext<ContextValue | null>(null);
const Descriptions = createContext<HTMLElement | null>(null);

export interface AgentProviderProps extends Omit<AgentOptions, 'purpose'> {
  store?: AgentStore;
  name?: string;
  strings?: Strings<'agentCore'>;
  children?: ReactNode;
}

/** Wrap the pane and console together. The nearest design kit determines the policy ceiling. */
export function AgentProvider({ store: supplied, name, children, strings, ...overrides }: AgentProviderProps) {
  const { purpose } = useKit();
  const { locale } = useLocale();
  const m = useMessages('agentCore', strings);
  const [own] = useState(() => new AgentStore({ ...overrides, purpose }));
  const store = supplied ?? own;
  const [portal, setPortal] = useState<HTMLSpanElement | null>(null);
  const value = useMemo(() => ({ store, name: name ?? m.name }), [store, name, m]);
  useLayoutEffect(() => {
    store.strings = m;
    store.locale = locale;
    store.configure({ ...(supplied ? store.options : {}), ...overrides, purpose });
  });
  useEffect(() => {
    if (purpose === 'machine') return;
    function remember(e: FocusEvent) {
      if (e.target instanceof HTMLElement && !store.pane?.element()?.contains(e.target)) store.consoleFocus = e.target;
    }
    function shortcut(e: KeyboardEvent) {
      const pane = store.pane;
      if (!pane?.shortcut || e.defaultPrevented || e.altKey || e.shiftKey ||
          !(e.ctrlKey || e.metaKey) || e.key !== (typeof pane.shortcut === 'object' && pane.shortcut.key || '.')) return;
      e.preventDefault();
      const active = document.activeElement;
      if (pane.element()?.contains(active)) {
        const node = store.consoleFocus;
        void Promise.resolve(pane.beforeShow?.()).then(() => node?.focus());
      } else {
        const target = active?.closest<HTMLElement>('[data-agent-target]') ?? active?.querySelector<HTMLElement>('[data-agent-target]');
        store.open(store.target(target?.dataset.agentTarget ?? '')?.call?.id);
      }
    }
    document.addEventListener('focusin', remember);
    document.addEventListener('keydown', shortcut);
    return () => {
      document.removeEventListener('focusin', remember);
      document.removeEventListener('keydown', shortcut);
    };
  }, [store, purpose]);
  useEffect(() => () => {
    if (supplied) return;
    store.stop();
    for (const session of store.getSnapshot().sessions) store.closeSession(session.id);
  }, [store, supplied]);
  return <Context.Provider value={value}>
    <Descriptions.Provider value={portal}>{children}</Descriptions.Provider>
    <span ref={setPortal} hidden />
  </Context.Provider>;
}

export function useAgentContext() {
  const value = useContext(Context);
  if (!value) throw new Error('AgentProvider is required');
  return value;
}

export function useDescription(id: string, text?: string) {
  const portal = useContext(Descriptions);
  useLayoutEffect(() => {
    if (!portal || !text) return;
    const node = document.createElement('span');
    node.id = id;
    node.textContent = text;
    portal.append(node);
    return () => node.remove();
  }, [portal, text, id]);
}

/** Subscribe to the conversation and review state. Commands have stable identities. */
export function useAgent() {
  const { store, name } = useAgentContext();
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const { locale } = useLocale();
  const m = useMessages('agentCore');
  const targetAttributes = useMemo(() => (id: string) => {
    const attrs = store.targetAttributes(id);
    const mark = state.marks.get(id);
    if (!mark?.change) return attrs;
    const { change, call } = mark;
    const before = call?.current?.[id] ?? change.before;
    return { ...attrs, 'aria-description': m.describe(call?.caller?.name ?? name, change.label,
      formatAgentValue(before, locale), formatAgentValue(change.after, locale)) };
  }, [store, name, locale, m, state.marks, state.located]);
  return {
    ...state, name, store, tools: store.getTools(), targetAttributes,
    send: store.send, continue: store.continue, stop: store.stop, cancel: store.cancel, pause: store.pause, resume: store.resume,
    openSession: store.openSession, closeSession: store.closeSession,
    pauseSession: store.pauseSession, resumeSession: store.resumeSession,
    newConversation: store.newConversation, setMode: store.setMode,
    grant: store.grant, revoke: store.revoke, revokeAll: store.revokeAll,
    canApprove: store.canApprove, canUndo: store.canUndo, approve: store.approve, deny: store.deny,
    skip: store.skip, restore: store.restore, previewInput: store.previewInput,
    consequence: store.consequence, requiresConfirmation: store.requiresConfirmation,
    undo: store.undo, claim: store.claim, refresh: store.refresh, answer: store.answer,
    answerTarget: store.answerTarget, previewOption: store.previewOption,
    selectOption: store.selectOption, canApplyOption: store.canApplyOption, applyOption: store.applyOption, dismiss: store.dismiss,
    handoff: store.handoff, completeHandoff: store.completeHandoff,
    show: store.show, locate: store.locate, open: store.open, releaseRetained: store.releaseRetained,
    registerAgentTarget: store.registerAgentTarget, waitForTarget: store.waitForTarget,
  };
}

/** Register tools only for the lifetime of this page. */
export function useAgentTools(tools: readonly AgentTool[]) {
  const { store } = useAgentContext();
  useLayoutEffect(() => store.registerTools(tools), [store, tools]);
}

export function useAgentScope(scope: string, options: ScopeOptions) {
  const { store } = useAgentContext();
  useLayoutEffect(() => {
    store.registry.scopes.set(scope, options);
    store.refresh();
    return () => { store.registry.scopes.delete(scope); };
  }, [store, scope, options]);
  const retained = useSyncExternalStore(store.subscribe, () => store.getSnapshot().retained.get(scope), () => undefined);
  return { show: store.show, retained: retained ?? [], release: () => store.releaseRetained(scope) };
}

/** Connect a dock or sheet to Show, Open and the optional focus shortcut. */
export function useAgentPane(bridge: PaneBridge) {
  const { store } = useAgentContext();
  useLayoutEffect(() => {
    store.pane = bridge;
    return () => { store.pane = undefined; };
  }, [store, bridge]);
}
