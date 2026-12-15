import type { ComponentPropsWithRef, ElementType } from 'react';
import { cx, space, type Space } from '../shared';

export type SurfaceProps<T extends ElementType = 'div'> = {
  as?: T;
  /**
   * What the surface is.
   * - `group`: a quiet container for related content, flush with the page.
   * - `raised`: a card that sits above the page.
   * - `overlay`: floating content such as a menu or popover.
   * - `sunken`: a well for secondary content, set into the page.
   */
  variant?: 'group' | 'raised' | 'overlay' | 'sunken';
  padding?: Space;
  /** Lift on hover and show a focus ring: for a surface that is itself a link or button. */
  interactive?: boolean;
} & Omit<ComponentPropsWithRef<T>, 'as'>;

/**
 * A bounded area of the page. Separation comes from the kit: shadow, tint or
 * stroke. Its corners follow the kit's `radius` and `corners`; `relief` is for
 * controls and leaves surfaces alone.
 */
export function Surface<T extends ElementType = 'div'>({
  as,
  variant = 'group',
  padding = 'lg',
  interactive,
  className,
  style,
  ...rest
}: SurfaceProps<T>) {
  const Tag: ElementType = as ?? 'div';
  return (
    <Tag
      {...rest}
      className={cx('able-Surface', className)}
      data-variant={variant}
      data-interactive={interactive || undefined}
      style={{ '--able-_padding': space(padding), ...style }}
    />
  );
}
