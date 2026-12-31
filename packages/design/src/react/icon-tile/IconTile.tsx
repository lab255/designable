import type { ComponentPropsWithRef, CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '../icon/Icon';
import { cx, hueColor, type Hue, type Size } from '../shared';

export interface IconTileProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  /** An icon from the system set. */
  icon?: IconName;
  /** Your own picture instead: an SVG that draws in `currentColor`. */
  children?: ReactNode;
  /** The tile's colour. Without one the tile is neutral. */
  hue?: Hue;
  size?: Size;
  /** An accessible name. Give one only when no words stand beside the tile. */
  label?: string;
}

/**
 * A picture on a tint of its own colour, to find a kind of thing by eye in a
 * list or on a card: a category, a department, an app. It is decoration beside
 * words, so it is hidden from assistive technology unless it has a `label`.
 * It is not a button; for that, use `Button` with an icon.
 */
export function IconTile({ icon, children, hue, size = 'regular', label, className, style, ...rest }: IconTileProps) {
  return (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      {...rest}
      className={cx('able-IconTile', className)}
      data-size={size}
      data-hue={hue}
      style={hue ? ({ '--able-_hue': hueColor(hue), ...style } as CSSProperties) : style}
    >
      {children ?? (icon && <Icon name={icon} />)}
    </span>
  );
}
