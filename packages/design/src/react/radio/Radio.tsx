'use client';

import type { ReactNode } from 'react';
import {
  RadioButton as AriaRadioButton,
  RadioField as AriaRadioField,
  RadioGroup as AriaRadioGroup,
  type RadioFieldProps as AriaRadioFieldProps,
  type RadioGroupProps as AriaRadioGroupProps,
} from 'react-aria-components';
import { FieldDescription, FieldError, FieldLabel, necessityOf, type FieldProps } from '../field/Field';
import { rx } from '../shared';

export interface RadioGroupProps extends Omit<AriaRadioGroupProps, 'children'>, FieldProps {
  /** The options: `Radio` elements, each with a `value`. */
  children?: ReactNode;
  /** `card` gives each option its own bordered row: for a few weighty choices with descriptions. */
  variant?: 'plain' | 'card';
}

/**
 * One choice from a short list where every option should be visible at once.
 * The group is a single tab stop; arrow keys move between options and select
 * as they go. Past about six options, use a Select.
 */
export function RadioGroup({
  label,
  description,
  errorMessage,
  necessityIndicator,
  variant = 'plain',
  className,
  children,
  ...rest
}: RadioGroupProps) {
  return (
    <AriaRadioGroup {...rest} className={rx('able-Field able-ChoiceGroup', className)} data-variant={variant}>
      {label != null && <FieldLabel necessity={necessityOf(necessityIndicator, rest.isRequired)}>{label}</FieldLabel>}
      <div className="able-ChoiceGroup-items">{children}</div>
      {description != null && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{errorMessage}</FieldError>
    </AriaRadioGroup>
  );
}

export interface RadioProps extends Omit<AriaRadioFieldProps, 'children'> {
  /** The label. Without one, pass `aria-label`. */
  children?: ReactNode;
  /** Help shown under the label. Read out after it. */
  description?: ReactNode;
}

/** One option in a RadioGroup. */
export function Radio({ children, description, className, ...rest }: RadioProps) {
  return (
    <AriaRadioField {...rest} className={rx('able-Radio', className)}>
      <AriaRadioButton className="able-Radio-button">
        <span className="able-Radio-box"><span className="able-Radio-dot" /></span>
        {children != null && <span className="able-Radio-label">{children}</span>}
      </AriaRadioButton>
      {description != null && <FieldDescription className="able-Radio-description">{description}</FieldDescription>}
    </AriaRadioField>
  );
}
