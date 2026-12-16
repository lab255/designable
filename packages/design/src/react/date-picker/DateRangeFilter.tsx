'use client';

import { useContext, useId, useState, type ReactNode } from 'react';
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  DialogTrigger,
  FieldErrorContext,
  LabelContext,
  OverlayTriggerStateContext,
  Provider,
  TextContext,
  useLocale,
  type DateValue,
} from 'react-aria-components';
import { getLocalTimeZone, toCalendarDate, today, type CalendarDate } from '@internationalized/date';
import { Button } from '../button/Button';
import { RangeCalendar } from '../calendar/Calendar';
import { DateField } from '../date-field/DateField';
import { FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { ListBoxItem } from '../listbox/ListBox';
import { NumberField } from '../number-field/NumberField';
import type { MessageCatalogue, Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { Popover } from '../popover/Popover';
import { Select } from '../select/Select';
import { cx, type Size } from '../shared';
import { PresetList } from './PresetList';
import { describeRange, formatRange, isRelativeRange, resolveRange, stringifyRange, type DateSelection, type RangeUnit, type RelativeRange } from './range';
import { zoneName } from './timeZone';

export interface DateRangeFilterProps extends Omit<FieldProps, 'errorMessage' | 'necessityIndicator'> {
  'aria-label'?: string;
  /** `null` is no filter at all. A relative range stays relative: save it and it means the same thing tomorrow. */
  value?: DateSelection | null;
  defaultValue?: DateSelection | null;
  onChange?: (value: DateSelection | null) => void;
  /** Ranges offered first, in order. A label is written for each one that has none. */
  presets?: { label?: string; value: RelativeRange }[];
  /** What no filter is called. It is the first choice in the list. */
  emptyLabel?: string;
  /** Whether the "last 14 days" builder looks back or ahead. */
  direction?: 'last' | 'next';
  /** Whose midnight days start at. Stated beside the dates when it is set. */
  timeZone?: string;
  minValue?: DateValue;
  maxValue?: DateValue;
  size?: Size;
  visibleMonths?: 1 | 2;
  isDisabled?: boolean;
  isInvalid?: boolean;
  errorMessage?: ReactNode;
  /** Submits the selection in a form, as `stringifyRange` writes it: `last-7-day` or `2026-03-01..2026-03-18`. */
  name?: string;
  /** Words of your own for this filter. For a whole page, use a MessagesProvider. */
  strings?: Strings<'dateRangeFilter'>;
  className?: string;
}

const PRESETS: { label?: string; value: RelativeRange }[] = [
  { value: { type: 'period', period: 'this', unit: 'day' } },
  { value: { type: 'rolling', direction: 'last', count: 7, unit: 'day' } },
  { value: { type: 'rolling', direction: 'last', count: 30, unit: 'day' } },
  { value: { type: 'period', period: 'this', unit: 'month' } },
  { value: { type: 'period', period: 'last', unit: 'month' } },
  { value: { type: 'period', period: 'last', unit: 'quarter' } },
];

const UNITS: RangeUnit[] = ['day', 'week', 'month', 'quarter', 'year'];
const VALID = {
  badInput: false, customError: false, patternMismatch: false, rangeOverflow: false, rangeUnderflow: false,
  stepMismatch: false, tooLong: false, tooShort: false, typeMismatch: false, valueMissing: false, valid: true,
} satisfies Record<keyof ValidityState, boolean>;

/**
 * Narrows a page or a report to a run of days. Unlike a DateRangePicker,
 * which returns two dates, it remembers what was asked for: "Last 7 days"
 * is still the last 7 days when the saved view is opened next month, and
 * two fixed dates stay fixed. `resolveRange` turns either into days. The
 * line under the field says which days that is today.
 *
 * A ready-made range applies at once. Anything built by hand (a count of
 * days, typed dates, days on the calendar) is stated in words first and
 * waits for Apply.
 */
export function DateRangeFilter({
  label, description, errorMessage, 'aria-label': ariaLabel, value, defaultValue = null, onChange,
  strings, emptyLabel: emptyText, size = 'regular', isDisabled, isInvalid = false, name, className, timeZone, ...panel
}: DateRangeFilterProps) {
  const id = useId();
  const m = useMessages('dateRangeFilter', strings);
  const names = useMessages('dateRange');
  const emptyLabel = emptyText ?? m.anyTime;
  const { locale } = useLocale();
  const [own, setOwn] = useState(defaultValue);
  const selection = value === undefined ? own : value;
  const change = (next: DateSelection | null) => {
    if (value === undefined) setOwn(next);
    onChange?.(next);
  };
  // Under the field, where there is room for it at any width: the days a name means, or how many days two dates make.
  const range = selection && resolveRange(selection, { locale, timeZone });
  const days = range && (isRelativeRange(selection!) ? formatRange(range, locale) : m.length(range.end.compare(range.start) + 1, locale));
  const help = [days && `${id}-days`, description != null && !isInvalid && `${id}-description`, isInvalid && errorMessage != null && `${id}-error`].filter(Boolean).join(' ');

  return (
    <Provider
      values={[
        [LabelContext, { id: `${id}-label`, elementType: 'span' }],
        [TextContext, { slots: { description: { id: `${id}-description` }, errorMessage: { id: `${id}-error` } } }],
        [FieldErrorContext, { isInvalid, validationErrors: [], validationDetails: { ...VALID, customError: isInvalid, valid: !isInvalid } }],
      ]}
    >
      <div className={cx('able-Field able-DateRangeFilter', className)} data-size={size} data-invalid={isInvalid || undefined} data-disabled={isDisabled || undefined}>
        <FieldFrame label={label} description={description} errorMessage={errorMessage}>
          <DialogTrigger>
            <AriaButton
              className="able-Field-control able-Select-trigger able-DateRangeFilter-trigger"
              isDisabled={isDisabled}
              aria-labelledby={label != null ? `${id}-label ${id}-value` : `${id}-name ${id}-value`}
              aria-describedby={help || undefined}
              data-applied={selection ? '' : undefined}
            >
              <span className="able-Field-adornment"><Icon name="calendar" /></span>
              <span id={`${id}-value`} className="able-DateRangeFilter-value">{selection ? describeRange(selection, locale, names) : emptyLabel}</span>
              <span className="able-Field-indicator" aria-hidden="true"><Icon name="chevron-down" /></span>
            </AriaButton>
            <Popover offset={6} placement="bottom start" className="able-DatePicker-popover">
              <AriaDialog className="able-DatePicker-dialog" aria-labelledby={label != null ? `${id}-label` : `${id}-name`}>
                <Panel {...panel} m={m} size={size} timeZone={timeZone} emptyLabel={emptyLabel} selection={selection} onApply={change} />
              </AriaDialog>
            </Popover>
          </DialogTrigger>
          {/* Always there, so choosing a range never moves what is below. */}
          <span id={`${id}-days`} className="able-DateRangeFilter-days">{days}</span>
        </FieldFrame>
        {label == null && <span id={`${id}-name`} hidden>{ariaLabel ?? m.label}</span>}
        {name && <input type="hidden" name={name} disabled={isDisabled} value={selection ? stringifyRange(selection) : ''} />}
      </div>
    </Provider>
  );
}

interface PanelProps extends Pick<DateRangeFilterProps, 'presets' | 'direction' | 'timeZone' | 'minValue' | 'maxValue' | 'size' | 'visibleMonths'> {
  m: MessageCatalogue['dateRangeFilter'];
  emptyLabel: string;
  selection: DateSelection | null;
  onApply: (selection: DateSelection | null) => void;
}

/** Remounted on each opening, so it always starts from what is applied now. */
function Panel({ m, presets = PRESETS, direction = 'last', timeZone, minValue, maxValue, size, visibleMonths = 2, emptyLabel, selection, onApply }: PanelProps) {
  const overlay = useContext(OverlayTriggerStateContext);
  const { locale } = useLocale();
  const names = useMessages('dateRange');
  const options = { locale, timeZone };
  const resolved = selection && resolveRange(selection, options);
  const [draft, setDraft] = useState(selection);
  // Typed dates are kept apart from the draft: one of them may be missing, or they may be the wrong way round.
  const [ends, setEnds] = useState<{ start: CalendarDate | null; end: CalendarDate | null }>({ start: resolved?.start ?? null, end: resolved?.end ?? null });
  const [unit, setUnit] = useState<RangeUnit>(selection?.type === 'rolling' ? selection.unit : 'day');
  const [focused, setFocused] = useState<DateValue>(() => resolved?.end ?? today(timeZone ?? getLocalTimeZone()));

  const apply = (next: DateSelection | null) => {
    onApply(next);
    overlay?.close();
  };
  const use = (next: RelativeRange) => {
    const range = resolveRange(next, options);
    setDraft(next);
    setEnds(range);
    setFocused(direction === 'last' ? range.end : range.start);
  };
  const type = (edge: 'start' | 'end', date: CalendarDate | null) => {
    const next = { ...ends, [edge]: date };
    setEnds(next);
    // On the way to 2026 a typed year passes through 2, 20 and 202. Wait for the whole of it.
    const whole = (one: CalendarDate | null) => one != null && one.year >= 1000;
    if (date && whole(date)) setFocused(date);
    setDraft(next.start && next.end && whole(next.start) && whole(next.end) && next.start.compare(next.end) <= 0 ? { type: 'absolute', start: next.start, end: next.end } : null);
  };

  const backwards = ends.start && ends.end && ends.start.compare(ends.end) > 0;
  const outside = draft && ((minValue && ends.start && ends.start.compare(minValue) < 0 && !isRelativeRange(draft)) || (maxValue && ends.end && ends.end.compare(maxValue) > 0 && !isRelativeRange(draft)));
  const withZone = (dates: string) => (!timeZone ? dates : timeZone === 'UTC' ? m.inUtc(dates) : m.inZone(dates, zoneName(timeZone, new Date(), locale).city));
  const statement = backwards ? m.backwards
    : outside ? m.outside
      : draft ? withZone(formatRange(ends as { start: CalendarDate; end: CalendarDate }, locale))
        : ends.start || ends.end ? m.chooseBoth : emptyLabel;
  const note = backwards || outside ? m.changeOne
    : !draft ? m.choose
      : draft.type === 'rolling' ? m.rolls(describeRange(draft, locale, names))
        : draft.type === 'period' ? m.moves(describeRange(draft, locale, names)) : m.fixed;

  const choices = presets.map((preset) => ({ id: stringifyRange(preset.value), label: preset.label ?? describeRange(preset.value, locale, names), value: preset.value }));
  const key = draft ? stringifyRange(draft) : !ends.start && !ends.end ? 'any' : null;
  return (
    <div className="able-DatePicker-panel">
      <PresetList
        aria-label={m.presets}
        autoFocus
        items={[{ id: 'any', label: emptyLabel }, ...choices]}
        current={key}
        onAction={(id) => apply(choices.find((choice) => choice.id === id)?.value ?? null)}
      />
      <div className="able-DatePicker-calendar able-DateRangeFilter-build">
        <div className="able-DateRangeFilter-row">
          <NumberField
            label={direction === 'last' ? m.last : m.next}
            size={size}
            minValue={1}
            maxValue={999}
            value={draft?.type === 'rolling' && draft.direction === direction ? draft.count : NaN}
            onChange={(count) => Number.isFinite(count) && use({ type: 'rolling', direction, count, unit })}
          />
          <Select
            label={m.unit}
            size={size}
            value={unit}
            onChange={(next) => {
              setUnit(next as RangeUnit);
              if (draft?.type === 'rolling') use({ ...draft, unit: next as RangeUnit });
            }}
          >
            {UNITS.map((one) => <ListBoxItem key={one} id={one}>{m.units(one)}</ListBoxItem>)}
          </Select>
        </div>
        <div className="able-DateRangeFilter-row">
          <DateField label={m.from} size={size} value={ends.start} minValue={minValue} maxValue={maxValue} onChange={(date) => type('start', date && toCalendarDate(date))} />
          <DateField label={m.to} size={size} value={ends.end} minValue={minValue} maxValue={maxValue} onChange={(date) => type('end', date && toCalendarDate(date))} />
        </div>
        <RangeCalendar
          aria-label={m.days}
          selectionAlignment={direction === 'last' ? 'end' : 'start'}
          visibleMonths={visibleMonths}
          minValue={minValue}
          maxValue={maxValue}
          value={draft ? (ends as { start: CalendarDate; end: CalendarDate }) : null}
          focusedValue={focused}
          onFocusChange={setFocused}
          onChange={(range) => {
            const next = { start: toCalendarDate(range.start), end: toCalendarDate(range.end) };
            setEnds(next);
            setDraft({ type: 'absolute', ...next });
          }}
        />
        <div className="able-DateRangeFilter-footer">
          <p role="status" className="able-DateRangeFilter-statement">
            <strong>{statement}</strong>
            <span>{note}</span>
          </p>
          <div className="able-DateRangeFilter-actions">
            <Button variant="ghost" onPress={() => overlay?.close()}>{m.cancel}</Button>
            <Button variant="solid" isDisabled={!draft || !!outside} onPress={() => draft && apply(draft)}>{m.apply}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
