import { useSyncExternalStore } from 'react';
import { ToastQueue } from '@able.online/design/react';
import { seed } from '../data/seed';
import type { TableName, Tables } from '../data/types';

/**
 * The browser is the backend: seeded records, plus this visit's changes kept
 * in session storage. Writes take a moment, can fail, and queue when offline.
 */
type Patches = { [table: string]: Record<string, object> };
interface Saved {
  patches: Patches;
  added: { [table: string]: object[] };
  pending: PendingChange[];
}
export interface PendingChange {
  id: number;
  label: string;
}

const KEY = 'quayside.session';
const saved: Saved = { patches: {}, added: {}, pending: [] };
try {
  Object.assign(saved, JSON.parse(sessionStorage.getItem(KEY) ?? '{}'));
} catch { /* Start clean. */ }

const views = new Map<TableName, unknown[]>();
const indexes = new Map<TableName, Map<string, unknown>>();
const listeners = new Set<() => void>();
let version = 0;

function commit(table?: TableName) {
  if (table) {
    views.delete(table);
    indexes.delete(table);
  }
  version += 1;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(saved));
  } catch { /* Changes last until the tab closes. */ }
  for (const listener of listeners) listener();
}

export function all<K extends TableName>(table: K): Tables[K][] {
  let rows = views.get(table) as Tables[K][] | undefined;
  if (!rows) {
    const patches = saved.patches[table];
    const base = [...((saved.added[table] ?? []) as Tables[K][]), ...(seed()[table] as Tables[K][])];
    rows = patches ? base.map((row) => (patches[row.id] ? { ...row, ...patches[row.id] } : row)) : base;
    views.set(table, rows);
  }
  return rows;
}

export function byId<K extends TableName>(table: K, id: string | null | undefined): Tables[K] | undefined {
  if (!id) return undefined;
  let index = indexes.get(table) as Map<string, Tables[K]> | undefined;
  if (!index) {
    index = new Map(all(table).map((row) => [row.id, row]));
    indexes.set(table, index);
  }
  return index.get(id);
}

/** Changes records at once and returns how to undo it. */
export function update<K extends TableName>(table: K, ids: readonly string[], patch: Partial<Tables[K]> | ((row: Tables[K]) => Partial<Tables[K]>)): () => void {
  const target = (saved.patches[table] ??= {});
  const before = new Map(ids.map((id) => [id, target[id]]));
  for (const id of ids) {
    const row = byId(table, id);
    if (row) target[id] = { ...target[id], ...(typeof patch === 'function' ? patch(row) : patch) };
  }
  commit(table);
  return () => {
    for (const [id, previous] of before) {
      if (previous) target[id] = previous;
      else delete target[id];
    }
    commit(table);
  };
}

export function add<K extends TableName>(table: K, rows: Tables[K][]): () => void {
  saved.added[table] = [...rows, ...(saved.added[table] ?? [])];
  commit(table);
  return () => {
    const ids = new Set(rows.map((row) => row.id));
    saved.added[table] = (saved.added[table] as Tables[K][]).filter((row) => !ids.has(row.id));
    commit(table);
  };
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Re-renders when any record changes. Read with `all` and `byId`. */
export function useData(): number {
  return useSyncExternalStore(subscribe, () => version);
}

// --- Connection -----------------------------------------------------------

const demo = () => new URLSearchParams(location.search).get('demo');
export const isOffline = () => !navigator.onLine || demo() === 'offline';
export const pendingChanges = () => saved.pending;

export class SaveError extends Error {}

/** Runs a change the way a server would: it takes a moment, it can fail, and it waits when there is no connection. */
export async function save<T>(label: string, apply: () => T): Promise<{ queued: boolean; result: T }> {
  if (isOffline()) {
    const result = apply();
    saved.pending = [...saved.pending, { id: Date.now(), label }];
    commit();
    return { queued: true, result };
  }
  await new Promise((resolve) => setTimeout(resolve, 450));
  if (demo() === 'save-fails') throw new SaveError('The server did not accept the change.');
  return { queued: false, result: apply() };
}

let sending = false;
/** Sends what was queued. Called when the connection returns. */
export async function flush() {
  if (sending || isOffline() || !saved.pending.length) return;
  sending = true;
  await new Promise((resolve) => setTimeout(resolve, 900));
  sending = false;
  if (isOffline()) return;
  const count = saved.pending.length;
  saved.pending = [];
  commit();
  toasts.add({ status: 'success', title: count === 1 ? 'Your change was sent' : `${count} changes were sent`, description: 'You are back online and everything is saved.' }, { timeout: 8000 });
}

export const toasts = new ToastQueue(3);

/** Confirms something already done, with a way back. */
export function done(title: string, undo?: () => void, description?: string) {
  toasts.add({
    status: 'success', title, description,
    action: undo && { label: 'Undo', onPress: () => {
      undo();
      toasts.add({ title: 'Undone', status: 'info', description: title }, { timeout: 5000 });
    } },
  }, { timeout: 8000 });
}
