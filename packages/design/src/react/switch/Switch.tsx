'use client';

import type { ReactNode } from 'react';
import {
  SwitchButton as AriaSwitchButton,
  SwitchField as AriaSwitchField,
  type SwitchFieldProps as AriaSwitchFieldProps,
} from 'react-aria-components';
import { ChoiceHead, FieldHelp, type FieldProps } from '../field/Field';
import { rx } from '../shared';

export interface SwitchProps extends Omit<AriaSwitchFieldProps, 'children'> {
  /** Draw the proposed position without changing the selection. */
  ghostValue?: boolean;
  /** The label. Without one, pass `aria-label`. */
  children?: ReactNode;
  /** Help shown under the label, and announced with the switch. */
  description?: ReactNode;
  /**
   * `start` puts the switch before its label. `end` puts the label and its
   * help first and the switch at the row's far edge, centred on them, and
   * makes the whole row the target: for rows of settings.
   */
  controlPosition?: 'start' | 'end';
  /**
   * @deprecated Use `controlPosition`. `labelPosition="start"` is
   * `controlPosition="end"`.
   */
  labelPosition?: 'start' | 'end';
  /**
   * `tip` moves the description into a HelpTip after the label, so rows with
   * and without help are one height. It is still announced with the switch.
   */
  descriptionDisplay?: FieldProps['descriptionDisplay'];
}

/**
 * An on/off control that takes effect immediately. Toggle with a tap,
 * Space, or by dragging the thumb. For a choice that waits for a Save
 * button, use a checkbox. For several in a column, use a `SettingList`.
 */
export function Switch({
  ghostValue,
  children,
  description,
  controlPosition,
  labelPosition,
  descriptionDisplay = 'inline',
  className,
  ...rest
}: SwitchProps) {
  const position = controlPosition ?? (labelPosition === 'start' ? 'end' : 'start');
  const display = description != null && children != null ? descriptionDisplay : 'inline';
  return (
    <AriaSwitchField {...rest} className={rx('able-Switch', className)} data-control-position={position} data-description-display={display}>
      <ChoiceHead position={position} tip={display === 'tip' ? description : undefined} label={children} part="able-Switch">
        <AriaSwitchButton className="able-Switch-button">
          <span className="able-Switch-track">
            <span className="able-Switch-thumb" />
            {typeof ghostValue === 'boolean' && <span aria-hidden className="able-Switch-ghost" data-on={ghostValue} />}
          </span>
          {children != null && <span className="able-Switch-label">{children}</span>}
        </AriaSwitchButton>
      </ChoiceHead>
      {description != null && <FieldHelp display={display} className="able-Switch-description">{description}</FieldHelp>}
    </AriaSwitchField>
  );
}

Switch.ghostValue = 'position' as const;
