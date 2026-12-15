'use client';

import { useRef, type ElementType } from 'react';
import { cx } from '../../react/shared';
import { useReveal } from '../motion/driver';
import { useMergedRef, vars, type Loose, type Polymorphic } from '../shared';

/** Where the content arrives from. `start` and `end` follow the reading direction. */
export type RevealFrom = 'up' | 'down' | 'start' | 'end' | 'scale' | 'fade';

interface RevealOwnProps {
  /** The direction of travel. Travel is never more than the kit's `--able-motion-distance`. */
  from?: RevealFrom;
  /**
   * `visible` plays once, when the content is scrolled into view. `load`
   * plays once as the page first paints: use it above the fold, where it
   * runs before any JavaScript.
   */
  when?: 'visible' | 'load';
  /** Steps of stagger to wait, 0 to 5. A `RevealGroup` sets this for its children. */
  delay?: number;
}

export type RevealProps<T extends ElementType = 'div'> = Polymorphic<T, RevealOwnProps>;

/**
 * Brings content in once: a fade and a short rise, on the kit's reveal
 * timing. Content already on screen when the page loads is left alone, so
 * nothing is ever hidden waiting for JavaScript. The effect halves in
 * functional kits and is absent in still kits and under reduced motion.
 */
export function Reveal<T extends ElementType = 'div'>(props: RevealProps<T>) {
  const { as: Tag = 'div', from = 'up', when = 'visible', delay, className, style, ref, ...rest } = props as Loose<RevealOwnProps>;
  const own = useRef<HTMLElement>(null);
  const state = useReveal(own, { when });
  return (
    <Tag
      {...rest}
      ref={useMergedRef(own, ref)}
      className={cx('able-Reveal', className)}
      data-from={from}
      data-reveal={when === 'load' ? 'load' : state === 'rest' ? undefined : state}
      style={vars(style, { '--able-_i': delay })}
    />
  );
}

interface RevealGroupOwnProps {
  from?: RevealFrom;
  when?: 'visible' | 'load';
}

export type RevealGroupProps<T extends ElementType = 'div'> = Polymorphic<T, RevealGroupOwnProps>;

/**
 * Reveals its direct children one after another when the group scrolls into
 * view. The stagger stops growing after the sixth child, so a long list
 * never keeps anyone waiting. Render it as any layout component with `as`.
 */
export function RevealGroup<T extends ElementType = 'div'>(props: RevealGroupProps<T>) {
  const { as: Tag = 'div', from = 'up', when = 'visible', className, ref, ...rest } = props as Loose<RevealGroupOwnProps>;
  const own = useRef<HTMLElement>(null);
  const state = useReveal(own, { when });
  return (
    <Tag
      {...rest}
      ref={useMergedRef(own, ref)}
      className={cx('able-RevealGroup', className)}
      data-from={from}
      data-reveal={when === 'load' ? 'load' : state === 'rest' ? undefined : state}
    />
  );
}
