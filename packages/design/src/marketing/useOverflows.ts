'use client';

import { useEffect, useState, type RefObject } from 'react';

/**
 * Whether a scroller has more content than it can show sideways. A region
 * that scrolls must be a keyboard stop; one that does not should not be.
 */
export function useOverflows(ref: RefObject<HTMLElement | null>): boolean {
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollWidth > el.clientWidth + 1);
    // The scroller for the room it has, its content for the room it needs.
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [ref]);
  return overflows;
}
