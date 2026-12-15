'use client';

import type { ReactNode } from 'react';
import {
  CheckboxButton as AriaCheckboxButton,
  CheckboxField as AriaCheckboxField,
  CheckboxGroup as AriaCheckboxGroup,
  type CheckboxFieldProps as AriaCheckboxFieldProps,
  type CheckboxGroupProps as AriaCheckboxGroupProps,
} from 'react-aria-components';
import { FieldDescription, FieldError, FieldLabel, necessityOf, type FieldProps } from '../field/Field';
import { rx } from '../shared';

export interface CheckboxProps extends Omit<AriaCheckboxFieldProps, 'children'> {
  /** The label. Without one, pass `aria-label`. */
  children?: ReactNode;
  /** Help shown under the label. Read out after it. */
  description?: ReactNode;
  /** Shown when the checkbox is invalid, for example a required consent left unticked. */
  errorMessage?: FieldProps['errorMessage'];
}

/**
 * A choice that is on or off and waits for the form to be submitted. Toggle
 * it with a click on the box or its label, or with Space. For a setting that
 * takes effect at once, use a Switch.
 *
 * `isIndeterminate` shows a dash: some, but not all, of what the checkbox
 * stands for is selected.
 */
export function Checkbox({ children, description, errorMessage, className, ...rest }: CheckboxProps) {
  return (
    <AriaCheckboxField {...rest} className={rx('able-Checkbox', className)}>
      <AriaCheckboxButton className="able-Checkbox-button">
        <span className="able-Checkbox-box">
          <svg className="able-Checkbox-mark" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
            <path className="able-Checkbox-check" d="M3.5 8.5l3 3 6-6.5" pathLength={1} />
            <path className="able-Checkbox-dash" d="M4 8h8" pathLength={1} />
          </svg>
        </span>
        {children != null && <span className="able-Checkbox-label">{children}</span>}
      </AriaCheckboxButton>
      {description != null && <FieldDescription className="able-Checkbox-description">{description}</FieldDescription>}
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
  orientation = 'vertical',
  variant = 'plain',
  className,
  children,
  ...rest
}: CheckboxGroupProps) {
  return (
    <AriaCheckboxGroup {...rest} className={rx('able-Field able-ChoiceGroup', className)} data-orientation={orientation} data-variant={variant}>
      {label != null && <FieldLabel necessity={necessityOf(necessityIndicator, rest.isRequired)}>{label}</FieldLabel>}
      <div className="able-ChoiceGroup-items">{children}</div>
      {description != null && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{errorMessage}</FieldError>
    </AriaCheckboxGroup>
  );
}
