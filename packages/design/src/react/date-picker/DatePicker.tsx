'use client';

import { useContext, useEffect, useId, useState, type ReactNode } from 'react';
import {
  Button as AriaButton,
  DatePicker as AriaDatePicker,
  DatePickerStateContext,
  DateRangePicker as AriaDateRangePicker,
  DateRangePickerStateContext,
  Dialog as AriaDialog,
  useLocale,
  type DatePickerProps as AriaDatePickerProps,
  type DateRangePickerProps as AriaDateRangePickerProps,
  type DateValue,
  type TimeValue,
} from 'react-aria-components';
import {
  endOfMonth, getLocalTimeZone, isEqualDay, now as nowIn, startOfMonth, startOfWeek, toCalendarDateTime, today, toZoned,
  type CalendarDate, type ZonedDateTime,
} from '@internationalized/date';
import { Button } from '../button/Button';
import { Calendar, RangeCalendar, type CalendarProps } from '../calendar/Calendar';
import { ComboBox } from '../combobox/ComboBox';
import { TimeField } from '../date-field/DateField';
import { DateSegments } from '../date-field/DateSegments';
import { FieldControl, FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { ListBoxItem } from '../listbox/ListBox';
import { useLiveRegion } from '../live-region/useLiveRegion';
import type { Strings } from '../messages/catalogue';
import { MessagesProvider, useMessages } from '../messages/Messages';
import { Popover } from '../popover/Popover';
import { rx, type Size } from '../shared';
import { DateTextInput } from './DateTextInput';
import { PresetList } from './PresetList';
import { describeRange, resolveRange, type DateRangeValue, type RelativeRange } from './range';
import { allTimeZones, describeZone, zoneName } from './timeZone';

export interface DatePreset<V> {
  label: string;
  /** The value, or a function that works it out each time the picker opens. */
  value: V | (() => V);
}

interface PickerLook extends FieldProps {
  size?: Size;
  /** How many months the calendar shows when there is room. */
  visibleMonths?: 1 | 2;
  /** How days that can be chosen stand out when `isDateUnavailable` says some cannot. See `Calendar`. */
  availability?: CalendarProps<DateValue>['availability'];
  /** Names the list of presets for assistive technology. */
  presetsLabel?: string;
  /** Words of your own for this picker. For a whole page, use a MessagesProvider. */
  strings?: Strings<'datePicker'>;
}

const same = (a: DateValue | null | undefined, b: DateValue | null | undefined) => a != null && b != null && isEqualDay(a, b);

/** Works out each preset once per opening, and marks the one that matches the value. */
function Presets<V>({ label, presets, isCurrent, isAllowed, onApply }: {
  label: string;
  presets: { label: string; value: V | (() => V) }[];
  isCurrent: (value: V) => boolean;
  isAllowed: (value: V) => boolean;
  onApply: (value: V) => void;
}) {
  const values = presets.map(({ value }) => (typeof value === 'function' ? (value as () => V)() : value));
  const current = values.findIndex(isCurrent);
  return (
    <PresetList
      aria-label={label}
      items={presets.map((preset, index) => ({ id: index, label: preset.label, isDisabled: !isAllowed(values[index]!) }))}
      current={current < 0 ? null : current}
      onAction={(index) => onApply(values[index as number]!)}
    />
  );
}

function Trigger() {
  return <AriaButton className="able-Field-button able-DatePicker-trigger"><Icon name="calendar" /></AriaButton>;
}

/** Times of day, when the value has one, and a way out that does not depend on Escape. */
function TimeRow({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  const m = useMessages('datePicker');
  return (
    <div className="able-DatePicker-times">
      {children}
      <Button variant="soft" onPress={onDone}>{m.done}</Button>
    </div>
  );
}

export interface DatePickerProps<T extends DateValue> extends Omit<AriaDatePickerProps<T>, 'children'>, PickerLook {
  /** Shortcuts offered beside the calendar, such as Today or Next Monday. */
  presets?: DatePreset<DateValue>[];
  /**
   * How a date is typed. `segments` (the default) gives each part its own
   * place, so there is no format to know. `text` is one free field that reads
   * what people write, "12/3", "3 Mar", "tomorrow", "next fri", and shows how
   * it read it before using it. "Tomorrow", "next" and the like are the
   * `typedDate` messages, so a MessagesProvider can add your own language's.
   */
  entry?: 'segments' | 'text';
  /** Example shown in an empty `text` field. */
  placeholder?: string;
  /**
   * The zone a date and time are in until the value says otherwise. The zone
   * is stated under the field. Needs a `granularity` with a time; the value is
   * then a `ZonedDateTime`.
   */
  timeZone?: string;
  /** Let people choose the zone: `true` for every zone, or a list of IANA names. Changing it keeps the time on the clock. */
  timeZones?: boolean | string[];
}

/** Which zone the value is in, and what that is on the reader's own clock. Two lines always, so nothing below moves. */
function ZoneStatement({ id, zone, onZone }: { id: string; zone: string; onZone: (zone: string) => void }) {
  const state = useContext(DatePickerStateContext)!;
  const { locale } = useLocale();
  const value = state.value && 'timeZone' in state.value ? (state.value as ZonedDateTime) : null;
  const own = value?.timeZone;
  useEffect(() => { if (own && own !== zone) onZone(own); }, [own, zone, onZone]);
  const { name, note } = describeZone(own ?? zone, value, locale, useMessages('datePicker'));
  return (
    <p id={id} className="able-DatePicker-zone">
      <span>{name}</span>
      <span>{note}</span>
    </p>
  );
}

function ZonePicker({ zones, zone, size, onZone }: { zones: boolean | string[]; zone: string; size?: Size; onZone: (zone: string) => void }) {
  const state = useContext(DatePickerStateContext)!;
  const { locale } = useLocale();
  const m = useMessages('datePicker');
  const at = state.value ? state.value.toDate(zone) : new Date();
  const [items] = useState(() => (Array.isArray(zones) ? zones : allTimeZones()).map((id) => zoneName(id, at, locale)));
  return (
    <ComboBox
      label={m.timeZone}
      size={size}
      className="able-DatePicker-zonePicker"
      defaultItems={items}
      value={zone}
      menuTrigger="focus"
      noMatchesState={m.noZone}
      onChange={(key) => key != null && onZone(String(key))}
    >
      {(item) => <ListBoxItem id={item.id} textValue={`${item.city}, ${item.offset}`} description={item.region || undefined}>{`${item.city}, ${item.offset}`}</ListBoxItem>}
    </ComboBox>
  );
}

function DatePanel({ presets, presetsLabel, visibleMonths, availability, limits, size, zonePicker }: Pick<DatePickerProps<DateValue>, 'presets' | 'presetsLabel' | 'visibleMonths' | 'availability' | 'size'> & { limits: Limits; zonePicker?: ReactNode }) {
  const state = useContext(DatePickerStateContext)!;
  const m = useMessages('datePicker');
  return (
    <div className="able-DatePicker-panel">
      {presets && presets.length > 0 && (
        <Presets
          label={presetsLabel ?? m.suggestedDates}
          presets={presets}
          isCurrent={(value) => same(state.dateValue, value)}
          isAllowed={(value) => allowed(value, limits)}
          onApply={(value) => {
            state.setDateValue(value);
            if (!state.hasTime) state.setOpen(false);
          }}
        />
      )}
      <div className="able-DatePicker-calendar">
        <Calendar visibleMonths={visibleMonths} availability={availability} isDateUnavailable={limits.isDateUnavailable} />
        {state.hasTime && (
          <TimeRow onDone={() => state.setOpen(false)}>
            {zonePicker}
            <TimeField label={m.time} size={size} hideTimeZone={zonePicker != null} granularity={state.granularity === 'day' ? undefined : state.granularity} value={state.timeValue as TimeValue | null} onChange={(value) => value && state.setTimeValue(value)} />
          </TimeRow>
        )}
      </div>
    </div>
  );
}

interface Limits {
  minValue?: DateValue | null;
  maxValue?: DateValue | null;
  isDateUnavailable?: (date: DateValue) => boolean;
}

function allowed(date: DateValue, { minValue, maxValue, isDateUnavailable }: Limits): boolean {
  if (minValue && date.compare(minValue) < 0) return false;
  if (maxValue && date.compare(maxValue) > 0) return false;
  return !isDateUnavailable?.(date);
}

/**
 * A date you can type or pick. The field is a DateField, or with
 * `entry="text"` one free text field; the button, or Alt + Down, opens a
 * Calendar. Choosing a day closes it and returns focus to the button. Set
 * `granularity="minute"` to take a time as well, and `timeZone` or
 * `timeZones` when people in different places will read it.
 *
 * The calendar is a convenience. Everything it can do can be typed.
 */
export function DatePicker<T extends DateValue>({
  label, description, errorMessage, necessityIndicator,
  size = 'regular', presets, presetsLabel, visibleMonths = 1, availability,
  entry = 'segments', placeholder, timeZone, timeZones, name, autoComplete, autoFocus, strings,
  // Two digits always, so nothing shifts as a date is typed.
  shouldForceLeadingZeros = true, className, ...rest
}: DatePickerProps<T>) {
  const id = useId();
  const hasTime = rest.granularity != null && rest.granularity !== 'day';
  const hasZone = hasTime && (timeZone != null || !!timeZones);
  const initial = rest.value ?? rest.defaultValue;
  const [zone, setZone] = useState(() => (initial && 'timeZone' in initial ? (initial as ZonedDateTime).timeZone : timeZone ?? getLocalTimeZone()));
  const [problem, setProblem] = useState<string | null>(null);
  const [live, announce] = useLiveRegion();
  const { locale } = useLocale();
  const m = useMessages('datePicker', strings);
  const isText = entry === 'text';

  return (
    <AriaDatePicker
      // With a time to set as well, choosing the day is only the first half.
      shouldCloseOnSelect={!hasTime}
      {...rest}
      // An empty field has to know its zone before it has a value.
      placeholderValue={rest.placeholderValue ?? (hasZone ? (nowIn(zone).set({ hour: 9, minute: 0, second: 0, millisecond: 0 }) as unknown as T) : undefined)}
      // Stated in full under the field, where its length cannot push the parts about.
      hideTimeZone={hasZone || rest.hideTimeZone}
      // The text field submits for itself.
      name={isText ? undefined : name}
      autoComplete={isText ? undefined : autoComplete}
      autoFocus={isText ? undefined : autoFocus}
      isInvalid={problem != null || rest.isInvalid}
      aria-describedby={[rest['aria-describedby'], hasZone && `${id}-zone`].filter(Boolean).join(' ') || undefined}
      shouldForceLeadingZeros={shouldForceLeadingZeros}
      className={rx('able-Field able-DatePicker', className)}
      data-size={size}
    >
      {({ state }) => {
        const changeZone = (next: string) => {
          setZone(next);
          // The time on the clock is what was meant. The instant moves with the zone.
          const value = state.value ? toZoned(toCalendarDateTime(state.value as DateValue), next) : null;
          if (value) state.setValue(value);
          const { name: said, note } = describeZone(next, value, locale, m);
          announce(`${said}. ${note}`);
        };
        return (
          <MessagesProvider messages={strings && { datePicker: strings }}>
            <FieldFrame label={label} description={description} errorMessage={problem ?? errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
              <FieldControl className="able-DatePicker-control">
                {isText
                  ? (
                    <DateTextInput
                      name={name} placeholder={placeholder} autoFocus={autoFocus} aria-label={rest['aria-label']}
                      describedBy={hasZone ? `${id}-zone` : undefined}
                      isRequired={rest.isRequired} isDisabled={rest.isDisabled} isReadOnly={rest.isReadOnly} isInvalid={problem != null || rest.isInvalid}
                      minValue={rest.minValue} maxValue={rest.maxValue} timeZone={hasZone ? zone : undefined}
                      onProblem={setProblem}
                    />
                  )
                  : <DateSegments className="able-DateInput able-DatePicker-input" />}
                <Trigger />
              </FieldControl>
            </FieldFrame>
            {hasZone && <ZoneStatement id={`${id}-zone`} zone={zone} onZone={setZone} />}
            {live}
            <Popover offset={6} className="able-DatePicker-popover">
              <AriaDialog className="able-DatePicker-dialog">
                <DatePanel
                  presets={presets} presetsLabel={presetsLabel} visibleMonths={visibleMonths} availability={availability} limits={rest} size={size}
                  zonePicker={hasZone && timeZones ? <ZonePicker zones={timeZones} zone={zone} size={size} onZone={changeZone} /> : undefined}
                />
              </AriaDialog>
            </Popover>
          </MessagesProvider>
        );
      }}
    </AriaDatePicker>
  );
}

export interface DateRangePickerProps<T extends DateValue> extends Omit<AriaDateRangePickerProps<T>, 'children' | 'isDateUnavailable'>, PickerLook {
  /** Days that cannot be part of a range. Receives the first day while the second is being chosen. */
  isDateUnavailable?: AriaDateRangePickerProps<T>['isDateUnavailable'];
  /**
   * Shortcuts offered beside the calendar: two dates, a function that returns
   * them (see `rangePresets`), or a relative range such as
   * `{ type: 'rolling', direction: 'last', count: 7, unit: 'day' }`, which needs no label.
   * The value is always two dates; to keep "last 7 days" as such, use a DateRangeFilter.
   */
  presets?: (DatePreset<DateRangeValue> | { label?: string; value: RelativeRange })[];
}

function RangePanel({ presets, presetsLabel, visibleMonths, availability, isDateUnavailable, limits, size }: Pick<DateRangePickerProps<DateValue>, 'presets' | 'presetsLabel' | 'visibleMonths' | 'availability' | 'isDateUnavailable' | 'size'> & { limits: Limits }) {
  const state = useContext(DateRangePickerStateContext)!;
  const { locale } = useLocale();
  const m = useMessages('datePicker');
  const names = useMessages('dateRange');
  const granularity = state.granularity === 'day' ? undefined : state.granularity;
  return (
    <div className="able-DatePicker-panel">
      {presets && presets.length > 0 && (
        <Presets
          label={presetsLabel ?? m.suggestedRanges}
          presets={presets.map(({ label, value }) => (typeof value === 'object' && 'type' in value
            ? { label: label ?? describeRange(value, locale, names), value: () => resolveRange(value, { locale }) as DateRangeValue }
            : { label: label!, value }))}
          isCurrent={(value) => same(state.dateRange?.start, value.start) && same(state.dateRange?.end, value.end)}
          isAllowed={(value) => allowed(value.start, limits) && allowed(value.end, limits)}
          onApply={(value) => {
            state.setDateRange(value);
            if (!state.hasTime) state.setOpen(false);
          }}
        />
      )}
      <div className="able-DatePicker-calendar">
        <RangeCalendar visibleMonths={visibleMonths} availability={availability} isDateUnavailable={isDateUnavailable} />
        {state.hasTime && (
          <TimeRow onDone={() => state.setOpen(false)}>
            <TimeField label={m.from} size={size} granularity={granularity} value={state.timeRange?.start ?? null} onChange={(value) => value && state.setTime('start', value)} />
            <TimeField label={m.to} size={size} granularity={granularity} value={state.timeRange?.end ?? null} onChange={(value) => value && state.setTime('end', value)} />
          </TimeRow>
        )}
      </div>
    </div>
  );
}

/**
 * A first and a last day, typed or picked. Give it `presets` when most
 * people want the same few ranges: they sit beside the calendar and fill
 * both ends at once.
 *
 * In a native form, `startName` and `endName` submit the two dates.
 */
export function DateRangePicker<T extends DateValue>({
  label, description, errorMessage, necessityIndicator,
  size = 'regular', presets, presetsLabel, visibleMonths = 2, availability, strings,
  // Two digits always, so nothing shifts as a date is typed.
  shouldForceLeadingZeros = true, className, ...rest
}: DateRangePickerProps<T>) {
  return (
    <AriaDateRangePicker shouldCloseOnSelect={rest.granularity == null || rest.granularity === 'day'} {...rest} shouldForceLeadingZeros={shouldForceLeadingZeros} className={rx('able-Field able-DatePicker able-DateRangePicker', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <FieldControl className="able-DatePicker-control">
          <div className="able-DateRangePicker-inputs">
            <DateSegments slot="start" className="able-DateInput" />
            <span className="able-DateRangePicker-dash" aria-hidden="true">–</span>
            <DateSegments slot="end" className="able-DateInput" />
          </div>
          <Trigger />
        </FieldControl>
      </FieldFrame>
      <Popover offset={6} className="able-DatePicker-popover">
        <AriaDialog className="able-DatePicker-dialog">
          <MessagesProvider messages={strings && { datePicker: strings }}>
          <RangePanel
            presets={presets}
            presetsLabel={presetsLabel}
            visibleMonths={visibleMonths}
            availability={availability}
            isDateUnavailable={rest.isDateUnavailable as DateRangePickerProps<DateValue>['isDateUnavailable']}
            limits={{
              minValue: rest.minValue,
              maxValue: rest.maxValue,
              isDateUnavailable: rest.isDateUnavailable && ((date) => rest.isDateUnavailable!(date, null)),
            }}
            size={size}
          />
          </MessagesProvider>
        </AriaDialog>
      </Popover>
    </AriaDateRangePicker>
  );
}

const now = (timeZone?: string): CalendarDate => today(timeZone ?? getLocalTimeZone());

/**
 * The ranges people ask for most, ready for `presets`:
 * `[{ label: 'Last 7 days', value: rangePresets.lastDays(7) }]`.
 * Each is worked out when the picker opens, so a tab left open overnight is
 * still right. Ranges include today.
 */
export const rangePresets = {
  lastDays: (days: number, timeZone?: string) => (): DateRangeValue => ({ start: now(timeZone).subtract({ days: days - 1 }), end: now(timeZone) }),
  nextDays: (days: number, timeZone?: string) => (): DateRangeValue => ({ start: now(timeZone), end: now(timeZone).add({ days: days - 1 }) }),
  thisWeek: (locale: string, timeZone?: string) => (): DateRangeValue => ({ start: startOfWeek(now(timeZone), locale), end: now(timeZone) }),
  thisMonth: (timeZone?: string) => (): DateRangeValue => ({ start: startOfMonth(now(timeZone)), end: now(timeZone) }),
  lastMonth: (timeZone?: string) => (): DateRangeValue => {
    const month = now(timeZone).subtract({ months: 1 });
    return { start: startOfMonth(month), end: endOfMonth(month) };
  },
};
