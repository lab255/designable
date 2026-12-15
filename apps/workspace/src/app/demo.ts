import { useState, useSyncExternalStore } from 'react';
import { setQuery, useRoute } from './router';
import { isOffline } from './store';

export const DEMO_STATES = [
  { id: 'live', label: 'Live', hint: 'Everything works' },
  { id: 'loading', label: 'Loading', hint: 'Data never arrives' },
  { id: 'empty', label: 'Empty', hint: 'Nothing here yet' },
  { id: 'no-results', label: 'No results', hint: 'Filters match nothing' },
  { id: 'partial', label: 'Partial failure', hint: 'One region fails' },
  { id: 'error', label: 'Error', hint: 'The page cannot load' },
  { id: 'offline', label: 'Offline', hint: 'Saved data, changes wait' },
  { id: 'denied', label: 'No permission', hint: 'Signed in as a viewer' },
  { id: 'save-fails', label: 'Save fails', hint: 'The server refuses changes' },
] as const;
export type DemoState = (typeof DEMO_STATES)[number]['id'];

export function useDemo(): DemoState {
  const { query } = useRoute();
  return DEMO_STATES.find((s) => s.id === query.get('demo'))?.id ?? 'live';
}

export function useOffline(): boolean {
  useRoute();
  return useSyncExternalStore((listener) => {
    window.addEventListener('online', listener);
    window.addEventListener('offline', listener);
    return () => {
      window.removeEventListener('online', listener);
      window.removeEventListener('offline', listener);
    };
  }, isOffline);
}

export interface Screen {
  phase: 'loading' | 'ready' | 'error' | 'denied';
  empty: boolean;
  partial: boolean;
  offline: boolean;
  /** The error page's own retry is running. */
  retrying: boolean;
  retry: () => void;
}

/** Local records are available synchronously. Loading is a selectable demo state. */
export function useScreen(_key: string): Screen {
  const demo = useDemo();
  const offline = useOffline();
  const [retrying, setRetrying] = useState(false);
  return {
    phase: demo === 'denied' ? 'denied' : demo === 'error' ? 'error' : demo === 'loading' ? 'loading' : 'ready',
    empty: demo === 'empty', partial: demo === 'partial', offline, retrying,
    retry: () => {
      setRetrying(true);
      setTimeout(() => {
        setRetrying(false);
        setQuery({ demo: null }, { replace: true });
      }, 700);
    },
  };
}
