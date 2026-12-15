'use client';

import type { ReactNode } from 'react';
import { Switch as AriaSwitch, type SwitchProps as AriaSwitchProps } from 'react-aria-components';
import { rx } from '../shared';

export interface SwitchProps extends Omit<AriaSwitchProps, 'children'> {
  /** The label. Without one, pass `aria-label`. */
  children?: ReactNode;
  /** Help shown under the label. */
  description?: ReactNode;
  /** Put the label before the switch and push the switch to the far edge: for rows of settings. */
  labelPosition?: 'start' | 'end';
}

/**
 * An on/off control that takes effect immediately. Toggle with a tap,
 * Space, or by dragging the thumb. For a choice that waits for a Save
 * button, use a checkbox. For several in a column, use a `SettingList`.
 */
export function Switch({ children, description, labelPosition = 'end', className, ...rest }: SwitchProps) {
  return (
    <AriaSwitch {...rest} className={rx('able-Switch', className)} data-label-position={labelPosition}>
      <span className="able-Switch-track">
        <span className="able-Switch-thumb" />
      </span>
      {(children != null || description != null) && (
        <span className="able-Switch-text">
          {children != null && <span className="able-Switch-label">{children}</span>}
          {description != null && <span className="able-Switch-description">{description}</span>}
        </span>
      )}
    </AriaSwitch>
  );
}
