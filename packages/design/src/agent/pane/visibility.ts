'use client';

import { useLayoutEffect, useSyncExternalStore } from 'react';
import type { AgentStore } from '../core/store';

// Open is a view preference (possibly controlled by the host), not session state.
const views = new WeakMap<AgentStore, Set<() => void>>();
function listeners(store: AgentStore) {
  let set = views.get(store);
  if (!set) views.set(store, set = new Set());
  return set;
}

export function usePaneVisibility(store: AgentStore, open: boolean) {
  useLayoutEffect(() => {
    const notify = () => listeners(store).forEach(listener => listener());
    notify();
    return notify;
  }, [store, open]);
}

export function usePaneClosed(store: AgentStore) {
  return useSyncExternalStore(listener => {
    const set = listeners(store);
    set.add(listener);
    return () => { set.delete(listener); };
  }, () => !store.pane?.element(), () => false);
}
