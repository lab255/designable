'use client';

import { ProgressCircle, type ProgressCircleProps } from '../progress-circle/ProgressCircle';
import { rx } from '../shared';
import type { SpinnerStyle } from './SpinnerShapes';

export { SLASH_LEAN_DEG, type SpinnerStyle } from './SpinnerShapes';

export interface SpinnerProps extends Omit<ProgressCircleProps, 'value' | 'isIndeterminate' | 'minValue' | 'maxValue' | 'spinnerVariant'> {
  /**
   * The drawing.
   * - `ring`: an arc turning smoothly. The default.
   * - `dots`: eight dots; the brightest steps round one dot at a time.
   * - `slashes`: three forward-leaning bars, `///`, with emphasis passing
   *   from the first to the last.
   *
   * Leave it out to follow the kit's `spinner` parameter.
   */
  variant?: SpinnerStyle;
}

/**
 * Indeterminate progress. Replace the default accessible name with the task in
 * progress. It moves in every kit, because a spinner that stands still reads
 * as stuck: a ring and slashes move smoothly, dots step one dot at a time, and
 * under reduced motion it stays in place and breathes slowly.
 */
export function Spinner({ size = 'small', variant, className, ...rest }: SpinnerProps) {
  return <ProgressCircle aria-label="Loading" {...rest} size={size} isIndeterminate spinnerVariant={variant} className={rx('able-Spinner', className)} />;
}
