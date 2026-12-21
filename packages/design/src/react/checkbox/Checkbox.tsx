'use client';

import type { ReactNode } from 'react';
import {
  CheckboxButton as AriaCheckboxButton,
  CheckboxField as AriaCheckboxField,
  CheckboxGroup as AriaCheckboxGroup,
  type CheckboxFieldProps as AriaCheckboxFieldProps,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
} from 'react-aria-components';
import { ChoiceHead, FieldError, FieldHelp, FieldLabelRow, necessityOf, type FieldProps } from '../field/Field';
import { rx } from '../shared';

export interface CheckboxProps extends Omit<AriaCheckboxFieldProps, 'children'> {
  /** Draw the proposed position without changing the selection. */
  ghostValue?: boolean;
  /** The label. Without one, pass `aria-label`. */
  children?: ReactNode;
  /** Help shown under the label. Read out after it. */
  description?: ReactNode;
  /** Shown when the checkbox is invalid, for example a required consent left unticked. */
  errorMessage?: FieldProps['errorMessage'];
  /**
   * `start` puts the box before the label. `end` puts the label and its help
   * first and the box at the row's far edge, centred on them, and makes the
   * whole row the target: for a column of settings, or beside Switches in a
   * `SettingList`.
   */
  controlPosition?: 'start' | 'end';
  /**
   * `tip` moves the description into a HelpTip after the label, so options
   * with and without help are one height. It is still announced with the
   * checkbox. An error message always shows inline.
   */
  descriptionDisplay?: FieldProps['descriptionDisplay'];
}

/**
 * A choice that is on or off and waits for the form to be submitted. Toggle
 * it with a click on the box or its label, or with Space. For a setting that
 * takes effect at once, use a Switch.
 *
 * `isIndeterminate` shows a dash: some, but not all, of what the checkbox
 * stands for is selected.
 */
export function Checkbox({
  ghostValue,
  children,
  description,
  errorMessage,
  controlPosition = 'start',
  descriptionDisplay = 'inline',
  className,
  ...rest
}: CheckboxProps) {
  // A tip follows the label; with no label there is nothing for it to follow.
  const display = description != null && children != null ? descriptionDisplay : 'inline';
  const button = (
    <AriaCheckboxButton className="able-Checkbox-button">
      <span className="able-Checkbox-box" data-ghost={typeof ghostValue === 'boolean' ? ghostValue : undefined}>
        <svg className="able-Checkbox-mark" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
          <path className="able-Checkbox-check" d="M3.5 8.5l3 3 6-6.5" pathLength={1} />
          <path className="able-Checkbox-dash" d="M4 8h8" pathLength={1} />
        </svg>
      </span>
      {children != null && <span className="able-Checkbox-label">{children}</span>}
    </AriaCheckboxButton>
  );
  return (
    <AriaCheckboxField
      {...rest}
      className={rx('able-Checkbox', className)}
      data-control-position={controlPosition}
      data-description-display={display}
    >
      <ChoiceHead position={controlPosition} tip={display === 'tip' ? description : undefined} label={children} part="able-Checkbox">
        {button}
      </ChoiceHead>
      {description != null && <FieldHelp display={display} className="able-Checkbox-description">{description}</FieldHelp>}
      <FieldError className="able-Checkbox-error">{errorMessage}</FieldError>
    </AriaCheckboxField>
  );
}

export interface CheckboxGroupProps extends Omit<AriaCheckboxGroupProps, 'children'>, FieldProps {
  /** The checkboxes. Give each a `value`. */
  children?: ReactNode;
  /** Lay the options out in a column or along a line that wraps. */
  orientation?: 'vertical' | 'horizontal';
  /** `card` gives each option its own bordered row: for a few weighty choices with descriptions. */
  variant?: 'plain' | 'card';
}

/**
 * A labelled set of checkboxes that produces a list of values. The group's
 * label, help and error are announced with each checkbox, and validation
 * (such as "choose at least one") belongs to the group.
 */
export function CheckboxGroup({
  label,
  description,
  errorMessage,
  necessityIndicator,
  descriptionDisplay = 'inline',
  orientation = 'vertical',
  variant = 'plain',
  className,
  children,
  ...rest
}: CheckboxGroupProps) {
  const display = label != null ? descriptionDisplay : 'inline';
  return (
    <AriaCheckboxGroup {...rest} className={rx('able-Field able-ChoiceGroup', className)} data-orientation={orientation} data-variant={variant}>
      {label != null && (
        <FieldLabelRow necessity={necessityOf(necessityIndicator, rest.isRequired)} tip={display === 'tip' ? description : undefined}>
          {label}
        </FieldLabelRow>
      )}
      <div className="able-ChoiceGroup-items">{children}</div>
      {description != null && <FieldHelp display={display}>{description}</FieldHelp>}
      <FieldError>{errorMessage}</FieldError>
    </AriaCheckboxGroup>
  );
}

Checkbox.ghostValue = 'position' as const;
