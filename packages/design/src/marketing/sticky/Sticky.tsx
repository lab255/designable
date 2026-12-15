'use client';

import { useEffect, useRef, useState, type ElementType, type ReactNode } from 'react';
import { cx } from '../../react/shared';
import { useScrollProgress } from '../motion/driver';
import { useMergedRef, vars, type Loose, type Polymorphic } from '../shared';

// eslint-disable-next-line @typescript-eslint/no-empty-object-type
interface StickySectionOwnProps {}

export type StickySectionProps<T extends ElementType = 'section'> = Polymorphic<T, StickySectionOwnProps>;

/**
 * A long section whose `StickyHeader` stays with you while you read it.
 * It also measures how far through it you are, for a `ScrollProgress` with
 * `source="section"`.
 */
export function StickySection<T extends ElementType = 'section'>(props: StickySectionProps<T>) {
  const { as: Tag = 'section', className, ref, ...rest } = props as Loose<StickySectionOwnProps>;
  const own = useRef<HTMLElement>(null);
  useScrollProgress(own, 'exit', '--able-_through');
  return <Tag {...rest} ref={useMergedRef(own, ref)} className={cx('able-StickySection', className)} />;
}

interface StickyHeaderOwnProps {
  /**
   * Distance from the top of the viewport at which it sticks: the height of
   * a site header above it, as any CSS length.
   */
  offset?: string;
  children?: ReactNode;
}

export type StickyHeaderProps<T extends ElementType = 'div'> = Polymorphic<T, StickyHeaderOwnProps>;

/**
 * A section's header that sticks to the top of the viewport for as long as
 * its section is on screen, then leaves with it. While stuck it draws the
 * line (or, in kits with depth, the shadow) that separates it from what
 * scrolls beneath.
 *
 * Sticking is plain CSS and works without JavaScript; the script only
 * notices the stuck state.
 */
export function StickyHeader<T extends ElementType = 'div'>(props: StickyHeaderProps<T>) {
  const { as: Tag = 'div', offset, className, style, children, ref, ...rest } = props as Loose<StickyHeaderOwnProps>;
  const sentinel = useRef<HTMLSpanElement>(null);
  const own = useRef<HTMLElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const mark = sentinel.current;
    const el = own.current;
    if (!mark || !el || typeof IntersectionObserver === 'undefined') return;
    // The sentinel sits where the header rests. Once it has gone above the line the header sticks to, the header is stuck.
    const top = Number.parseFloat(getComputedStyle(el).top) || 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) setStuck(!entry.isIntersecting && entry.boundingClientRect.top < top + 1);
      },
      { rootMargin: `${-(top + 1)}px 0px 0px 0px`, threshold: 0 },
    );
    observer.observe(mark);
    return () => observer.disconnect();
  }, [offset]);

  return (
    <>
      <span ref={sentinel} className="able-StickyHeader-sentinel" aria-hidden="true" />
      <Tag
        {...rest}
        ref={useMergedRef(own, ref)}
        className={cx('able-StickyHeader', className)}
        data-stuck={stuck || undefined}
        style={vars(style, { '--able-_offset': offset })}
      >
        {children}
      </Tag>
    </>
  );
}
