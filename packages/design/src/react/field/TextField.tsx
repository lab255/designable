'use client';

import { FieldGhost } from './FieldGhost';

import type { ReactNode } from 'react';
import {
  Input as AriaInput,
  TextArea as AriaTextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import { rx, type Size } from '../shared';
import { FieldControl, FieldFrame, type FieldProps } from './Field';

export interface TextFieldProps extends Omit<AriaTextFieldProps, 'children'>, FieldProps {
  /** Paint this text over the current value without changing it. */
  ghostValue?: string;
  placeholder?: string;
  size?: Size;
  /** Content inside the field before the text: an icon or a unit. */
  prefix?: ReactNode;
  /** Content inside the field after the text: a unit or an action. */
  suffix?: ReactNode;
  /** Render a multi-line text area with this many rows. */
  rows?: number;
}

/**
 * A single- or multi-line text input with a label, help and validation.
 * Errors are announced and linked to the input; the field is only marked
 * invalid after the user has had a chance to fill it in.
 *
 * In a kit with `relief: 'inset'` the field is a well cut into the surface.
 */
export function TextField({
  ghostValue,
  label,
  description,
  errorMessage,
  necessityIndicator,
  descriptionDisplay,
  placeholder,
  size = 'regular',
  prefix,
  suffix,
  rows,
  className,
  ...rest
}: TextFieldProps) {
  return (
    <AriaTextField {...rest} className={rx('able-Field', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} descriptionDisplay={descriptionDisplay} isRequired={rest.isRequired}>
        <FieldControl data-multiline={rows ? '' : undefined}>
          {prefix != null && <span className="able-Field-adornment" data-slot="prefix">{prefix}</span>}
          {rows ? (
            <AriaTextArea className="able-Field-input" placeholder={placeholder} rows={rows} />
          ) : (
            <AriaInput className="able-Field-input" placeholder={placeholder} />
          )}
          {suffix != null && <span className="able-Field-adornment" data-slot="suffix">{suffix}</span>}
          {ghostValue != null && <FieldGhost value={ghostValue} />}
        </FieldControl>
      </FieldFrame>
    </AriaTextField>
  );
}

TextField.ghostValue = 'text' as const;
