'use client';

import { type Ref, useId, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Form as AriaForm, type FormProps as AriaFormProps } from 'react-aria-components';
import { cx } from '../shared';

export interface FormProps extends AriaFormProps {
  /** The underlying `form` element. */
  ref?: Ref<HTMLFormElement>;
  /**
   * How labels and controls are arranged.
   * - `stacked`: each label above its control. Reads fastest; the default.
   * - `label-column`: labels in a column beside the controls, for dense
   *   settings on wide screens. Falls back to stacked when the form is narrow.
   */
  layout?: 'stacked' | 'label-column';
}

/**
 * A form. It lays its fields out on one rhythm and wires validation: on
 * submit, each invalid field shows its message and focus moves to the first
 * of them, where the message is read out with the field's label.
 *
 * Constraints (`isRequired`, `type`, `minValue`, `validate`) live on the
 * fields. Errors that come back from a server go in `validationErrors`,
 * keyed by field `name`; each clears when its field is edited.
 */
export function Form({ layout = 'stacked', className, ...rest }: FormProps) {
  return <AriaForm {...rest} className={cx('able-Form', className)} data-layout={layout} />;
}

interface GroupProps extends Omit<ComponentPropsWithRef<'div'>, 'title'> {
  /** Help for the whole group, read out with its name. */
  description?: ReactNode;
}

function Group({
  variant,
  heading,
  description,
  className,
  children,
  ...rest
}: GroupProps & { variant: 'section' | 'group'; heading: ReactNode }) {
  const id = useId();
  return (
    <div
      role="group"
      aria-labelledby={heading != null ? `${id}-title` : undefined}
      aria-describedby={description != null ? `${id}-description` : undefined}
      {...rest}
      className={cx('able-Fieldset', className)}
      data-variant={variant}
    >
      {(heading != null || description != null) && (
        <div className="able-Fieldset-header">
          {heading != null && <div id={`${id}-title`} className="able-Fieldset-title">{heading}</div>}
          {description != null && <div id={`${id}-description`} className="able-Fieldset-description">{description}</div>}
        </div>
      )}
      {children}
    </div>
  );
}

export interface FormSectionProps extends GroupProps {
  /** The section's heading. */
  title?: ReactNode;
}

/**
 * A titled part of a longer form: Account, Shipping, Payment. Sections are
 * separated by a rule and announced as named groups, so a screen-reader
 * user always knows which part of the form a field belongs to.
 */
export function FormSection({ title, ...rest }: FormSectionProps) {
  return <Group {...rest} variant="section" heading={title} />;
}

export interface FieldsetProps extends GroupProps {
  /** Names the group, in the same style as a field label. */
  legend?: ReactNode;
}

/**
 * A few fields that answer one question together: the parts of an address,
 * a card's number, expiry and security code. They sit closer together than
 * unrelated fields and share one legend.
 */
export function Fieldset({ legend, ...rest }: FieldsetProps) {
  return <Group {...rest} variant="group" heading={legend} />;
}

export interface FormActionsProps extends ComponentPropsWithRef<'div'> {
  /**
   * Where the buttons gather.
   * - `start`: the default. Submit sits under the fields, where the eye already is.
   * - `end` and `between`: only for a wizard step, where Back and Continue point the way they go.
   * - `fill`: buttons share the full width, for a narrow column or a kiosk.
   */
  align?: 'start' | 'end' | 'between' | 'fill';
}

/**
 * The row of buttons that ends a form. Submit comes first, at the start
 * edge, with anything lesser after it. A step in a wizard is the one
 * exception: `align="end"` or `"between"`, Back first and Continue last.
 */
export function FormActions({ align = 'start', className, ...rest }: FormActionsProps) {
  return <div {...rest} className={cx('able-Form-actions', className)} data-align={align} />;
}
