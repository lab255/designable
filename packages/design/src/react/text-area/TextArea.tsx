'use client';

import { FieldGhost } from '../field/FieldGhost';

import { useId, useState } from 'react';
import {
  TextArea as AriaTextArea,
  TextField as AriaTextField,
  useLocale,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import { FieldControl, FieldFrame, type FieldProps } from '../field/Field';
import { useLiveRegion } from '../live-region/useLiveRegion';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { cx, rx, type Size } from '../shared';

export interface TextAreaProps extends Omit<AriaTextFieldProps, 'children' | 'type' | 'maxLength'>, FieldProps {
  /** Paint this text over the current value without changing it. */
  ghostValue?: string;
  placeholder?: string;
  size?: Size;
  /** Lines shown while empty. */
  minRows?: number;
  /** Lines it grows to before it scrolls. Without one it keeps growing with the text. */
  maxRows?: number;
  /**
   * The most characters allowed. It is a soft limit: typing and pasting past
   * it work, the count says by how much, and the field is invalid until the
   * text is cut back. Nothing the user wrote is thrown away.
   */
  characterLimit?: number;
  /** Replaces the field's built-in words. */
  strings?: Strings<'textArea'>;
}

/** Characters as people count them: an emoji or an accented letter is one. */
function countCharacters(text: string): number {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    let count = 0;
    for (const _ of new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)) count += 1;
    return count;
  }
  return Array.from(text).length;
}

/**
 * Text of more than one line. It starts small and grows with what is
 * written, so the whole text stays in view and there is no scroll bar
 * inside a scroll bar.
 *
 * With a `characterLimit`, a count sits beside the help text. A screen
 * reader hears how many are left when typing pauses near the limit, not on
 * every key.
 */
export function TextArea({
  ghostValue,
  label, description, errorMessage, necessityIndicator, descriptionDisplay, placeholder,
  size = 'regular', minRows = 3, maxRows, characterLimit, strings,
  className, onChange, validate, 'aria-describedby': describedBy, ...rest
}: TextAreaProps) {
  const m = useMessages('textArea', strings);
  const { locale } = useLocale();
  const [written, setWritten] = useState(rest.defaultValue ?? '');
  const [live, announce] = useLiveRegion();
  const limitId = useId();
  const text = rest.value ?? written;
  const limited = characterLimit !== undefined;
  const left = limited ? characterLimit - countCharacters(text) : 0;

  return (
    <AriaTextField
      {...rest}
      aria-describedby={cx(limited && limitId, describedBy) || undefined}
      validate={(value) => {
        const over = limited ? countCharacters(value) - characterLimit : 0;
        return over > 0 ? m.shorten(over, locale) : validate?.(value);
      }}
      onChange={(value) => {
        setWritten(value);
        onChange?.(value);
        if (!limited) return;
        const remaining = characterLimit - countCharacters(value);
        if (remaining < 0) announce(m.tooMany(-remaining, locale), { delay: 1000 });
        else if (remaining <= Math.max(10, characterLimit * 0.1)) announce(m.left(remaining, locale), { delay: 1000 });
        else announce('');
      }}
      className={rx('able-Field able-TextArea', className)}
      data-size={size}
    >
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} descriptionDisplay={descriptionDisplay} isRequired={rest.isRequired}>
        <FieldControl data-multiline="">
          {/* A hidden copy of the text sets the height, so the browser does the measuring and nothing jumps. */}
          <div
            className="able-TextArea-sizer"
            data-text={text}
            style={{ '--able-_min': minRows, '--able-_max': maxRows } as React.CSSProperties}
            data-capped={maxRows ? '' : undefined}
          >
            <AriaTextArea className="able-Field-input able-TextArea-input" placeholder={placeholder} rows={minRows} />
          </div>
          {ghostValue != null && <FieldGhost value={ghostValue} />}
        </FieldControl>
      </FieldFrame>
      {limited && (
        <>
          <span className="able-TextArea-count" aria-hidden="true" data-over={left < 0 || undefined}>
            {left < 0 ? m.over(-left, locale) : m.used(characterLimit - left, characterLimit, locale)}
          </span>
          <span id={limitId} hidden>{m.limit(characterLimit, locale)}</span>
          {live}
        </>
      )}
    </AriaTextField>
  );
}

TextArea.ghostValue = 'text' as const;
