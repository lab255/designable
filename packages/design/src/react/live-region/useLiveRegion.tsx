'use client';

import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * A polite, visually hidden status message that belongs to one control.
 * Render the returned node inside the control and call `announce` when
 * something changes that a screen-reader user would otherwise miss.
 *
 * `delay` waits for a pause, so an update that follows typing is heard once
 * rather than on every key.
 */
export function useLiveRegion(): [node: ReactNode, announce: (message: string, options?: { delay?: number }) => void] {
  const [message, setMessage] = useState({ text: '', id: 0 });
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const announce = useCallback((text: string, { delay = 0 }: { delay?: number } = {}) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage((last) => ({ text, id: last.id + 1 })), delay);
  }, []);

  return [
    <span key="live" role="status" className="able-visually-hidden">
      {/* Fresh text each time, so saying the same thing twice is still heard twice. No element around it: one would keep its full width. */}
      <Fragment key={message.id}>{message.text}</Fragment>
    </span>,
    announce,
  ];
}
