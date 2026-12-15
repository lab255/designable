'use client';

import { useId, useState } from 'react';
import {
  Group as AriaGroup,
  TextArea as AriaTextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import { FieldFrame, type FieldProps } from '../field/Field';
import { useLiveRegion } from '../live-region/useLiveRegion';
import { cx, rx, type Size } from '../shared';

export interface TextAreaProps extends Omit<AriaTextFieldProps, 'children' | 'type' | 'maxLength'>, FieldProps {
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

const characters = (count: number) => `${count} ${count === 1 ? 'character' : 'characters'}`;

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
  label, description, errorMessage, necessityIndicator, placeholder,
  size = 'regular', minRows = 3, maxRows, characterLimit,
  className, onChange, validate, 'aria-describedby': describedBy, ...rest
}: TextAreaProps) {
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
        return over > 0 ? `Shorten this by ${characters(over)}.` : validate?.(value);
      }}
      onChange={(value) => {
        setWritten(value);
        onChange?.(value);
        if (!limited) return;
        const remaining = characterLimit - countCharacters(value);
        if (remaining < 0) announce(`${characters(-remaining)} too many`, { delay: 1000 });
        else if (remaining <= Math.max(10, characterLimit * 0.1)) announce(`${characters(remaining)} left`, { delay: 1000 });
        else announce('');
      }}
      className={rx('able-Field able-TextArea', className)}
      data-size={size}
    >
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <AriaGroup className="able-Field-control" data-multiline="">
          {/* A hidden copy of the text sets the height, so the browser does the measuring and nothing jumps. */}
          <div
            className="able-TextArea-sizer"
            data-text={text}
            style={{ '--able-_min': minRows, '--able-_max': maxRows } as React.CSSProperties}
            data-capped={maxRows ? '' : undefined}
          >
            <AriaTextArea className="able-Field-input able-TextArea-input" placeholder={placeholder} rows={minRows} />
          </div>
        </AriaGroup>
      </FieldFrame>
      {limited && (
        <>
          <span className="able-TextArea-count" aria-hidden="true" data-over={left < 0 || undefined}>
            {left < 0 ? `${-left} over` : `${characterLimit - left} / ${characterLimit}`}
          </span>
          <span id={limitId} hidden>{`Up to ${characters(characterLimit)}.`}</span>
          {live}
        </>
      )}
    </AriaTextField>
  );
}
