'use client';

import { FieldGhost } from '../field/FieldGhost';

import type { ReactNode } from 'react';
import {
  Button as AriaButton,
  Input as AriaInput,
  NumberField as AriaNumberField,
  type NumberFieldProps as AriaNumberFieldProps,
} from 'react-aria-components';
import { FieldControl, FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { rx, type Size } from '../shared';

export interface NumberFieldProps extends Omit<AriaNumberFieldProps, 'children'>, FieldProps {
  /** Paint this text over the current value without changing it. */
  ghostValue?: string;
  placeholder?: string;
  size?: Size;
  /** Content inside the field before the number: an icon or a symbol. */
  prefix?: ReactNode;
  /** Hide the − and + buttons. Arrow keys and the scroll wheel still step the value. */
  hideStepper?: boolean;
}

/**
 * A number you can type or step. Arrow keys step by `step`, Page Up and
 * Page Down by ten steps, Home and End jump to the limits; holding a
 * stepper button repeats. The value is parsed and formatted in the user's
 * locale, and `formatOptions` adds a unit, currency or percent sign.
 *
 * The steppers sit at the end of the field so the number stays aligned with
 * the text in the fields around it.
 */
export function NumberField({
  ghostValue,
  label,
  description,
  errorMessage,
  necessityIndicator,
  descriptionDisplay,
  placeholder,
  size = 'regular',
  prefix,
  hideStepper,
  className,
  ...rest
}: NumberFieldProps) {
  return (
    <AriaNumberField {...rest} className={rx('able-Field able-NumberField', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} descriptionDisplay={descriptionDisplay} isRequired={rest.isRequired}>
        <FieldControl className="able-NumberField-control" data-stepper={hideStepper ? undefined : ''}>
          {prefix != null && <span className="able-Field-adornment" data-slot="prefix">{prefix}</span>}
          <AriaInput className="able-Field-input able-NumberField-input" placeholder={placeholder} />
          {!hideStepper && (
            <span className="able-NumberField-stepper">
              <AriaButton slot="decrement" className="able-NumberField-step"><Icon name="remove" size="small" /></AriaButton>
              <AriaButton slot="increment" className="able-NumberField-step"><Icon name="add" size="small" /></AriaButton>
            </span>
          )}
          {ghostValue != null && <FieldGhost value={ghostValue} />}
        </FieldControl>
      </FieldFrame>
    </AriaNumberField>
  );
}

NumberField.ghostValue = 'text' as const;
