import type { ComponentPropsWithRef } from 'react';
import { cx } from '../shared';

export interface SkeletonProps extends Omit<ComponentPropsWithRef<'span'>, 'children'> {
  /** Stagger sequences consecutive placeholders within their parent. */
  animation?: 'pulse' | 'wave' | 'stagger' | 'none';
  variant?: 'text' | 'avatar' | 'block';
}

/** Reserve space as content loads. This shape is decorative. Announce loading once on the surrounding region. */
export function Skeleton({ className, animation = 'pulse', variant = 'text', ...rest }: SkeletonProps) {
  return (
    <span
      {...rest}
      className={cx('able-Skeleton', className)}
      data-variant={variant}
      data-animation={animation}
      aria-hidden="true"
    />
  );
}
