'use client';

import { ProgressCircle, type ProgressCircleProps } from '../progress-circle/ProgressCircle';
import { rx } from '../shared';

export type SpinnerProps = Omit<ProgressCircleProps, 'value' | 'isIndeterminate' | 'minValue' | 'maxValue'>;

/**
 * Indeterminate progress. Replace the default accessible name with the task in
 * progress. It turns in every kit, because a spinner that stands still reads as
 * stuck: machine kits step round, and under reduced motion it stays in place
 * and breathes slowly.
 */
export function Spinner({ size = 'small', className, ...rest }: SpinnerProps) {
  return <ProgressCircle aria-label="Loading" {...rest} size={size} isIndeterminate className={rx('able-Spinner', className)} />;
}
