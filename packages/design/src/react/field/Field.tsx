'use client';

import { useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type MouseEvent, type ReactNode } from 'react';
import {
  Button as AriaButton,
  ButtonContext,
  Provider,
  FieldError as AriaFieldError,
  Group as AriaGroup,
  Label as AriaLabel,
  Text as AriaText,
  type FieldErrorProps as AriaFieldErrorProps,
  type FieldErrorRenderProps,
  type GroupProps as AriaGroupProps,
  type LabelProps as AriaLabelProps,
  type TextProps as AriaTextProps,
} from 'react-aria-components';
import { HelpTip } from '../help-tip/HelpTip';
import { Icon } from '../icon/Icon';
import { useSuggestions } from '../form/suggestion';
import { useMessages } from '../messages/Messages';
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
  const m = useMessages('field');
  return (
    <AriaLabel {...rest} className={cx('able-Field-label', className)}>
      {children}
      {necessity === 'required' && <span className="able-Field-necessity" aria-hidden="true"> *</span>}
      {necessity === 'optional' && <span className="able-Field-necessity"> {m.optional}</span>}
    </AriaLabel>
  );
}

export function FieldDescription({ className, ...rest }: AriaTextProps) {
  return <AriaText slot="description" {...rest} className={cx('able-Field-description', className)} />;
}

/**
 * The message for an invalid value, led by a glyph. Renders nothing while the
 * value is valid or there is nothing to say. When a `Form` was given a
 * correction for this field (`validationErrors` with `{ message, suggestion }`),
 * the error ends with a button that fills it in.
 */
export function FieldError({ className, children, ...rest }: AriaFieldErrorProps) {
  return (
    <AriaFieldError {...rest} className={rx('able-Field-error', className)}>
      {(validation) => {
        const message = typeof children === 'function' ? children(validation) : children ?? validation.validationErrors.join(' ');
        if (message == null || message === '' || message === false) return null;
        return (
          <>
            <Icon name="danger" />
            <span className="able-Field-errorText">
              {message}
              <Suggestion />
            </span>
          </>
        );
      }}
    </AriaFieldError>
  );
}

/** The field's own input with a `name`: what a correction fills in. */
function fieldInput(from: Element | null): HTMLInputElement | HTMLTextAreaElement | null {
  return from?.closest('.able-Field')?.querySelector<HTMLInputElement | HTMLTextAreaElement>('input[name]:not([type="hidden"]), textarea[name]') ?? null;
}

/** A correction offered with a server's error, as a real button. It finds its field from where it sits. */
function Suggestion() {
  const suggestions = useSuggestions();
  const m = useMessages('field');
  const [name, setName] = useState<string | null>(null);
  const spot = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => setName(fieldInput(spot.current)?.name || null), []);
  const offer = name && suggestions ? suggestions.get(name) : undefined;
  return (
    <span ref={spot} className="able-Field-suggestion">
      {offer && (
        // Some fields wire their buttons by context (a number field's steppers). This one is its own.
        <Provider values={[[ButtonContext, null]]}>
          {' '}
          <AriaButton
            className="able-Field-suggestionButton"
            onPress={() => {
              const input = fieldInput(spot.current);
              if (input && name) suggestions?.use(name, input);
            }}
          >
            {offer.label ?? m.useSuggestion(offer.suggestion)}
          </AriaButton>
        </Provider>
      )}
    </span>
  );
}

/**
 * Explains the asterisk. Put one at the top of any form that marks required
 * fields. Assistive technology already reads "required" with each field, so
 * the note is for sighted readers only.
 */
export function RequiredNote({ className, children, ...rest }: ComponentPropsWithRef<'p'>) {
  const m = useMessages('field');
  return (
    <p aria-hidden="true" {...rest} className={cx('able-RequiredNote', className)}>
      <span className="able-Field-necessity">*</span> {children ?? m.required}
    </p>
  );
}

/**
 * A press on the box that lands on no control of its own (an icon, a unit, the
 * space around tags) goes to the text, with the caret at the nearer end.
 * In a date it goes to the nearest part. Mouse events, so a tap works too: the
 * browser sends them after the touch.
 */
function pressToType(event: MouseEvent<HTMLElement>) {
  const box = event.currentTarget;
  const target = event.target as Element;
  if (event.button !== 0 || event.defaultPrevented || !box.contains(target)) return;
  const control = target.closest('input, textarea, select, button, a, label, [tabindex], [role="button"], [contenteditable]');
  if (control && control !== box && box.contains(control)) return;
  const input = box.querySelector<HTMLInputElement | HTMLTextAreaElement>('.able-Field-input');
  if (!input) {
    const distance = (part: HTMLElement) => {
      const { left, right } = part.getBoundingClientRect();
      return Math.max(left - event.clientX, event.clientX - right, 0);
    };
    const [nearest] = [...box.querySelectorAll<HTMLElement>('[role="spinbutton"][tabindex]')].sort((a, b) => distance(a) - distance(b));
    if (!nearest) return;
    event.preventDefault();
    nearest.focus();
    return;
  }
  if (input.disabled) return;
  // Keep the browser from moving focus to the page instead.
  event.preventDefault();
  input.focus();
  // Some types, such as email, have no selection to set: the browser puts the caret where it was.
  if (input.selectionStart === null) return;
  const { left, width } = input.getBoundingClientRect();
  const isPastMiddle = event.clientX > left + width / 2;
  const isEnd = getComputedStyle(input).direction === 'rtl' ? !isPastMiddle : isPastMiddle;
  const caret = isEnd ? input.value.length : 0;
  input.setSelectionRange(caret, caret);
}

/**
 * The box around a text input and its adornments. All of it is the field: the
 * input fills it to the edges, and a press anywhere else in it starts typing.
 * Give the input the class `able-Field-input`, or put a date's parts in it.
 */
export function FieldControl({ className, onMouseDown, ...rest }: AriaGroupProps) {
  return (
    <AriaGroup
      {...rest}
      className={rx('able-Field-control', className)}
      onMouseDown={(event) => {
        onMouseDown?.(event);
        pressToType(event);
      }}
    />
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
  /**
   * Where the description goes. `inline` (the default) shows it under the
   * control. `tip` moves it into a HelpTip after the label, for dense layouts;
   * it is still announced with the control without opening anything. An
   * error message always shows inline.
   */
  descriptionDisplay?: 'inline' | 'tip';
}

/** Which marker a label carries, given how the form marks necessity and whether the field is required. */
export function necessityOf(
  indicator: FieldProps['necessityIndicator'],
  isRequired: boolean | undefined,
): FieldLabelProps['necessity'] {
  if (indicator === 'optional') return isRequired ? undefined : 'optional';
  return isRequired ? 'required' : undefined;
}

/** The name a tip's button gets from the label it follows: "About Email", or "Help" when the label is not plain text. */
export function tipLabel(label: ReactNode): string | undefined {
  return typeof label === 'string' || typeof label === 'number' ? String(label) : undefined;
}

export interface FieldLabelRowProps extends FieldLabelProps {
  /** With `descriptionDisplay="tip"`, the help shown in a HelpTip after the label. */
  tip?: ReactNode;
}

/**
 * A field's label, followed by a HelpTip when the help lives in one. The tip
 * sits beside the label element, never inside it, so pressing it does not
 * focus or toggle the control and its name stays out of the control's name.
 * The row is as tall as the label alone.
 */
export function FieldLabelRow({ tip, children, ...rest }: FieldLabelRowProps) {
  if (tip == null) return <FieldLabel {...rest}>{children}</FieldLabel>;
  return (
    <div className="able-Field-label able-Field-labelRow">
      <FieldLabel {...rest}>{children}</FieldLabel>
      <HelpTip label={tipLabel(children)}>{tip}</HelpTip>
    </div>
  );
}

/** The help under a control, or the same help hidden on screen (but still announced) when it lives in a tip. */
export function FieldHelp({ display = 'inline', className, ...rest }: AriaTextProps & { display?: FieldProps['descriptionDisplay'] }) {
  return <FieldDescription {...rest} className={cx(className, display === 'tip' && 'able-visually-hidden')} />;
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
export function FieldFrame({ label, description, errorMessage, necessityIndicator, descriptionDisplay = 'inline', isRequired, children }: FieldFrameProps) {
  // Without a visible label there is nothing for a tip to follow, so the help stays under the control.
  const display = label != null ? descriptionDisplay : 'inline';
  return (
    <>
      {label != null && (
        <FieldLabelRow necessity={necessityOf(necessityIndicator, isRequired)} tip={display === 'tip' ? description : undefined}>
          {label}
        </FieldLabelRow>
      )}
      {children}
      {description != null && <FieldHelp display={display}>{description}</FieldHelp>}
      <FieldError>{errorMessage}</FieldError>
    </>
  );
}

/**
 * The pressable row of a checkbox, radio or switch, followed by its HelpTip
 * when the help lives in one. The tip is a sibling of the pressable label,
 * never inside it, so pressing it does not toggle the control. With the
 * control at the start, the two share a row; with it at the end, the field's
 * own grid places the tip after the label.
 */
export function ChoiceHead({
  position,
  tip,
  label,
  part,
  children,
}: {
  position: 'start' | 'end';
  tip?: ReactNode;
  label?: ReactNode;
  part: string;
  children: ReactNode;
}) {
  if (tip == null) return <>{children}</>;
  const helpTip = <HelpTip label={tipLabel(label)} className={`${part}-tip`}>{tip}</HelpTip>;
  if (position === 'end') return <>{children}{helpTip}</>;
  return <div className={`${part}-head`}>{children}{helpTip}</div>;
}
