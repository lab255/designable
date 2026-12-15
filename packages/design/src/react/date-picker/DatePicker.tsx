'use client';

import { useContext, type ReactNode } from 'react';
import {
  Button as AriaButton,
  DatePicker as AriaDatePicker,
  DatePickerStateContext,
  DateRangePicker as AriaDateRangePicker,
  DateRangePickerStateContext,
  Dialog as AriaDialog,
  Group as AriaGroup,
  type DatePickerProps as AriaDatePickerProps,
  type DateRangePickerProps as AriaDateRangePickerProps,
  type DateValue,
  type TimeValue,
} from 'react-aria-components';
import { endOfMonth, getLocalTimeZone, isEqualDay, startOfMonth, startOfWeek, today, type CalendarDate } from '@internationalized/date';
import { Button } from '../button/Button';
import { Calendar, RangeCalendar } from '../calendar/Calendar';
import { TimeField } from '../date-field/DateField';
import { DateSegments } from '../date-field/DateSegments';
import { FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { Popover } from '../popover/Popover';
import { rx, type Size } from '../shared';
import { ToggleButton, ToggleButtonGroup } from '../toggle-button/ToggleButton';

export interface DateRangeValue {
  start: DateValue;
  end: DateValue;
}

export interface DatePreset<V> {
  label: string;
  /** The value, or a function that works it out each time the picker opens. */
  value: V | (() => V);
}

interface PickerLook extends FieldProps {
  size?: Size;
  /** How many months the calendar shows when there is room. */
  visibleMonths?: 1 | 2;
  /** Month and year menus in the calendar's header, for dates far from today. */
  showMonthYearPicker?: boolean;
  /** Names the list of presets for assistive technology. */
  presetsLabel?: string;
}

const same = (a: DateValue | null | undefined, b: DateValue | null | undefined) => a != null && b != null && isEqualDay(a, b);

/** Common values beside the calendar. One tab stop; arrow keys move, Enter applies and closes. */
function Presets<V>({ label, presets, isCurrent, isAllowed, onApply }: {
  label: string;
  presets: DatePreset<V>[];
  isCurrent: (value: V) => boolean;
  isAllowed: (value: V) => boolean;
  onApply: (value: V) => void;
}) {
  const resolved = presets.map((preset) => ({
    label: preset.label,
    value: typeof preset.value === 'function' ? (preset.value as () => V)() : preset.value,
  }));
  const current = resolved.findIndex(({ value }) => isCurrent(value));
  return (
    <ToggleButtonGroup
      aria-label={label}
      className="able-DatePicker-presets"
      variant="ghost"
      orientation="vertical"
      selectionMode="single"
      selectedKeys={current < 0 ? [] : [current]}
    >
      {resolved.map(({ label: text, value }, index) => (
        <ToggleButton key={text} id={index} isDisabled={!isAllowed(value)} onPress={() => onApply(value)}>{text}</ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
}

function Trigger() {
  return <AriaButton className="able-Field-button able-DatePicker-trigger"><Icon name="calendar" /></AriaButton>;
}

/** Times of day, when the value has one, and a way out that does not depend on Escape. */
function TimeRow({ children, onDone }: { children: ReactNode; onDone: () => void }) {
  return (
    <div className="able-DatePicker-times">
      {children}
      <Button variant="soft" onPress={onDone}>Done</Button>
    </div>
  );
}

export interface DatePickerProps<T extends DateValue> extends Omit<AriaDatePickerProps<T>, 'children'>, PickerLook {
  /** Shortcuts offered beside the calendar, such as Today or Next Monday. */
  presets?: DatePreset<DateValue>[];
}

function DatePanel({ presets, presetsLabel = 'Suggested dates', visibleMonths, showMonthYearPicker, limits, size }: Pick<DatePickerProps<DateValue>, 'presets' | 'presetsLabel' | 'visibleMonths' | 'showMonthYearPicker' | 'size'> & { limits: Limits }) {
  const state = useContext(DatePickerStateContext)!;
  return (
    <div className="able-DatePicker-panel">
      {presets && presets.length > 0 && (
        <Presets
          label={presetsLabel}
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
        <Calendar visibleMonths={visibleMonths} showMonthYearPicker={showMonthYearPicker} />
        {state.hasTime && (
          <TimeRow onDone={() => state.setOpen(false)}>
            <TimeField label="Time" size={size} granularity={state.granularity === 'day' ? undefined : state.granularity} value={state.timeValue as TimeValue | null} onChange={(value) => value && state.setTimeValue(value)} />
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
 * A date you can type or pick. The field is a DateField; the button, or
 * Alt + Down, opens a Calendar. Choosing a day closes it and returns focus
 * to the button. Set `granularity="minute"` to take a time as well.
 *
 * The calendar is a convenience. Everything it can do can be typed.
 */
export function DatePicker<T extends DateValue>({
  label, description, errorMessage, necessityIndicator,
  size = 'regular', presets, presetsLabel, visibleMonths = 1, showMonthYearPicker,
  // Two digits always, so nothing shifts as a date is typed.
  shouldForceLeadingZeros = true, className, ...rest
}: DatePickerProps<T>) {
  return (
    <AriaDatePicker {...rest} shouldForceLeadingZeros={shouldForceLeadingZeros} className={rx('able-Field able-DatePicker', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <AriaGroup className="able-Field-control able-DatePicker-control">
          <DateSegments className="able-DateInput able-DatePicker-input" />
          <Trigger />
        </AriaGroup>
      </FieldFrame>
      <Popover offset={6} className="able-DatePicker-popover">
        <AriaDialog className="able-DatePicker-dialog">
          <DatePanel presets={presets} presetsLabel={presetsLabel} visibleMonths={visibleMonths} showMonthYearPicker={showMonthYearPicker} limits={rest} size={size} />
        </AriaDialog>
      </Popover>
    </AriaDatePicker>
  );
}

export interface DateRangePickerProps<T extends DateValue> extends Omit<AriaDateRangePickerProps<T>, 'children' | 'isDateUnavailable'>, PickerLook {
  /** Days that cannot be part of a range. Receives the first day while the second is being chosen. */
  isDateUnavailable?: AriaDateRangePickerProps<T>['isDateUnavailable'];
  /** Shortcuts offered beside the calendar. See `rangePresets` for the common ones. */
  presets?: DatePreset<DateRangeValue>[];
}

function RangePanel({ presets, presetsLabel = 'Suggested ranges', visibleMonths, showMonthYearPicker, limits, size }: Pick<DateRangePickerProps<DateValue>, 'presets' | 'presetsLabel' | 'visibleMonths' | 'showMonthYearPicker' | 'size'> & { limits: Limits }) {
  const state = useContext(DateRangePickerStateContext)!;
  const granularity = state.granularity === 'day' ? undefined : state.granularity;
  return (
    <div className="able-DatePicker-panel">
      {presets && presets.length > 0 && (
        <Presets
          label={presetsLabel}
          presets={presets}
          isCurrent={(value) => same(state.dateRange?.start, value.start) && same(state.dateRange?.end, value.end)}
          isAllowed={(value) => allowed(value.start, limits) && allowed(value.end, limits)}
          onApply={(value) => {
            state.setDateRange(value);
            if (!state.hasTime) state.setOpen(false);
          }}
        />
      )}
      <div className="able-DatePicker-calendar">
        <RangeCalendar visibleMonths={visibleMonths} showMonthYearPicker={showMonthYearPicker} />
        {state.hasTime && (
          <TimeRow onDone={() => state.setOpen(false)}>
            <TimeField label="From" size={size} granularity={granularity} value={state.timeRange?.start ?? null} onChange={(value) => value && state.setTime('start', value)} />
            <TimeField label="To" size={size} granularity={granularity} value={state.timeRange?.end ?? null} onChange={(value) => value && state.setTime('end', value)} />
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
  size = 'regular', presets, presetsLabel, visibleMonths = 2, showMonthYearPicker,
  // Two digits always, so nothing shifts as a date is typed.
  shouldForceLeadingZeros = true, className, ...rest
}: DateRangePickerProps<T>) {
  return (
    <AriaDateRangePicker {...rest} shouldForceLeadingZeros={shouldForceLeadingZeros} className={rx('able-Field able-DatePicker able-DateRangePicker', className)} data-size={size}>
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} isRequired={rest.isRequired}>
        <AriaGroup className="able-Field-control able-DatePicker-control">
          <div className="able-DateRangePicker-inputs">
            <DateSegments slot="start" className="able-DateInput" />
            <span className="able-DateRangePicker-dash" aria-hidden="true">–</span>
            <DateSegments slot="end" className="able-DateInput" />
          </div>
          <Trigger />
        </AriaGroup>
      </FieldFrame>
      <Popover offset={6} className="able-DatePicker-popover">
        <AriaDialog className="able-DatePicker-dialog">
          <RangePanel
            presets={presets}
            presetsLabel={presetsLabel}
            visibleMonths={visibleMonths}
            showMonthYearPicker={showMonthYearPicker}
            limits={{
              minValue: rest.minValue,
              maxValue: rest.maxValue,
              isDateUnavailable: rest.isDateUnavailable && ((date) => rest.isDateUnavailable!(date, null)),
            }}
            size={size}
          />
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
