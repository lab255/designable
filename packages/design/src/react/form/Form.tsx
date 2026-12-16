'use client';

import { Children, isValidElement, useCallback, useEffect, useId, useMemo, useState, type ComponentPropsWithRef, type FormEvent, type FormEventHandler, type ReactNode, type Ref } from 'react';
import { Form as AriaForm, type FormProps as AriaFormProps } from 'react-aria-components';
import { ErrorSummary, useErrorSummary } from '../error-summary/ErrorSummary';
import { announce } from '../live-region/announce';
import { useMessages } from '../messages/Messages';
import { fill, isSuggestion, SuggestionContext, type FieldErrorSuggestion, type FormValidationErrors } from './suggestion';
import { cx } from '../shared';

export interface FormProps extends Omit<AriaFormProps, 'validationErrors'> {
  /**
   * Errors from a server, keyed by field `name`. Each is a message, or a
   * message with a correction to offer: `{ message, suggestion }`. A
   * correction shows as a button on the error ("Use sam@example.com");
   * pressing it fills the field, clears the error, says what changed and
   * leaves focus in the field.
   */
  validationErrors?: FormValidationErrors;
  /** The underlying `form` element. */
  ref?: Ref<HTMLFormElement>;
  /**
   * How labels and controls are arranged.
   * - `stacked`: each label above its control. Reads fastest; the default.
   * - `label-column`: labels in a column beside the controls, for dense
   *   settings on wide screens. Falls back to stacked when the form is narrow.
   */
  layout?: 'stacked' | 'label-column';
  /**
   * Show a summary above the fields when a submit is refused: how many
   * problems there are, each a link to its field. With two or more problems
   * it takes focus; with exactly one, focus goes to that field. On by
   * default; without it, focus always goes to the first invalid field.
   */
  errorSummary?: boolean;
  /** Called for each invalid field as a submit is refused, before its message shows. */
  onInvalidCapture?: FormEventHandler<HTMLFormElement>;
  /** Called as a submit starts, before it is checked. */
  onSubmitCapture?: FormEventHandler<HTMLFormElement>;
  /** Replaces the summary's heading. It receives the number of problems. Defaults to "Fix 2 problems to continue". */
  errorSummaryTitle?: (count: number) => ReactNode;
}

/**
 * A form. It lays its fields out on one rhythm and wires validation.
 *
 * Fields check themselves when they are left and when the form is
 * submitted, never while someone is still typing for the first time. A
 * refused submit shows two things: each invalid field carries its own
 * message, and a summary appears above the fields, says how many problems
 * there are and links to each of them. Focus goes to the summary, or
 * straight to the field when only one is wrong.
 *
 * Constraints (`isRequired`, `type`, `minValue`, `validate`) live on the
 * fields. Errors that come back from a server go in `validationErrors`,
 * keyed by field `name`; they are listed in the summary too, and each
 * clears when its field is edited.
 */
export function Form({
  layout = 'stacked',
  errorSummary = true,
  errorSummaryTitle,
  validationErrors,
  onInvalidCapture,
  onSubmitCapture,
  className,
  children,
  ...rest
}: FormProps) {
  const { errors, report, resolve, formProps } = useErrorSummary();
  const m = useMessages('field');

  // Errors whose correction has been taken. A new set of errors starts afresh.
  const [taken, setTaken] = useState<ReadonlySet<string>>(() => new Set());
  useEffect(() => setTaken(new Set()), [validationErrors]);
  const live = useMemo(() => {
    if (!validationErrors) return undefined;
    const out: Record<string, string | string[]> = {};
    for (const [field, error] of Object.entries(validationErrors)) {
      if (taken.has(field)) continue;
      out[field] = isSuggestion(error) ? error.message : error;
    }
    return out;
  }, [validationErrors, taken]);
  const suggestions = useMemo(() => {
    const get = (name: string): FieldErrorSuggestion | undefined => {
      const error = validationErrors?.[name];
      return !taken.has(name) && isSuggestion(error) ? error : undefined;
    };
    return {
      get,
      use(name: string, input: HTMLInputElement | HTMLTextAreaElement) {
        const offer = get(name);
        if (!offer) return;
        fill(input, offer.suggestion);
        setTaken((was) => new Set(was).add(name));
        // It leaves the summary too, without the summary taking focus.
        resolve(name);
        input.focus();
        announce(m.suggestionUsed(offer.suggestion));
      },
    };
  }, [validationErrors, taken, m, resolve]);
  // A summary placed by hand keeps its place and its wiring.
  const placed = Children.toArray(children).some((child) => isValidElement(child) && child.type === ErrorSummary);
  const own = errorSummary && !placed;

  // What a server refused has no invalid event of its own.
  useEffect(() => {
    if (!own || !validationErrors) return;
    const problems = Object.entries(validationErrors)
      .map(([field, error]) => {
        const message = isSuggestion(error) ? error.message : error;
        return { field, message: Array.isArray(message) ? message.join(' ') : message };
      })
      .filter((problem) => problem.message);
    if (problems.length > 0) report(problems);
  }, [own, validationErrors, report]);

  // React Aria passes these to the form element but leaves them out of its types.
  const capture = {
    onInvalidCapture: (event: FormEvent<HTMLFormElement>) => {
      if (own) formProps.onInvalidCapture(event);
      onInvalidCapture?.(event);
    },
    onSubmitCapture: (event: FormEvent<HTMLFormElement>) => {
      if (own) formProps.onSubmitCapture();
      onSubmitCapture?.(event);
    },
  };

  return (
    <AriaForm
      {...rest}
      {...capture}
      validationErrors={live}
      className={cx('able-Form', className)}
      data-layout={layout}
    >
      <SuggestionContext.Provider value={suggestions}>
        {own && <ErrorSummary errors={errors} title={errorSummaryTitle && errors.length > 0 ? errorSummaryTitle(errors.length) : undefined} />}
        {children}
      </SuggestionContext.Provider>
    </AriaForm>
  );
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
