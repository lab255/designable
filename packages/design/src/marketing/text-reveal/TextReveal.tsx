'use client';

import { useEffect, useRef, type ComponentPropsWithRef } from 'react';
import { cx } from '../../react/shared';
import { isStill, useReveal } from '../motion/driver';
import { useMergedRef, vars } from '../shared';

export interface TextRevealProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  /**
   * The text. A string is split into lines where the browser wraps it. An
   * array sets the line breaks yourself, one entry per line.
   */
  children: string | readonly string[];
  /**
   * `visible` plays when the text is scrolled into view. `load` plays as the
   * page first paints, before any JavaScript: give it an array of lines, as
   * measured lines are not known that early.
   */
  when?: 'visible' | 'load';
}

/**
 * Reveals a heading line by line: each line rises from behind its own
 * baseline, one after the other. Put it inside a `Heading` or `Text`.
 *
 * Assistive technology gets the sentence whole; the split copy is hidden
 * from it. Without JavaScript, in still kits and under reduced motion the
 * text is simply there.
 */
export function TextReveal({ children, when = 'visible', className, ref, ...rest }: TextRevealProps) {
  const own = useRef<HTMLSpanElement>(null);
  const state = useReveal(own, { when });
  const lines = typeof children === 'string' ? null : children;
  const text = typeof children === 'string' ? children : children.join(' ');

  // Words that share a line share a delay. Measured, so it follows the wrap.
  useEffect(() => {
    const el = own.current;
    if (!el || lines || when !== 'visible' || isStill(el)) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>('.able-TextReveal-word'));
    const assign = () => {
      let line = -1;
      let top = Number.NaN;
      for (const word of words) {
        if (word.offsetTop !== top) {
          top = word.offsetTop;
          line += 1;
        }
        word.style.setProperty('--able-_i', String(Math.min(line, 5)));
      }
    };
    assign();
    const resize = new ResizeObserver(assign);
    resize.observe(el);
    return () => resize.disconnect();
  }, [lines, text, when]);

  return (
    <span
      {...rest}
      ref={useMergedRef(own, ref)}
      className={cx('able-TextReveal', className)}
      data-reveal={when === 'load' ? 'load' : state === 'rest' ? undefined : state}
    >
      <span className="able-visually-hidden">{text}</span>
      <span className="able-TextReveal-copy" aria-hidden="true">
        {lines
          ? lines.map((line, index) => (
              <span key={index} className="able-TextReveal-line" style={vars(undefined, { '--able-_i': Math.min(index, 5) })}>
                <span className="able-TextReveal-ink">{line}</span>{' '}
              </span>
            ))
          : text.split(/\s+/).filter(Boolean).map((word, index) => (
              // The space sits outside the clipped box so the line can still break there.
              <span key={index}>
                <span className="able-TextReveal-word">
                  <span className="able-TextReveal-ink">{word}</span>
                </span>{' '}
              </span>
            ))}
      </span>
    </span>
  );
}
