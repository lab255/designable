'use client';

import { ProgressCircle, type ProgressCircleProps } from '../progress-circle/ProgressCircle';
import { rx } from '../shared';

export type SpinnerProps = Omit<ProgressCircleProps, 'value' | 'isIndeterminate' | 'minValue' | 'maxValue'>;

/** Indeterminate progress. Replace the default accessible name with the task in progress. */
export function Spinner({ size = 'small', className, ...rest }: SpinnerProps) {
  return <ProgressCircle aria-label="Loading" {...rest} size={size} isIndeterminate className={rx('able-Spinner', className)} />;
}
