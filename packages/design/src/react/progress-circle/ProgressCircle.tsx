'use client';

import type { ComponentPropsWithRef } from 'react';
import { ProgressBar } from 'react-aria-components';
import { rx, type Size } from '../shared';

export interface ProgressCircleProps extends Omit<ComponentPropsWithRef<typeof ProgressBar>, 'children'> {
  size?: Size;
}

/** Compact progress beside a task. Give it an accessible name with aria-label or aria-labelledby. */
export function ProgressCircle({ size = 'regular', className, ...rest }: ProgressCircleProps) {
  return (
    <ProgressBar {...rest} data-size={size} className={rx('able-ProgressCircle', className)}
      data-indeterminate={rest.isIndeterminate || undefined}>
      {({ percentage }) => (
        <svg viewBox="0 0 32 32" aria-hidden="true" fill="none">
          <circle className="able-ProgressCircle-track" cx="16" cy="16" r="14" />
          <circle className="able-ProgressCircle-value" cx="16" cy="16" r="14" pathLength="100"
            transform="rotate(-90 16 16)" strokeDasharray={percentage === 100 ? undefined : '100'}
            opacity={percentage === 0 ? 0 : 1} strokeDashoffset={100 - (percentage ?? 68)} />
          {percentage === 100 && <path d="M10 16l4 4 8-8" stroke="currentColor" />}
        </svg>
      )}
    </ProgressBar>
  );
}
