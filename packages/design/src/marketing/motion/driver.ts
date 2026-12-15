'use client';

import { useEffect, useState, type RefObject } from 'react';

/**
 * The motion driver.
 *
 * Scroll-linked effects are CSS scroll-driven animations wherever the browser
 * has them: they run off the main thread and need no JavaScript at all. This
 * module is the fallback for browsers that do not, and the one-shot observer
 * behind reveals. Both only ever write a custom property or a state
 * attribute; the stylesheet owns what moves, and by how much.
 */

/**
 * What part of an element's journey through the viewport counts as 0 → 1.
 * - `cover`: from its first pixel entering at the bottom to its last leaving at the top.
 * - `exit`: from its top edge reaching the top of the viewport to its bottom edge doing so.
 * - `contain`: while it covers the viewport: the pinned phase of a tall section.
 * - `page`: the whole document.
 */
export type ScrollRange = 'cover' | 'exit' | 'contain' | 'page';

interface Tracked {
  el: HTMLElement;
  range: ScrollRange;
  property: string;
  last: number;
}

const tracked = new Set<Tracked>();
let frame = 0;

function measure(item: Tracked, viewport: number): number {
  if (item.range === 'page') {
    const max = document.documentElement.scrollHeight - viewport;
    return max > 0 ? window.scrollY / max : 0;
  }
  const rect = item.el.getBoundingClientRect();
  if (item.range === 'cover') return (viewport - rect.top) / (viewport + rect.height);
  if (item.range === 'exit') return rect.height > 0 ? -rect.top / rect.height : 0;
  const travel = rect.height - viewport;
  return travel > 0 ? -rect.top / travel : 1;
}

/** Reads every tracked element, then writes: one layout read per frame, never interleaved. */
function flush(): void {
  frame = 0;
  const viewport = window.innerHeight;
  const next: number[] = [];
  for (const item of tracked) next.push(measure(item, viewport));
  let i = 0;
  for (const item of tracked) {
    const value = Math.round(Math.min(1, Math.max(0, next[i++]!)) * 1000) / 1000;
    if (value === item.last) continue;
    item.last = value;
    item.el.style.setProperty(item.property, String(value));
  }
}

function schedule(): void {
  if (!frame) frame = requestAnimationFrame(flush);
}

function track(el: HTMLElement, range: ScrollRange, property: string): () => void {
  const item: Tracked = { el, range, property, last: -1 };
  if (tracked.size === 0) {
    // Capture, so scrolling inside any container is seen too.
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.addEventListener('resize', schedule, { passive: true });
  }
  tracked.add(item);
  schedule();
  return () => {
    tracked.delete(item);
    el.style.removeProperty(property);
    if (tracked.size > 0) return;
    window.removeEventListener('scroll', schedule, { capture: true });
    window.removeEventListener('resize', schedule);
    cancelAnimationFrame(frame);
    frame = 0;
  };
}

/** True when the stylesheet's scroll timelines will drive this element. */
export function hasScrollTimelines(el: Element): boolean {
  return (
    typeof CSS !== 'undefined' &&
    CSS.supports('animation-timeline: view()') &&
    el.closest('[data-able-scroll="js"]') === null
  );
}

/**
 * Keeps `property` on the element equal to its scroll progress, 0 to 1, in
 * browsers without CSS scroll timelines. Where they exist this does nothing.
 *
 * Put `data-able-scroll="js"` on an ancestor to force this path: for testing,
 * or for a scroll container that view timelines cannot see.
 */
export function useScrollProgress(ref: RefObject<HTMLElement | null>, range: ScrollRange, property: `--able-_${string}`): void {
  useEffect(() => {
    const el = ref.current;
    if (!el || hasScrollTimelines(el)) return;
    return track(el, range, property);
  }, [ref, range, property]);
}

/** Reads a number off a custom property: `1`, `0.5`, `350ms`. */
export function readNumber(el: Element, property: string): number {
  return Number.parseFloat(getComputedStyle(el).getPropertyValue(property));
}

/** True when the kit, or the user, has asked for nothing decorative to move. */
export function isStill(el: Element): boolean {
  return !(readNumber(el, '--able-expression') > 0);
}

// One observer for every reveal on the page.
const watchers = new WeakMap<Element, (entry: IntersectionObserverEntry) => void>();
let observer: IntersectionObserver | undefined;

function watch(el: Element, callback: (entry: IntersectionObserverEntry) => void): () => void {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) watchers.get(entry.target)?.(entry);
    },
    // Wait until it is a little way in: a reveal nobody sees is wasted.
    { rootMargin: '0px 0px -10% 0px', threshold: 0 },
  );
  watchers.set(el, callback);
  observer.observe(el);
  return () => {
    watchers.delete(el);
    observer?.unobserve(el);
  };
}

/**
 * - `rest`: untouched. What the server renders, and where everything ends up.
 * - `hidden`: armed, below the fold, waiting to be scrolled to.
 * - `shown`: on its way in.
 */
export type RevealState = 'rest' | 'hidden' | 'shown';

export interface RevealOptions {
  /** `visible` waits for the element to scroll into view. Anything else leaves it alone. */
  when?: 'visible' | 'load';
  /** How long the entrance takes, in ms, after which the state returns to `rest`. Defaults to the kit's reveal time. */
  settle?: (el: HTMLElement) => number;
}

/**
 * The state of a one-shot entrance. Content that is already on screen when
 * the page hydrates is never hidden: only what is still below the fold is
 * armed, so nothing flashes and nothing depends on JavaScript to be seen.
 */
export function useReveal(ref: RefObject<HTMLElement | null>, { when = 'visible', settle }: RevealOptions = {}): RevealState {
  const [state, setState] = useState<RevealState>('rest');

  useEffect(() => {
    const el = ref.current;
    if (!el || when !== 'visible' || typeof IntersectionObserver === 'undefined' || isStill(el)) return;
    let armed = false;
    let timer = 0;
    const stop = watch(el, (entry) => {
      if (!armed) {
        if (entry.isIntersecting || entry.boundingClientRect.top < window.innerHeight) {
          stop();
          return;
        }
        armed = true;
        setState('hidden');
        return;
      }
      if (!entry.isIntersecting) return;
      stop();
      setState('shown');
      const long = readNumber(el, '--able-duration-long') || 0;
      timer = window.setTimeout(() => setState('rest'), settle ? settle(el) : long * 3.5 + 100);
    });
    return () => {
      stop();
      window.clearTimeout(timer);
      setState('rest');
    };
  }, [ref, when, settle]);

  return state;
}
