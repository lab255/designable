'use client';

import { useEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { ToggleButton } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx, space, type Space } from '../../react/shared';
import { useMergedRef, vars } from '../shared';

export interface MarqueeProps extends Omit<ComponentPropsWithRef<'div'>, 'children'> {
  /** Names the group for assistive technology: what the items are. */
  label: string;
  /** The items. Rendered twice so the loop is seamless; the second copy is inert and hidden from assistive technology. */
  children: ReactNode;
  /** Speed in CSS pixels per second. Halved in functional kits. */
  speed?: number;
  /** Which way the items travel, relative to the reading direction. */
  direction?: 'start' | 'end';
  /** Space between items. */
  gap?: Space;
  /** The name of the pause control. */
  pauseLabel?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'marquee'>;
}

/**
 * A row of items that scrolls on a loop: logos, short quotes, tags.
 *
 * It pauses under the pointer and while anything inside it has keyboard
 * focus, and it has a pause button, because content that moves on its own
 * must always be stoppable. In still kits and under reduced motion it does
 * not move at all: the items wrap into a centred, static row.
 */
export function Marquee({ label, children, speed = 40, direction = 'start', gap = '3xl', pauseLabel, strings, className, style, ref, ...rest }: MarqueeProps) {
  const m = useMessages('marquee', strings);
  const own = useRef<HTMLDivElement>(null);
  const set = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);

  // Constant speed whatever the content: the loop lasts as long as one set is wide.
  useEffect(() => {
    const root = own.current;
    const node = set.current;
    if (!root || !node || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const width = node.getBoundingClientRect().width;
      if (width > 0 && speed > 0) root.style.setProperty('--able-_duration', `${(width / speed).toFixed(2)}s`);
    });
    observer.observe(node);
    return () => {
      observer.disconnect();
      root.style.removeProperty('--able-_duration');
    };
  }, [speed]);

  return (
    <div
      {...rest}
      ref={useMergedRef(own, ref)}
      role="group"
      aria-label={label}
      className={cx('able-Marquee', className)}
      data-direction={direction}
      data-paused={paused || undefined}
      style={vars(style, { '--able-_gap': space(gap) })}
    >
      {/* Focus may have scrolled an item into view; when focus leaves, the loop starts from its origin again. */}
      <div
        className="able-Marquee-viewport"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.scrollLeft = 0;
        }}
      >
        <div className="able-Marquee-track">
          <div ref={set} className="able-Marquee-set">{children}</div>
          <div className="able-Marquee-set" aria-hidden="true" inert>{children}</div>
        </div>
      </div>
      <ToggleButton className="able-Marquee-toggle" aria-label={pauseLabel ?? m.pause} isSelected={paused} onChange={setPaused}>
        <Icon name={paused ? 'play' : 'pause'} size="small" />
      </ToggleButton>
    </div>
  );
}
