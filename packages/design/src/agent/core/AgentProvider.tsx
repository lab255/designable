'use client';

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';

import { useLocale } from 'react-aria-components';
import { useKit } from '../../react/provider/DesignProvider';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useLiveRegion } from '../../react/live-region/useLiveRegion';
import { targetDescription } from '../target/description';
import { AgentStore, type PaneBridge } from './store';
import type { AgentActions, AgentOptions } from './types';
import type { ScopeOptions } from './registry';

interface ContextValue { store: AgentStore; name: string }
const Context = createContext<ContextValue | null>(null);
const Descriptions = createContext<HTMLElement | null>(null);

export interface AgentProviderProps extends Omit<AgentOptions, 'purpose' | 'actions'> {
  actions?: AgentOptions['actions'];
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
  const [own] = useState(() => new AgentStore({ actions: {}, ...overrides, purpose }));
  const store = supplied ?? own;
  const [live, announce] = useLiveRegion();
  const [portal, setPortal] = useState<HTMLSpanElement | null>(null);
  const value = useMemo(() => ({ store, name: name ?? m.name }), [store, name, m]);
  useLayoutEffect(() => {
    store.options = { ...(supplied ? store.options : { actions: {} }), ...overrides, purpose };
    store.strings = m;
    store.locale = locale;
    store.announce = announce;
    if (!supplied || overrides.offline != null) store.setOffline(!!overrides.offline);
    store.refresh();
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
        store.open(store.target(target?.dataset.agentTarget ?? '')?.change.id);
      }
    }
    document.addEventListener('focusin', remember);
    document.addEventListener('keydown', shortcut);
    return () => {
      document.removeEventListener('focusin', remember);
      document.removeEventListener('keydown', shortcut);
    };
  }, [store, purpose]);
  useEffect(() => () => { if (!supplied) store.stop(); }, [store, supplied]);
  return <Context.Provider value={value}>
    <Descriptions.Provider value={portal}>{children}</Descriptions.Provider>
    <span ref={setPortal} hidden /><span className="able-AgentProvider-live">{live}</span>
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
  const { purpose } = useKit();
  const m = useMessages('agentTarget');
  // Memoized row factories depend on this function. Invalidate them only when
  // a mark, location or its spoken description can change, not on streamed text.
  const targetAttributes = useMemo(() => (id: string) => {
    const attrs = store.targetAttributes(id);
    const record = store.target(id);
    if (!record) return attrs;
    const { summary } = targetDescription(record, record.change.label, purpose === 'machine', name, locale, m);
    return { ...attrs, 'aria-description': [summary, record.error].filter(Boolean).join(' ') };
  }, [store, name, locale, purpose, m, state.changes, state.located]);
  return {
    ...state, name, store, send: store.send, stop: store.stop, cancel: store.cancel, act: store.act,
    resolve: store.resolve, targetAttributes, canAccept: store.canAccept, canUndo: store.canUndo,
    consequence: store.consequence, requiresConfirmation: store.requiresConfirmation,
    propose: store.propose, accept: store.accept, reject: store.reject, decide: store.decide,
    revise: store.revise, undo: store.undo, review: store.review, edit: store.edit, claim: store.claim, refresh: store.refresh,
    confirmOnScreen: store.confirmOnScreen, show: store.show, locate: store.locate, open: store.open,
    registerAgentTarget: store.registerAgentTarget, waitForTarget: store.waitForTarget,
  };
}

/** Register application reads and transactions for one path prefix. */
export function useAgentActions(scope: string, actions: AgentActions) {
  const { store } = useAgentContext();
  useLayoutEffect(() => {
    store.scopes.set(scope, actions);
    store.refresh();
    return () => { store.scopes.delete(scope); };
  }, [scope, store, actions]);
}

export function useAgentScope(scope: string, options: ScopeOptions) {
  const { store } = useAgentContext();
  useLayoutEffect(() => {
    store.registry.scopes.set(scope, options);
    return () => { store.registry.scopes.delete(scope); };
  }, [store, scope, options]);
  return store.show;
}

/** Connect a dock or sheet to Show, Open and the optional focus shortcut. */
export function useAgentPane(bridge: PaneBridge) {
  const { store } = useAgentContext();
  useLayoutEffect(() => {
    store.pane = bridge;
    return () => { store.pane = undefined; };
  }, [store, bridge]);
}
