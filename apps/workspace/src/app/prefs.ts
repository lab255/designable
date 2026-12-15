import { useSyncExternalStore } from 'react';
import { buildTokens, createKit, kitRootProps, type AbleKit, type Language, type Scheme } from '@able.online/design';

export type Density = 'auto' | 'compact' | 'regular' | 'comfortable';
export interface Prefs {
  language: Language;
  density: Density;
  scheme: Scheme;
}

const KEY = 'quayside.prefs';
const defaults: Prefs = { language: 'technical', density: 'auto', scheme: 'auto' };

function read(): Prefs {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return {
      language: saved.language === 'friendly' ? 'friendly' : 'technical',
      density: (['compact', 'regular', 'comfortable'] as const).find((d) => d === saved.density) ?? 'auto',
      scheme: (['light', 'dark'] as const).find((s) => s === saved.scheme) ?? 'auto',
    };
  } catch {
    return defaults;
  }
}

const kits = new Map<string, AbleKit>();
export function kitFor({ language, density }: Prefs): AbleKit {
  const key = `${language}-${density}`;
  let kit = kits.get(key);
  if (!kit) kits.set(key, (kit = createKit({ language, purpose: 'product', density: density === 'auto' ? undefined : density })));
  return kit;
}

let prefs = read();
const listeners = new Set<() => void>();

/** The page itself joins the kit, so overscroll, scrollbars and the canvas match. */
export function applyToPage() {
  const root = document.documentElement;
  const kit = kitFor(prefs);
  const tokens = buildTokens(kit);
  let style = document.getElementById('kit');
  if (!style) {
    style = document.createElement('style');
    style.id = 'kit';
    document.head.append(style);
  }
  style.textContent = tokens.css;
  for (const [name, value] of Object.entries(kitRootProps(kit, { scheme: prefs.scheme, paint: true }))) {
    if (typeof value === 'string' || typeof value === 'number') root.setAttribute(name, String(value));
  }
  root.style.removeProperty('color-scheme');
  root.style.removeProperty('background-color');
  // Remember the window colour of both schemes for the first paint of the next visit.
  const pair = /^light-dark\((.+?),\s*(.+)\)$/.exec(getComputedStyle(root).getPropertyValue('--able-color-window-background').trim());
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...prefs, paint: pair ? { light: pair[1], dark: pair[2] } : undefined }));
  } catch { /* Private browsing: the choice lasts for this visit. */ }
}

export function setPrefs(patch: Partial<Prefs>) {
  prefs = { ...prefs, ...patch };
  applyToPage();
  for (const listener of listeners) listener();
}

export function usePrefs(): Prefs {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, () => prefs);
}
