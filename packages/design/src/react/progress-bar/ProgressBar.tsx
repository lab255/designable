'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ProgressBar as Root, Label, useLocale } from 'react-aria-components';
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
  /**
   * A second amount on the same scale, drawn as an outline beyond the filled
   * part: held but not used, tried but not finished, loaded but not played.
   * `label` says it in words, with its number, such as `80% reserved`; it is
   * shown under the bar and read after the value. Nothing is drawn when it is
   * no larger than `value`.
   */
  secondary?: { value: number; label: string };
  /** How the bar moves while `isIndeterminate`. Defaults to `sweep`. */
  indeterminateStyle?: ProgressBarIndeterminateStyle;
}

/**
 * A labelled task with a localised value. Use `isIndeterminate` when the total
 * is unknown: the bar then always moves, in every kit, because a still bar
 * cannot be told from a stuck one. It glides in every kit, machine kits at a
 * calmer pace, and under reduced motion the bar stays put and pulses slowly.
 */
export function ProgressBar({ label, showValue = true, indeterminateStyle = 'sweep', secondary, className, ...rest }: ProgressBarProps) {
  const { locale } = useLocale();
  const { value = 0, minValue = 0, maxValue = 100, formatOptions = { style: 'percent' }, valueLabel } = rest;
  const share = (amount: number) => Math.max(0, Math.min(1, (amount - minValue) / (maxValue - minValue)));
  const own =
    typeof valueLabel === 'string'
      ? valueLabel
      : new Intl.NumberFormat(locale, formatOptions).format(formatOptions.style === 'percent' ? share(value) : value);
  const second = secondary && !rest.isIndeterminate ? secondary : undefined;
  return (
    <Root {...rest} {...(second && { valueLabel: `${own}, ${second.label}` })} className={rx('able-ProgressBar', className)}
      data-secondary={second ? '' : undefined}>
      {({ percentage, valueText, isIndeterminate }) => (
        <>
          {label && <Label className="able-ProgressBar-label">{label}</Label>}
          {showValue && !isIndeterminate && <span className="able-ProgressBar-value">{second ? own : valueText}</span>}
          <div className="able-ProgressBar-track">
            <div className="able-ProgressBar-fill" data-indeterminate={isIndeterminate ? indeterminateStyle : undefined}
              style={{ inlineSize: isIndeterminate || percentage == null ? undefined : percentage + '%' }} />
            {second && share(second.value) > share(value) && (
              <div className="able-ProgressBar-secondary" style={{ inlineSize: Number(((share(second.value) - share(value)) * 100).toFixed(2)) + '%' }} />
            )}
          </div>
          {second && <span className="able-ProgressBar-note">{second.label}</span>}
        </>
      )}
    </Root>
  );
}
