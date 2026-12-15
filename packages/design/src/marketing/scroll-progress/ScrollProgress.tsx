'use client';

import { useRef, type ComponentPropsWithRef } from 'react';
import { cx } from '../../react/shared';
import { useScrollProgress } from '../motion/driver';
import { useMergedRef } from '../shared';

export interface ScrollProgressProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  /**
   * What is being measured: the whole `page`, or the enclosing
   * `StickySection`.
   */
  source?: 'page' | 'section';
  /**
   * `viewport` fixes the bar to the edge of the window. `parent` lays it
   * along an edge of the nearest positioned ancestor, such as a sticky
   * header. Defaults to `viewport` for a page and `parent` for a section.
   */
  attach?: 'viewport' | 'parent';
  /** Which block edge it sits on. */
  edge?: 'start' | 'end';
}

/**
 * A hairline that fills as you scroll: how far through the page, or a
 * section, you are. It is drawn from scroll position, not animated, so it
 * stays in still kits and under reduced motion.
 *
 * It repeats what the scrollbar already says, so it is hidden from
 * assistive technology.
 */
export function ScrollProgress({ source = 'page', attach = source === 'page' ? 'viewport' : 'parent', edge = source === 'page' ? 'start' : 'end', className, ref, ...rest }: ScrollProgressProps) {
  const own = useRef<HTMLDivElement>(null);
  // A section's progress is measured by the section; only the page bar measures for itself.
  useScrollProgress(source === 'page' ? own : none, 'page', '--able-_page');
  return (
    <div
      {...rest}
      ref={useMergedRef(own, ref)}
      className={cx('able-ScrollProgress', className)}
      data-source={source}
      data-attach={attach}
      data-edge={edge}
      aria-hidden="true"
    >
      <div className="able-ScrollProgress-fill" />
    </div>
  );
}

const none = { current: null };
