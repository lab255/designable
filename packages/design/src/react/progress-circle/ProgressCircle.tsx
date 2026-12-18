'use client';

import type { ComponentPropsWithRef } from 'react';
import { ProgressBar } from 'react-aria-components';
import { rx, type Size } from '../shared';
import { SpinnerShapes, type SpinnerStyle } from '../spinner/SpinnerShapes';

export interface ProgressCircleProps extends Omit<ComponentPropsWithRef<typeof ProgressBar>, 'children'> {
  size?: Size;
  /**
   * How it is drawn while indeterminate: `ring`, `dots` or `slashes`. Leave
   * it out to follow the kit's `spinner` (a ring unless the kit says
   * otherwise). A determinate value is always a ring.
   */
  spinnerVariant?: SpinnerStyle;
}

/**
 * Compact progress beside a task. Give it an accessible name with aria-label
 * or aria-labelledby. When the value reaches the end the ring closes, then a
 * tick draws itself inside it. Indeterminate, it always moves, smoothly, in
 * every kit; under reduced motion it pulses slowly in place instead.
 * Nothing but the ring is drawn until the value is complete.
 */
export function ProgressCircle({ size = 'regular', spinnerVariant, className, ...rest }: ProgressCircleProps) {
  return (
    <ProgressBar {...rest} data-size={size} className={rx('able-ProgressCircle', className)}
      data-indeterminate={rest.isIndeterminate || undefined}
      data-spinner={rest.isIndeterminate ? spinnerVariant : undefined}>
      {({ percentage, isIndeterminate }) => {
        const complete = !isIndeterminate && percentage === 100;
        return (
          <svg viewBox="0 0 32 32" aria-hidden="true" fill="none" data-complete={complete || undefined}>
            <g className="able-ProgressCircle-ring">
              <circle className="able-ProgressCircle-track" cx="16" cy="16" r="14" />
              <circle className="able-ProgressCircle-value" cx="16" cy="16" r="14" pathLength="100"
                transform="rotate(-90 16 16)" strokeDasharray="100"
                opacity={percentage === 0 ? 0 : 1} strokeDashoffset={100 - (percentage ?? 70)} />
            </g>
            {isIndeterminate ? <SpinnerShapes size={32} />
              /* Always there when determinate, so completing draws it rather than mounting it. */
              : <path className="able-ProgressCircle-tick" d="M10 16l4 4 8-8" pathLength="100" />}
          </svg>
        );
      }}
    </ProgressBar>
  );
}
