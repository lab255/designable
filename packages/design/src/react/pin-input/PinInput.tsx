'use client';

import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react';
import {
  Group as AriaGroup,
  Input as AriaInput,
  TextField as AriaTextField,
  useLocale,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import { FieldFrame, type FieldProps } from '../field/Field';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { rx, type Size } from '../shared';

export interface PinInputProps extends Omit<AriaTextFieldProps, 'children' | 'type' | 'maxLength' | 'minLength' | 'pattern' | 'inputMode'>, FieldProps {
  /** How many characters, in the groups they are written in: `6`, or `[3, 3]`. */
  length?: number | number[];
  /** What a cell takes. Anything else, such as spaces in a pasted code, is ignored. */
  characters?: 'digits' | 'alphanumeric';
  size?: Size;
  /** Show dots instead of the characters: for a PIN, not for a code sent in a message. */
  isMasked?: boolean;
  /**
   * Called once when the last cell is filled. Use it to check the code, not
   * to leave the page: keep a button for that.
   */
  onComplete?: (code: string) => void;
  /** Replaces the field's built-in words. */
  strings?: Strings<'pinInput'>;
}

/**
 * A short code from a message or an authenticator app. It looks like a cell
 * per character but is one text field, so pasting or autofilling a code
 * fills every cell, a phone offers the code from the message, and a screen
 * reader hears one field instead of six.
 *
 * Arrow keys move between cells and typing over a cell replaces it.
 */
export function PinInput({
  label, description, errorMessage, necessityIndicator,
  length = 6, characters = 'digits', size = 'regular', isMasked, onComplete, strings,
  className, value, defaultValue, onChange, validate, autoComplete = 'one-time-code', ...rest
}: PinInputProps) {
  const m = useMessages('pinInput', strings);
  const { locale } = useLocale();
  const groups = Array.isArray(length) ? length : [length];
  const total = groups.reduce((sum, count) => sum + count, 0);
  const [typed, setTyped] = useState(defaultValue ?? '');
  const [active, setActive] = useState<number | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const code = value ?? typed;

  const clean = (text: string) =>
    text.normalize('NFKC').replace(characters === 'digits' ? /\D/g : /[^a-z0-9]/gi, '').toUpperCase().slice(0, total);

  /** Put the caret on a cell. A filled cell is selected, so typing replaces it. */
  const moveTo = (index: number, { insert = false } = {}) => {
    const field = input.current;
    if (!field) return;
    const at = Math.max(0, Math.min(index, field.value.length, total - 1));
    field.setSelectionRange(at, insert ? at : Math.min(at + 1, field.value.length));
    setActive(at);
  };

  // Once the cleaned value is in the field, put the caret after what was typed.
  // After a deletion it stays between cells, so the next digit fills the gap.
  const [caret, setCaret] = useState<{ at: number; insert: boolean } | null>(null);
  useLayoutEffect(() => {
    if (caret) moveTo(caret.at, caret);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caret]);
  const onInput = (event: FormEvent<HTMLInputElement>) => {
    const { value: text, selectionStart } = event.currentTarget;
    const { inputType } = event.nativeEvent as InputEvent;
    setCaret({ at: clean(text.slice(0, selectionStart ?? text.length)).length, insert: inputType?.startsWith('delete') ?? false });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const at = event.currentTarget.selectionStart ?? 0;
    const target = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowDown: at + 1, Home: 0, End: total }[event.key];
    if (target !== undefined) {
      event.preventDefault();
      moveTo(target);
    }
  };

  const onPointerUp = (event: PointerEvent<HTMLInputElement>) => {
    const cells = event.currentTarget.parentElement?.querySelectorAll('.able-PinInput-cell') ?? [];
    const index = Array.from(cells).findIndex((cell) => event.clientX <= cell.getBoundingClientRect().right);
    moveTo(index < 0 ? total : index);
  };

  return (
    <AriaTextField
      {...rest}
      value={code}
      autoComplete={autoComplete}
      type={isMasked ? 'password' : 'text'}
      inputMode={characters === 'digits' ? 'numeric' : 'text'}
      autoCorrect="off"
      spellCheck="false"
      validate={(text) => (text && text.length < total
        ? m.incomplete(total, characters, locale)
        : validate?.(text))}
      onChange={(text) => {
        const next = clean(text);
        setTyped(next);
        onChange?.(next);
        if (next.length === total && next !== code) onComplete?.(next);
      }}
      className={rx('able-Field able-PinInput', className)}
      data-size={size}
    >
      {({ isInvalid, isDisabled }) => (
        <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
          {/* Codes read left to right in every language. */}
          <AriaGroup className="able-PinInput-control" dir="ltr">
            {groups.map((count, group) => {
              const offset = groups.slice(0, group).reduce((sum, size) => sum + size, 0);
              return (
              <div key={group} className="able-PinInput-group" aria-hidden="true" style={{ flexGrow: count }}>
                {Array.from({ length: count }, (_, place) => {
                  const index = offset + place;
                  const character = code[index];
                  return (
                    <span
                      key={index}
                      className="able-PinInput-cell"
                      data-active={active === index || undefined}
                      data-filled={character ? '' : undefined}
                      data-invalid={isInvalid || undefined}
                      data-disabled={isDisabled || undefined}
                    >
                      {character ? (isMasked ? <span className="able-PinInput-dot" /> : character) : active === index && <span className="able-PinInput-caret" />}
                    </span>
                  );
                })}
              </div>
              );
            })}
            <AriaInput
              ref={input}
              className="able-PinInput-input"
              autoCapitalize={characters === 'digits' ? undefined : 'characters'}
              onKeyDown={onKeyDown}
              onPointerUp={onPointerUp}
              onFocus={() => moveTo(code.length)}
              onBlur={() => setActive(null)}
              onInput={onInput}
            />
          </AriaGroup>
        </FieldFrame>
      )}
    </AriaTextField>
  );
}
