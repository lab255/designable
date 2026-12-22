'use client';

import { useSyncExternalStore } from 'react';
import type { Language, Scheme } from '@able.online/design';
import { defaultAppearance, rootAttributes, STORAGE_KEY, themeColors, type Appearance } from './kits';

/** `<html>` is the store: the head script has already written it by the time React starts. */
const CHANGE = 'tarnwell:appearance';
let last: Appearance = defaultAppearance;

function read(): Appearance {
  const { ableLanguage, ableScheme } = document.documentElement.dataset;
  if (ableLanguage !== last.language || ableScheme !== last.scheme) last = { language: ableLanguage as Language, scheme: ableScheme as Scheme };
  return last;
}

function write(next: Appearance): void {
  for (const [name, value] of Object.entries(rootAttributes(next))) {
    if (value === undefined) document.documentElement.removeAttribute(name);
    else document.documentElement.setAttribute(name, value);
  }
  window.dispatchEvent(new Event(CHANGE));
}

function subscribe(notify: () => void): () => void {
  // Another tab changed it.
  const follow = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY || !event.newValue) return;
    try {
      write({ ...read(), ...(JSON.parse(event.newValue) as Appearance) });
    } catch {
      /* Not ours. */
    }
  };
  window.addEventListener(CHANGE, notify);
  window.addEventListener('storage', follow);
  return () => {
    window.removeEventListener(CHANGE, notify);
    window.removeEventListener('storage', follow);
  };
}

export function useAppearance(): Appearance {
  return useSyncExternalStore(subscribe, read, () => defaultAppearance);
}

/** The head script has already changed these tags. Hydrate the same pair. */
export function useThemeColors() {
  const { language } = useSyncExternalStore(subscribe, read, () =>
    typeof document === 'undefined' ? defaultAppearance : read(),
  );
  return themeColors[language];
}

/** Applies and remembers a change. */
export function setAppearance(change: Partial<Appearance>): void {
  const next = { ...read(), ...change };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* Private browsing: it lasts for this page. */
  }
  write(next);
}
