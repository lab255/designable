'use client';

import { useEffect, useRef, useState } from 'react';

/** Keys that scroll the page: pressing one means the reader has moved on. */
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']);

/**
 * Which section is being read: the last heading to have passed the upper
 * third of the window. An observer does the watching, so scrolling never
 * runs layout. `choose` holds a section the reader asked for until they
 * scroll on, because the last sections of a page may never reach the top.
 */
export function useScrollSpy(ids: readonly string[]): [current: string | undefined, choose: (id: string) => void] {
  const [current, setCurrent] = useState<string>();
  const chosen = useRef<string>(undefined);
  const key = ids.join('\n');

  useEffect(() => {
    const order = key ? key.split('\n') : [];
    const passed = new Set<string>();
    let atEnd = false;
    const update = () => {
      const last = order[order.length - 1];
      setCurrent(chosen.current ?? (atEnd ? last : order.filter((id) => passed.has(id)).pop()));
    };
    // The root reaches from far above the page to a third of the way down the
    // window, so a heading is "in" it from the moment it passes that line.
    // `document`, not null: a page in a frame is measured by its own window.
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) passed.add(entry.target.id);
          else passed.delete(entry.target.id);
        }
        update();
      },
      { root: document, rootMargin: '1000000px 0px -66% 0px' },
    );
    for (const id of order) {
      const heading = document.getElementById(id);
      if (heading) observer.observe(heading);
    }

    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const page = document.scrollingElement;
        if (!page) return;
        const end = page.scrollTop > 0 && page.scrollTop + page.clientHeight >= page.scrollHeight - 2;
        if (end === atEnd) return;
        atEnd = end;
        update();
      });
    };
    const release = () => {
      if (chosen.current === undefined) return;
      chosen.current = undefined;
      update();
    };
    const onKey = (event: KeyboardEvent) => { if (SCROLL_KEYS.has(event.key)) release(); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', release, { passive: true });
    window.addEventListener('touchmove', release, { passive: true });
    window.addEventListener('keydown', onKey);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('wheel', release);
      window.removeEventListener('touchmove', release);
      window.removeEventListener('keydown', onKey);
    };
  }, [key]);

  return [current, (id) => { chosen.current = id; setCurrent(id); }];
}
