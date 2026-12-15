import type { ComponentPropsWithRef } from 'react';
import { cx } from '../shared';
import { icons, type IconName } from './icons';

export type { IconName };

export interface IconProps extends Omit<ComponentPropsWithRef<'svg'>, 'children' | 'name'> {
  name: IconName;
  /**
   * An accessible name. Give one only when the icon stands alone; beside a
   * text label the icon is decoration and is hidden from assistive technology.
   */
  label?: string;
  /** Size relative to the text it sits in. */
  size?: 'small' | 'regular' | 'large';
}

/** An icon from the system set. Takes its colour from the surrounding text. */
export function Icon({ name, label, size = 'regular', className, ...rest }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...rest}
      className={cx('able-Icon', className)}
      data-size={size}
    >
      <path d={icons[name]} />
    </svg>
  );
}
