'use client';

import { useRef, type ElementType } from 'react';
import { cx } from '../../react/shared';
import { useScrollProgress } from '../motion/driver';
import { clamp, useMergedRef, vars, type Loose, type Polymorphic } from '../shared';

interface ParallaxOwnProps {
  /**
   * Shorthand for a single layer: wraps the children in one `ParallaxLayer`
   * at this depth. Leave it out to place layers yourself.
   */
  depth?: number;
  /**
   * `cover` moves the layers for as long as the scene is on screen, resting
   * when it is centred. `exit` holds them still until the scene starts to
   * leave the top of the viewport: right for a hero, which is already on
   * screen when the page opens.
   */
  range?: 'cover' | 'exit';
  /** Clip layers to the scene's box, for a framed picture with depth inside it. */
  clip?: boolean;
}

export type ParallaxProps<T extends ElementType = 'div'> = Polymorphic<T, ParallaxOwnProps>;

/**
 * A scene whose layers scroll at different speeds, which reads as depth.
 * The scene itself stays in the flow and never moves, so there is no layout
 * shift. Depth is multiplied by the kit's expression: half in functional
 * kits, none in still kits or under reduced motion.
 */
export function Parallax<T extends ElementType = 'div'>(props: ParallaxProps<T>) {
  const { as: Tag = 'div', depth, range = 'cover', clip, className, children, ref, ...rest } = props as Loose<ParallaxOwnProps>;
  const own = useRef<HTMLElement>(null);
  useScrollProgress(own, range, '--able-_view');
  return (
    <Tag
      {...rest}
      ref={useMergedRef(own, ref)}
      className={cx('able-Parallax', className)}
      data-range={range}
      data-clip={clip || undefined}
    >
      {depth === undefined ? children : <ParallaxLayer depth={depth}>{children}</ParallaxLayer>}
    </Tag>
  );
}

interface ParallaxLayerOwnProps {
  /**
   * How far away the layer seems, as a fraction of scroll speed lost:
   * `0.2` scrolls at four fifths of the page's speed and falls behind;
   * `-0.1` runs ahead, in front of the page. Kept within ±0.4, since
   * nothing should move more than the reader did.
   */
  depth?: number;
  /** Fill the scene and bleed past its edges, so a clipped scene never shows a gap. */
  cover?: boolean;
}

export type ParallaxLayerProps<T extends ElementType = 'div'> = Polymorphic<T, ParallaxLayerOwnProps>;

/** One plane of a `Parallax` scene. */
export function ParallaxLayer<T extends ElementType = 'div'>(props: ParallaxLayerProps<T>) {
  const { as: Tag = 'div', depth = 0.1, cover, className, style, ...rest } = props as Loose<ParallaxLayerOwnProps>;
  return (
    <Tag
      {...rest}
      className={cx('able-Parallax-layer', className)}
      data-cover={cover || undefined}
      style={vars(style, { '--able-_depth': clamp(depth, -0.4, 0.4) })}
    />
  );
}
