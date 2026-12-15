'use client';

import { useRef, type ElementType } from 'react';
import { cx } from '../../react/shared';
import { useScrollProgress } from '../motion/driver';
import { clamp, useMergedRef, vars, type Loose, type Polymorphic } from '../shared';

interface PinnedSceneOwnProps {
  /**
   * How long the scene stays pinned, in viewport heights of scrolling.
   * Multiplied by the kit's expression, so a functional kit pins for half
   * as long and a still kit does not pin at all.
   */
  length?: number;
  /** Lay the stage out as a centred column. On by default. */
  centered?: boolean;
}

export type PinnedSceneProps<T extends ElementType = 'section'> = Polymorphic<T, PinnedSceneOwnProps>;

/**
 * A section that holds still while you scroll through it. Its stage fills
 * the viewport and sticks; `ScrollZoom` and `SceneLayer` inside it play
 * against how far through you are. When the scene ends the page carries on.
 *
 * Everything on the stage must fit one viewport. Without motion (still
 * kits, reduced motion, print, very short windows) the scene is an ordinary
 * section with everything in its settled place.
 */
export function PinnedScene<T extends ElementType = 'section'>(props: PinnedSceneProps<T>) {
  const { as: Tag = 'section', length = 1, centered = true, className, style, children, ref, ...rest } = props as Loose<PinnedSceneOwnProps>;
  const own = useRef<HTMLElement>(null);
  useScrollProgress(own, 'contain', '--able-_pin');
  return (
    <Tag
      {...rest}
      ref={useMergedRef(own, ref)}
      className={cx('able-Scene', className)}
      style={vars(style, { '--able-_length': clamp(length, 0, 4) })}
    >
      <div className="able-Scene-stage" data-centered={centered || undefined}>{children}</div>
    </Tag>
  );
}

interface SpanProps {
  /** Where in the scene the change begins, 0 to 1. */
  start?: number;
  /** Where it has finished. What is left after it is the settle. */
  end?: number;
}

interface ScrollZoomOwnProps extends SpanProps {
  /** The scale it starts at. Above 1 it settles down into place; below 1 it grows into it. */
  from?: number;
  /** The scale it settles at. */
  to?: number;
  /** The point it scales about, as a CSS `transform-origin`. */
  origin?: string;
  /**
   * `scene` plays against the enclosing `PinnedScene`. `view` plays as the
   * element itself rises through the viewport, settling as it reaches the
   * middle: a zoom with no pin.
   */
  timeline?: 'scene' | 'view';
}

export type ScrollZoomProps<T extends ElementType = 'div'> = Polymorphic<T, ScrollZoomOwnProps>;

/**
 * Scales its content as you scroll, then lets it settle: the product-page
 * move. The zoom is transform only, so the layout never changes, and it is
 * multiplied by the kit's expression.
 */
export function ScrollZoom<T extends ElementType = 'div'>(props: ScrollZoomProps<T>) {
  const { as: Tag = 'div', from = 1.25, to = 1, start = 0, end = 0.85, origin, timeline = 'scene', className, style, ref, ...rest } = props as Loose<ScrollZoomOwnProps>;
  const own = useRef<HTMLElement>(null);
  // In a scene the scene measures; on its own the element measures itself.
  useScrollProgress(timeline === 'view' ? own : none, 'cover', '--able-_view');
  return (
    <Tag
      {...rest}
      ref={useMergedRef(own, ref)}
      className={cx('able-ScrollZoom', className)}
      data-timeline={timeline}
      style={vars(style, {
        '--able-_from': from,
        '--able-_to': to,
        '--able-_start': clamp(start, 0, 0.99),
        '--able-_end': clamp(end, start + 0.01, 1),
        '--able-_origin': origin,
      })}
    />
  );
}

const none = { current: null };

interface SceneLayerOwnProps extends SpanProps {
  /** `enter` fades and rises in over its span. `exit` is there from the start and leaves over it. */
  effect?: 'enter' | 'exit';
}

export type SceneLayerProps<T extends ElementType = 'div'> = Polymorphic<T, SceneLayerOwnProps>;

/** Content on a `PinnedScene` stage that arrives, or leaves, at a set point in the scroll. */
export function SceneLayer<T extends ElementType = 'div'>(props: SceneLayerProps<T>) {
  const { as: Tag = 'div', effect = 'enter', start = effect === 'enter' ? 0.55 : 0, end = effect === 'enter' ? 0.85 : 0.3, className, style, ...rest } = props as Loose<SceneLayerOwnProps>;
  return (
    <Tag
      {...rest}
      className={cx('able-SceneLayer', className)}
      data-effect={effect}
      style={vars(style, { '--able-_start': clamp(start, 0, 0.99), '--able-_end': clamp(end, start + 0.01, 1) })}
    />
  );
}
