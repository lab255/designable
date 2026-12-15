'use client';

import { useEffect, useId, useRef, useState } from 'react';
import {
  Input as AriaInput,
  TextField as AriaTextField,
  ToggleButton as AriaToggleButton,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import { FieldControl, FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { useLiveRegion } from '../live-region/useLiveRegion';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { cx, rx, type Size } from '../shared';

export interface PasswordRequirement {
  /** Completes "It needs…": "12 characters or more", "a number". */
  label: string;
  test: (password: string) => boolean;
}

export interface PasswordFieldProps extends Omit<AriaTextFieldProps, 'children' | 'type' | 'autoComplete'>, FieldProps {
  /**
   * `new-password` where one is being chosen, so password managers offer to
   * make one; `current-password` when signing in, so they fill it.
   */
  autoComplete?: 'current-password' | 'new-password';
  placeholder?: string;
  size?: Size;
  /** Rules to show under the field, ticked off as they are met. The field is invalid until all are. */
  requirements?: PasswordRequirement[];
  /** The name of the button that shows the password as plain text. */
  revealLabel?: string;
  /** Replaces the field's built-in words. */
  strings?: Strings<'passwordField'>;
}

/**
 * A password, with a button to check what was typed. Pasting and password
 * managers always work. The password hides itself again when the form is
 * submitted.
 *
 * Rules are stated before typing starts, not sprung afterwards. Each one
 * ticks as it is met, and once typing pauses a screen reader hears what is
 * still needed.
 */
export function PasswordField({
  label, description, errorMessage, necessityIndicator, descriptionDisplay, placeholder,
  size = 'regular', autoComplete = 'current-password', requirements, revealLabel, strings,
  className, onChange, validate, 'aria-describedby': describedBy, ...rest
}: PasswordFieldProps) {
  const m = useMessages('passwordField', strings);
  const [isRevealed, setRevealed] = useState(false);
  const [typed, setTyped] = useState(rest.defaultValue ?? '');
  const [live, announce] = useLiveRegion();
  const input = useRef<HTMLInputElement>(null);
  const rulesId = useId();
  const password = rest.value ?? typed;
  const missing = (value: string) => requirements?.filter((rule) => !rule.test(value)) ?? [];

  useEffect(() => {
    const form = input.current?.form;
    const hide = () => setRevealed(false);
    form?.addEventListener('submit', hide);
    return () => form?.removeEventListener('submit', hide);
  }, []);

  return (
    <AriaTextField
      {...rest}
      type={isRevealed ? 'text' : 'password'}
      autoComplete={autoComplete}
      autoCorrect="off"
      spellCheck="false"
      aria-describedby={cx(requirements && rulesId, describedBy) || undefined}
      validate={(value) => {
        const left = value ? missing(value) : [];
        return left.length > 0 ? `${m.needed(left.map((rule) => rule.label))}.` : validate?.(value);
      }}
      onChange={(value) => {
        setTyped(value);
        onChange?.(value);
        if (!requirements) return;
        const left = missing(value);
        announce(left.length === 0 ? m.complete : m.needed(left.map((rule) => rule.label)), { delay: 1000 });
      }}
      className={rx('able-Field able-PasswordField', className)}
      data-size={size}
    >
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} descriptionDisplay={descriptionDisplay} isRequired={rest.isRequired}>
        <FieldControl className="able-PasswordField-control">
          <AriaInput ref={input} className="able-Field-input able-PasswordField-input" placeholder={placeholder} autoCapitalize="none" />
          <AriaToggleButton
            className="able-Field-button able-PasswordField-reveal"
            aria-label={revealLabel ?? m.reveal}
            isSelected={isRevealed}
            onChange={setRevealed}
            isDisabled={rest.isDisabled}
          >
            <Icon name={isRevealed ? 'eye-off' : 'eye'} />
          </AriaToggleButton>
        </FieldControl>
      </FieldFrame>
      {requirements && (
        <ul id={rulesId} className="able-PasswordField-rules" role="list">
          {requirements.map((rule) => {
            const isMet = rule.test(password);
            return (
              <li key={rule.label} className="able-PasswordField-rule" data-met={isMet || undefined}>
                <span className="able-PasswordField-mark" aria-hidden="true">{isMet && <Icon name="check" size="small" />}</span>
                <span className="able-PasswordField-text">{rule.label}<span className="able-visually-hidden">{isMet ? m.met : m.notMet}</span></span>
              </li>
            );
          })}
        </ul>
      )}
      {requirements && live}
    </AriaTextField>
  );
}
