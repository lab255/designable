'use client';

import { useEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Group, ToggleButton } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { cx, space, type Space } from '../../react/shared';
import { readNumber } from '../motion/driver';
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
  /** Show a separate pause button beside the row. By default the row itself controls playback. */
  pauseControl?: boolean;
  /** The name of the pause control. */
  pauseLabel?: string;
  /** Translate what this one says itself. For a whole app, pass `messages` to the `DesignProvider`. */
  strings?: Strings<'marquee'>;
}

/**
 * A row of items that scrolls on a loop: logos, short quotes, tags.
 *
 * Hover or focus slows the loop to a quarter of its speed. To pause it,
 * tap the row or focus it and press Space or Enter. Repeat to resume.
 * The pause persists when you move away, so you can use the rest of the
 * page without restarting the motion (WCAG 2.2.2). Set `pauseControl` for
 * a visible button instead, particularly if the row contains links.
 * Still kits and reduced motion show a static, wrapping row.
 */
export function Marquee({
  label, children, speed = 40, direction = 'start', gap = '3xl', pauseControl = false,
  pauseLabel, strings, className, style, ref, onClick, onKeyDown, onFocus, onBlur, ...rest
}: MarqueeProps) {
  const m = useMessages('marquee', strings);
  const own = useRef<HTMLDivElement>(null);
  const set = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [loop, setLoop] = useState<Animation>();
  const slow = hovered || focused;
  const interactive = !!loop && !pauseControl;
  const hint = interactive ? (paused ? m.resumeHint : m.pauseHint) : undefined;

  // CSS removes the loop entirely for still kits, print and reduced motion.
  useEffect(() => {
    const node = track.current!;
    const sync = () => setLoop(node.getAnimations()[0]);
    sync();
    node.addEventListener('animationstart', sync);
    node.addEventListener('animationcancel', sync);
    return () => {
      node.removeEventListener('animationstart', sync);
      node.removeEventListener('animationcancel', sync);
    };
  }, []);

  // Change speed on the existing timeline. Starting a new animation or
  // changing its duration here would move the logos under the pointer.
  useEffect(() => {
    if (!loop) return;
    const from = loop.playbackRate;
    const to = slow ? 0.25 : 1;
    if (from === to) return;
    const duration = readNumber(track.current!, '--able-duration-long');
    const start = performance.now();
    let frame: number;
    const step = (now: number) => {
      const t = duration > 0 ? Math.min(1, Math.max(0, (now - start) / duration)) : 1;
      loop.updatePlaybackRate(from + (to - from) * t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [loop, slow]);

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
    <Group
      tabIndex={interactive ? 0 : undefined}
      aria-keyshortcuts={interactive ? 'Space Enter' : undefined}
      aria-description={hint}
      title={hint}
      {...rest}
      onHoverChange={setHovered}
      onFocus={(event: React.FocusEvent<HTMLDivElement>) => {
        // Keyboard focus slows the row; focus left by a click or tap (to pause or resume) does not.
        setFocused(event.target.matches(':focus-visible'));
        onFocus?.(event);
      }}
      onBlur={(event: React.FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        onBlur?.(event);
      }}
      onClick={(event: React.MouseEvent<HTMLDivElement>) => {
        onClick?.(event);
        if (!interactive || event.defaultPrevented || !(event.target instanceof Element)) return;
        if (event.target.closest('a, button, input, select, textarea, [contenteditable], [role="button"], [role="link"]')) return;
        setPaused(value => !value);
      }}
      onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
        onKeyDown?.(event);
        if (!interactive || event.defaultPrevented || event.target !== event.currentTarget) return;
        if (event.key === ' ' || event.key === 'Enter') {
          event.preventDefault();
          if (!event.repeat) setPaused(value => !value);
        }
      }}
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
        onBlur={(event: React.FocusEvent<HTMLDivElement>) => {
          if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.scrollLeft = 0;
        }}
      >
        <div ref={track} className="able-Marquee-track">
          <div ref={set} className="able-Marquee-set">{children}</div>
          <div className="able-Marquee-set" aria-hidden="true" inert>{children}</div>
        </div>
      </div>
      {pauseControl && <ToggleButton className="able-Marquee-toggle" aria-label={pauseLabel ?? m.pause} isSelected={paused} onChange={setPaused}>
        <Icon name={paused ? 'play' : 'pause'} size="small" />
      </ToggleButton>}
    </Group>
  );
}
