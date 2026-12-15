import type { ComponentPropsWithRef } from 'react';
import { Icon } from '../icon/Icon';
import { cx, type Status, type Tone } from '../shared';

export interface BadgeProps extends ComponentPropsWithRef<'span'> {
  tone?: Tone | Status;
}

/** A non-interactive label or count. Status badges pair their colour with a distinct glyph. */
export function Badge({ tone = 'neutral', className, children, ...rest }: BadgeProps) {
  return (
    <span {...rest} className={cx('able-Badge', className)} data-tone={tone}>
      {tone !== 'neutral' && tone !== 'accent' && <Icon name={tone} size="small" />}
      {children}
    </span>
  );
}
