'use client';

import type { ComponentPropsWithRef, ReactNode } from 'react';
import {
  FieldError as AriaFieldError,
  Label as AriaLabel,
  Text as AriaText,
  type FieldErrorProps as AriaFieldErrorProps,
  type FieldErrorRenderProps,
  type LabelProps as AriaLabelProps,
  type TextProps as AriaTextProps,
} from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { cx, rx } from '../shared';

/**
 * The parts every labelled control shares. Build a new field from these so
 * labels, help and errors look and read the same everywhere.
 */

export interface FieldLabelProps extends AriaLabelProps {
  /** Mark the field as required or optional next to its label. */
  necessity?: 'required' | 'optional';
}

export function FieldLabel({ necessity, className, children, ...rest }: FieldLabelProps) {
  return (
    <AriaLabel {...rest} className={cx('able-Field-label', className)}>
      {children}
      {necessity === 'required' && <span className="able-Field-necessity" aria-hidden="true"> *</span>}
      {necessity === 'optional' && <span className="able-Field-necessity"> (optional)</span>}
    </AriaLabel>
  );
}

export function FieldDescription({ className, ...rest }: AriaTextProps) {
  return <AriaText slot="description" {...rest} className={cx('able-Field-description', className)} />;
}

/** The message for an invalid value, led by a glyph. Renders nothing while the value is valid or there is nothing to say. */
export function FieldError({ className, children, ...rest }: AriaFieldErrorProps) {
  return (
    <AriaFieldError {...rest} className={rx('able-Field-error', className)}>
      {(validation) => {
        const message = typeof children === 'function' ? children(validation) : children ?? validation.validationErrors.join(' ');
        if (message == null || message === '' || message === false) return null;
        return (
          <>
            <Icon name="danger" />
            <span className="able-Field-errorText">{message}</span>
          </>
        );
      }}
    </AriaFieldError>
  );
}

/**
 * Explains the asterisk. Put one at the top of any form that marks required
 * fields. Assistive technology already reads "required" with each field, so
 * the note is for sighted readers only.
 */
export function RequiredNote({ className, children = 'Required', ...rest }: ComponentPropsWithRef<'p'>) {
  return (
    <p aria-hidden="true" {...rest} className={cx('able-RequiredNote', className)}>
      <span className="able-Field-necessity">*</span> {children}
    </p>
  );
}

/** Props shared by every labelled control. */
export interface FieldProps {
  /** The visible label. Without one, pass `aria-label`. */
  label?: ReactNode;
  /** Help shown under the control. Read out with the label. */
  description?: ReactNode;
  /**
   * Replaces the description when the value is invalid. Pass a function to
   * word each kind of problem yourself; it receives `validationDetails`
   * (which constraint failed) and `validationErrors` (the default messages).
   */
  errorMessage?: ReactNode | ((validation: FieldErrorRenderProps) => ReactNode);
  /** Show "(optional)" beside the label instead of marking required fields. */
  necessityIndicator?: 'required' | 'optional';
}

/** Which marker a label carries, given how the form marks necessity and whether the field is required. */
export function necessityOf(
  indicator: FieldProps['necessityIndicator'],
  isRequired: boolean | undefined,
): FieldLabelProps['necessity'] {
  if (indicator === 'optional') return isRequired ? undefined : 'optional';
  return isRequired ? 'required' : undefined;
}

export interface FieldFrameProps extends FieldProps {
  isRequired?: boolean;
  /** The control itself. */
  children: ReactNode;
}

/**
 * Label above, control, then help or error below: the order every field
 * uses. Render it inside a React Aria field so the parts are wired to the
 * control for assistive technology.
 */
export function FieldFrame({ label, description, errorMessage, necessityIndicator, isRequired, children }: FieldFrameProps) {
  return (
    <>
      {label != null && <FieldLabel necessity={necessityOf(necessityIndicator, isRequired)}>{label}</FieldLabel>}
      {children}
      {description != null && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{errorMessage}</FieldError>
    </>
  );
}
