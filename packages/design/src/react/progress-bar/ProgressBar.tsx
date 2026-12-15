'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import { ProgressBar as Root, Label } from 'react-aria-components';
import { rx } from '../shared';

export interface ProgressBarProps extends Omit<ComponentPropsWithRef<typeof Root>, 'children'> {
  label?: ReactNode;
  showValue?: boolean;
}

/** A labelled task with a localised value. Use isIndeterminate when the total is unknown. */
export function ProgressBar({ label, showValue = true, className, ...rest }: ProgressBarProps) {
  return (
    <Root {...rest} className={rx('able-ProgressBar', className)}>
      {({ percentage, valueText, isIndeterminate }) => (
        <>
          {label && <Label className="able-ProgressBar-label">{label}</Label>}
          {showValue && !isIndeterminate && <span className="able-ProgressBar-value">{valueText}</span>}
          <div className="able-ProgressBar-track">
            <div className="able-ProgressBar-fill" data-indeterminate={isIndeterminate || undefined}
              style={{ inlineSize: percentage == null ? undefined : percentage + '%' }} />
          </div>
        </>
      )}
    </Root>
  );
}
