'use client';

import { useContext, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { DatePickerStateContext, LabelContext, TextContext, useLocale, useSlottedContext, type DateValue } from 'react-aria-components';
import { DateFormatter, getLocalTimeZone, now, toCalendarDate, toCalendarDateTime, toZoned, today, type CalendarDate, type Time } from '@internationalized/date';
import { useMessages } from '../messages/Messages';
import { useLiveRegion } from '../live-region/useLiveRegion';
import { parseDateText } from './parseDate';

export interface DateTextInputProps {
  name?: string;
  placeholder?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  isReadOnly?: boolean;
  isInvalid?: boolean;
  autoFocus?: boolean;
  'aria-label'?: string;
  /** More text that describes the field, by id. */
  describedBy?: string;
  minValue?: DateValue | null;
  maxValue?: DateValue | null;
  /** The zone a typed time is in. Set only when the value carries one. */
  timeZone?: string;
  /** What is wrong with the text, or `null` once it reads as a date. */
  onProblem: (problem: string | null) => void;
  /** Offered pasted text first; returns whether it used it, in which case the text is not pasted. */
  onPaste?: (text: string) => boolean;
}

/** A date typed as text, read back as you type. Belongs inside a DatePicker. */
export function DateTextInput({ name, placeholder, isRequired, isDisabled, isReadOnly, isInvalid, autoFocus, minValue, maxValue, timeZone, describedBy, onProblem, onPaste, ...aria }: DateTextInputProps) {
  const state = useContext(DatePickerStateContext)!;
  const { locale } = useLocale();
  const m = useMessages('datePicker');
  const words = useMessages('typedDate');
  const label = useSlottedContext(LabelContext) as { id?: string } | null | undefined;
  const texts = useContext(TextContext) as { slots?: Record<string, { id?: string }> } | null;
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [live, announce] = useLiveRegion();
  const { hasTime, value } = state;

  const show = (date: DateValue, style: 'field' | 'hint' | 'spoken') => new DateFormatter(locale, {
    ...(style === 'field' ? { day: 'numeric', month: 'short', year: 'numeric' }
      : style === 'hint' ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }
        : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
    ...(hasTime && 'hour' in date ? { hour: 'numeric', minute: '2-digit' } : {}),
    timeZone: 'UTC',
  } as Intl.DateTimeFormatOptions).format(('hour' in date ? toCalendarDateTime(date) : toCalendarDate(date)).toDate('UTC'));

  const read = (text: string) => {
    const parsed = parseDateText(text, { locale, minValue, maxValue, withTime: hasTime, timeZone, words });
    return { parsed, next: parsed.kind === 'date' ? compose(parsed.date, parsed.time) : null };
  };

  /** Keeps the time of day there already is, unless one was typed. */
  const compose = (date: CalendarDate, time?: Time): DateValue => {
    if (!hasTime) return date;
    const last = value && 'hour' in value ? toCalendarDateTime(value) : null;
    const local = time ? toCalendarDateTime(date, time) : last ? last.set({ year: date.year, month: date.month, day: date.day }) : toCalendarDateTime(date).set({ hour: 9 });
    return timeZone ? toZoned(local, timeZone) : local;
  };

  const example = () => {
    const zone = timeZone ?? getLocalTimeZone();
    return show(hasTime ? now(zone).set({ minute: 0, second: 0, millisecond: 0 }) : today(zone), 'field');
  };

  const change = (text: string) => {
    setDraft(text);
    onProblem(null);
    const { next } = read(text);
    if (next) announce(show(next, 'spoken'), { delay: 700 });
  };

  /** Use what is typed. Returns whether there was anything to use. */
  const commit = (): boolean => {
    if (draft === null) return false;
    const text = draft.trim();
    if (text === '') {
      setDraft(null);
      if (value) state.setValue(null);
      state.commitValidation();
      return true;
    }
    const { parsed, next } = read(text);
    if (next) {
      setDraft(null);
      state.setValue(next);
      state.commitValidation();
    } else if (parsed.kind === 'no-such-day') {
      const month = new DateFormatter(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parsed.date.toDate('UTC'));
      onProblem(m.noSuchDay(month, parsed.days, locale));
    } else {
      onProblem(m.unreadable(text, example()));
    }
    return true;
  };

  // A day picked in the calendar replaces whatever was half typed.
  const last = useRef(value);
  useEffect(() => {
    if (last.current === value) return;
    last.current = value;
    setDraft(null);
    onProblem(null);
  }, [value, onProblem]);

  // Take part in native form validation, like every other field.
  const isMissing = !!isRequired && !value;
  const broken = isDisabled ? '' : isMissing ? m.missing : isInvalid ? m.invalid : state.realtimeValidation.validationErrors.join(' ') || (state.realtimeValidation.isInvalid ? m.invalid : '');
  useEffect(() => { input.current?.setCustomValidity(broken); }, [broken]);
  const refuse = useRef(onProblem);
  const missing = useRef(isMissing);
  useEffect(() => { refuse.current = onProblem; missing.current = isMissing; });
  useEffect(() => {
    const element = input.current;
    if (!element) return;
    const onInvalid = (event: Event) => {
      if (missing.current) refuse.current(broken);
      else state.commitValidation();
      const first = Array.from(element.form?.elements ?? []).find((one) => !(one as HTMLInputElement).validity?.valid);
      if (!event.defaultPrevented && first === element) element.focus();
      event.preventDefault();
    };
    element.addEventListener('invalid', onInvalid);
    return () => element.removeEventListener('invalid', onInvalid);
  });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // The group is made for a segmented field: arrows move between parts and Enter presses them.
    // Here they belong to the text and to the form. Alt + Down still opens the calendar.
    if (['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(event.key)) event.stopPropagation();
    // Enter first settles the text; a second one sends the form.
    if (event.key === 'Enter' && commit()) event.preventDefault();
    if (event.key === 'Escape' && draft !== null) {
      event.stopPropagation();
      setDraft(null);
      onProblem(null);
    }
  };

  const reading = draft?.trim() ? read(draft).next : null;
  const meaning = reading && show(reading, 'hint');
  return (
    <div className="able-DateTextInput">
      <input
        ref={input}
        type="text"
        className="able-Field-input able-DateTextInput-input"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="done"
        placeholder={placeholder}
        disabled={isDisabled}
        readOnly={isReadOnly}
        autoFocus={autoFocus}
        aria-required={isRequired || undefined}
        aria-invalid={isInvalid || state.isInvalid || undefined}
        aria-label={aria['aria-label']}
        aria-labelledby={aria['aria-label'] ? undefined : label?.id}
        aria-describedby={[texts?.slots?.description?.id, texts?.slots?.errorMessage?.id, describedBy].filter(Boolean).join(' ') || undefined}
        value={draft ?? (value ? show(value, 'field') : '')}
        onChange={(event) => change(event.target.value)}
        onBlur={commit}
        onPaste={(event) => {
          // Only when the whole field is being replaced: pasting into the middle of what is typed stays text.
          const element = event.currentTarget;
          const whole = element.value === '' || (element.selectionStart === 0 && element.selectionEnd === element.value.length);
          if (whole && onPaste?.(event.clipboardData.getData('text'))) {
            event.preventDefault();
            setDraft(null);
            onProblem(null);
          }
        }}
        onKeyDown={onKeyDown}
        // The group would otherwise move the caret's focus for a press.
        onPointerDown={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
      />
      {/* How it was read, before it is used. Laid over the end of the field, so nothing moves. */}
      {meaning && meaning !== draft?.trim() && <span className="able-DateTextInput-meaning" aria-hidden="true">{meaning}</span>}
      {name && <input type="hidden" name={name} disabled={isDisabled} value={value ? (hasTime ? value.toString() : toCalendarDate(value).toString()) : ''} />}
      {live}
    </div>
  );
}
