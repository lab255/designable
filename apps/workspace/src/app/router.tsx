import { useCallback, useMemo, useSyncExternalStore } from 'react';

/**
 * A small history router. Everything that changes what is on screen (tab,
 * filters, sort, selection, open panel) lives in the query string.
 */
const listeners = new Set<() => void>();
let index = (history.state as { index?: number } | null)?.index ?? 0;
let snapshot = location.pathname + location.search;
let reverting = false;

function emit() {
  snapshot = location.pathname + location.search;
  for (const listener of listeners) listener();
}

/** Asks before leaving. Returns true to let the navigation through. */
type Guard = { when: () => boolean; ask: (proceed: () => void) => void };
let guard: Guard | null = null;
export function setGuard(next: Guard | null) {
  guard = next;
}

window.addEventListener('beforeunload', (event) => {
  if (guard?.when()) event.preventDefault();
});

window.addEventListener('popstate', (event) => {
  if (reverting) {
    reverting = false;
    return;
  }
  const next = (event.state as { index?: number } | null)?.index ?? 0;
  const delta = next - index;
  if (guard?.when() && location.pathname !== snapshot.split('?')[0] && delta !== 0) {
    // The browser has already moved: step back to where we were, then ask.
    reverting = true;
    history.go(-delta);
    guard.ask(() => {
      guard = null;
      history.go(delta);
    });
    return;
  }
  index = next;
  emit();
});

/** Demo state travels with every link so a state can be walked through page by page. */
function withDemo(href: string): string {
  const url = new URL(href, location.href);
  const demo = new URLSearchParams(location.search).get('demo');
  if (demo && demo !== 'no-results' && !url.searchParams.has('demo')) url.searchParams.set('demo', demo);
  return url.pathname + (url.search ? url.search : '');
}

export function navigate(href: string, options: { replace?: boolean; force?: boolean } = {}) {
  const target = withDemo(href);
  if (target === snapshot) return;
  const go = () => {
    const leaving = target.split('?')[0] !== location.pathname;
    if (!options.replace) index += 1;
    history[options.replace ? 'replaceState' : 'pushState']({ index }, '', target);
    if (leaving && !options.replace) window.scrollTo(0, 0);
    emit();
  };
  if (!options.force && guard?.when() && target.split('?')[0] !== location.pathname) {
    guard.ask(() => {
      guard = null;
      go();
    });
    return;
  }
  go();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

export type Patch = Record<string, string | null | undefined>;

/** Applies a patch to a query string, dropping empty values and keeping commas readable. */
export function patchQuery(search: string, patch: Patch): string {
  const params = new URLSearchParams(search);
  for (const [key, value] of Object.entries(patch)) {
    if (value == null || value === '') params.delete(key);
    else params.set(key, value);
  }
  const text = params.toString().replaceAll('%2C', ',');
  return text ? `?${text}` : '';
}

export function setQuery(patch: Patch, options: { replace?: boolean } = {}) {
  const search = patchQuery(location.search, patch);
  const target = location.pathname + search;
  if (target === snapshot) return;
  if (!options.replace) index += 1;
  history[options.replace ? 'replaceState' : 'pushState']({ index }, '', target);
  emit();
}

export function useRoute() {
  const url = useSyncExternalStore(subscribe, () => snapshot);
  return useMemo(() => {
    const [path = '/', search = ''] = url.split('?');
    return { path: path.length > 1 ? path.replace(/\/+$/, '') : path, query: new URLSearchParams(search) };
  }, [url]);
}

/** One query parameter as state. */
export function useQueryParam(key: string, fallback = ''): [string, (value: string | null, options?: { replace?: boolean }) => void] {
  const { query } = useRoute();
  const set = useCallback(
    (value: string | null, options?: { replace?: boolean }) => setQuery({ [key]: value === fallback ? null : value }, options),
    [key, fallback],
  );
  return [query.get(key) ?? fallback, set];
}

/** Matches `/orders/:id/edit` against a path. */
export function match(pattern: string, path: string): Record<string, string> | null {
  const a = pattern.split('/');
  const b = path.split('/');
  if (a.length !== b.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < a.length; i += 1) {
    if (a[i]!.startsWith(':')) out[a[i]!.slice(1)] = decodeURIComponent(b[i]!);
    else if (a[i] !== b[i]) return null;
  }
  return out;
}
