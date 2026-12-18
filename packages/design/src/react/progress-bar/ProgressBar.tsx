'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ProgressBar as Root, Label } from 'react-aria-components';
import { rx } from '../shared';

/**
 * How an indeterminate bar moves.
 * - `sweep`: a segment glides from end to end and back, easing at both ends.
 * - `pass`: a segment enters at the start, leaves completely at the end, and comes round again.
 */
export type ProgressBarIndeterminateStyle = 'sweep' | 'pass';

export interface ProgressBarProps extends Omit<ComponentPropsWithRef<typeof Root>, 'children'> {
  label?: ReactNode;
  showValue?: boolean;
  /** How the bar moves while `isIndeterminate`. Defaults to `sweep`. */
  indeterminateStyle?: ProgressBarIndeterminateStyle;
}

/**
 * A labelled task with a localised value. Use `isIndeterminate` when the total
 * is unknown: the bar then always moves, in every kit, because a still bar
 * cannot be told from a stuck one. It glides in every kit, machine kits at a
 * calmer pace, and under reduced motion the bar stays put and pulses slowly.
 */
export function ProgressBar({ label, showValue = true, indeterminateStyle = 'sweep', className, ...rest }: ProgressBarProps) {
  return (
    <Root {...rest} className={rx('able-ProgressBar', className)}>
      {({ percentage, valueText, isIndeterminate }) => (
        <>
          {label && <Label className="able-ProgressBar-label">{label}</Label>}
          {showValue && !isIndeterminate && <span className="able-ProgressBar-value">{valueText}</span>}
          <div className="able-ProgressBar-track">
            <div className="able-ProgressBar-fill" data-indeterminate={isIndeterminate ? indeterminateStyle : undefined}
              style={{ inlineSize: isIndeterminate || percentage == null ? undefined : percentage + '%' }} />
          </div>
        </>
      )}
    </Root>
  );
}
