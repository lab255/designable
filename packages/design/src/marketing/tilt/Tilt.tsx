'use client';

import { useEffect, useRef, type ElementType } from 'react';
import { cx } from '../../react/shared';
import { isStill } from '../motion/driver';
import { clamp, useMergedRef, vars, type Loose, type Polymorphic } from '../shared';

interface TiltOwnProps {
  /** The most it leans, in degrees, in a fully expressive kit with depth. Keep it small. */
  max?: number;
}

export type TiltProps<T extends ElementType = 'div'> = Polymorphic<T, TiltOwnProps>;

/**
 * Lets a product shot lean a few degrees toward the pointer, as if it were
 * a physical card. For one hero object, not for every card on a page.
 *
 * The lean is multiplied by the kit's expression and by its depth, so it
 * exists only where the kit already has shadows to make it read: in a flat,
 * technical kit it does nothing. Mouse only; touch, pen, keyboard and
 * reduced motion never see it.
 */
export function Tilt<T extends ElementType = 'div'>(props: TiltProps<T>) {
  const { as: Tag = 'div', max = 3, className, style, children, ref, ...rest } = props as Loose<TiltOwnProps>;
  const own = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = own.current;
    if (!el || isStill(el) || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const write = () => {
      frame = 0;
      el.style.setProperty('--able-_x', x.toFixed(3));
      el.style.setProperty('--able-_y', y.toFixed(3));
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const rect = el.getBoundingClientRect();
      x = clamp(((event.clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
      y = clamp(((event.clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
      el.dataset.tilting = '';
      if (!frame) frame = requestAnimationFrame(write);
    };
    const leave = () => {
      x = 0;
      y = 0;
      delete el.dataset.tilting;
      if (!frame) frame = requestAnimationFrame(write);
    };
    el.addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerleave', leave, { passive: true });
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(frame);
      el.style.removeProperty('--able-_x');
      el.style.removeProperty('--able-_y');
      delete el.dataset.tilting;
    };
  }, []);

  return (
    <Tag {...rest} ref={useMergedRef(own, ref)} className={cx('able-Tilt', className)} style={vars(style, { '--able-_max': clamp(max, 0, 8) })}>
      <div className="able-Tilt-body">{children}</div>
    </Tag>
  );
}
