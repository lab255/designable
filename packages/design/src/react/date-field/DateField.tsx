'use client';

import {
  DateField as AriaDateField,
  TimeField as AriaTimeField,
  type DateFieldProps as AriaDateFieldProps,
  type DateValue,
  type TimeFieldProps as AriaTimeFieldProps,
  type TimeValue,
} from 'react-aria-components';
import { FieldFrame, type FieldProps } from '../field/Field';
import { rx, type Size } from '../shared';
import { DateSegments } from './DateSegments';

export interface DateFieldProps<T extends DateValue> extends Omit<AriaDateFieldProps<T>, 'children'>, FieldProps {
  /** Paint this text over the current value without changing it. */
  ghostValue?: string;
  size?: Size;
}

/**
 * A date you type. Each part is its own small field in the order the user's
 * locale writes them; typing two digits moves on by itself, arrow keys step
 * a part up or down, and Backspace clears it. There is no format to guess
 * and no way to type a letter.
 *
 * Best for a date people already know: a birthday, an expiry. When they need
 * to see the week to decide, use a DatePicker.
 */
export function DateField<T extends DateValue>({
  ghostValue,
  label, description, errorMessage, necessityIndicator, size = 'regular', shouldForceLeadingZeros = true, className, ...rest
}: DateFieldProps<T>) {
  return (
    <AriaDateField {...rest} shouldForceLeadingZeros={shouldForceLeadingZeros} className={rx('able-Field able-DateField', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <DateSegments ghostValue={ghostValue} className="able-Field-control able-DateInput" />
      </FieldFrame>
    </AriaDateField>
  );
}

export interface TimeFieldProps<T extends TimeValue> extends Omit<AriaTimeFieldProps<T>, 'children'>, FieldProps {
  size?: Size;
}

/**
 * A time you type, on the locale's 12- or 24-hour clock. It behaves like a
 * DateField: digits fill a part and move on, arrow keys step, and A or P
 * sets the half of the day. `minValue` and `maxValue` bound it.
 */
export function TimeField<T extends TimeValue>({
  label, description, errorMessage, necessityIndicator, size = 'regular', shouldForceLeadingZeros = true, className, ...rest
}: TimeFieldProps<T>) {
  return (
    <AriaTimeField {...rest} shouldForceLeadingZeros={shouldForceLeadingZeros} className={rx('able-Field able-TimeField', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <DateSegments className="able-Field-control able-DateInput" />
      </FieldFrame>
    </AriaTimeField>
  );
}

DateField.ghostValue = 'text' as const;
