'use client';

import type { ReactNode } from 'react';
import {
  Button as AriaButton,
  Calendar as AriaCalendar,
  CalendarCell,
  CalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarHeading,
  CalendarMonthPicker,
  CalendarYearPicker,
  RangeCalendar as AriaRangeCalendar,
  Select as AriaSelect,
  SelectValue,
  Text,
  useLocale,
  type CalendarProps as AriaCalendarProps,
  type DateValue,
  type RangeCalendarProps as AriaRangeCalendarProps,
} from 'react-aria-components';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { ListBox, ListBoxItem } from '../listbox/ListBox';
import { Popover } from '../popover/Popover';
import { rx } from '../shared';
import { useMediaQuery } from './useMediaQuery';

interface CalendarLook {
  /**
   * How many months to show side by side. Falls back to one when the window
   * is too narrow for them.
   */
  visibleMonths?: 1 | 2 | 3;
  /**
   * Replace the month's title with month and year menus, to reach a distant
   * date without paging: a birthday, an expiry, a warranty.
   */
  showMonthYearPicker?: boolean;
  /** Shown under the calendar, and read with the selected day, while `isInvalid`. */
  errorMessage?: ReactNode;
}

export interface CalendarProps<T extends DateValue, M extends 'single' | 'multiple' = 'single'>
  extends Omit<AriaCalendarProps<T, M>, 'children' | 'visibleDuration'>,
    CalendarLook {}

export interface RangeCalendarProps<T extends DateValue>
  extends Omit<AriaRangeCalendarProps<T>, 'children' | 'visibleDuration'>,
    CalendarLook {}

interface PickerItem {
  id: number;
  formatted: string;
}

/** A compact menu in the calendar's header: the month, or the year. */
function HeaderSelect({ items, value, onChange, ...label }: {
  'aria-label'?: string;
  items: PickerItem[];
  value: number;
  onChange: (key: never) => void;
}) {
  return (
    <AriaSelect {...label} className="able-Calendar-select" value={value} onChange={(key) => onChange(key as never)}>
      <AriaButton className="able-Calendar-selectTrigger">
        <SelectValue>{({ selectedText }) => selectedText}</SelectValue>
        <Icon name="chevron-down" size="small" />
      </AriaButton>
      <Popover offset={4} className="able-Calendar-selectList">
        <ListBox items={items}>
          {(item) => <ListBoxItem id={item.id}>{item.formatted}</ListBoxItem>}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}

function MonthYearPicker() {
  const { locale } = useLocale();
  // Japanese, Hungarian and others write the year first.
  const parts = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).formatToParts(new Date(0)).map((part) => part.type);
  const month = <CalendarMonthPicker key="month" format="long">{(props) => <HeaderSelect {...props} value={Number(props.value)} items={props.items} />}</CalendarMonthPicker>;
  const year = <CalendarYearPicker key="year" visibleYears={120}>{(props) => <HeaderSelect {...props} value={Number(props.value)} items={props.items} />}</CalendarYearPicker>;
  return <div className="able-Calendar-pickers">{parts.indexOf('year') < parts.indexOf('month') ? [year, month] : [month, year]}</div>;
}

function Months({ count, showMonthYearPicker }: { count: number; showMonthYearPicker?: boolean }) {
  return (
    <div className="able-Calendar-months">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="able-Calendar-month">
          <div className="able-Calendar-header">
            {index === 0 && (
              <Button slot="previous" variant="ghost" iconOnly className="able-Calendar-previous"><Icon name="chevron-left" data-flip="" /></Button>
            )}
            {showMonthYearPicker && count === 1
              ? <MonthYearPicker />
              : <CalendarHeading offset={{ months: index }} className="able-Calendar-title" />}
            {index === count - 1 && (
              <Button slot="next" variant="ghost" iconOnly className="able-Calendar-next"><Icon name="chevron-right" data-flip="" /></Button>
            )}
          </div>
          <div className="able-Calendar-frame">
            <CalendarGrid offset={{ months: index }} weekdayStyle="short" className="able-Calendar-grid">
              <CalendarGridHeader>{(day) => <CalendarHeaderCell className="able-Calendar-weekday">{day}</CalendarHeaderCell>}</CalendarGridHeader>
              <CalendarGridBody>
                {(date) => (
                  <CalendarCell date={date} className="able-Calendar-cell">
                    {({ formattedDate }) => <span className="able-Calendar-day">{formattedDate}</span>}
                  </CalendarCell>
                )}
              </CalendarGridBody>
            </CalendarGrid>
          </div>
        </div>
      ))}
    </div>
  );
}

function useMonthCount(wanted: number): number {
  const fits = useMediaQuery(`(min-width: ${wanted * 24 + 12}rem)`);
  return wanted === 1 || fits ? wanted : 1;
}

/**
 * A month of days to pick one from. Use it on the page when choosing the day
 * is the task (a booking, a delivery slot); in a form, use a DatePicker,
 * which can also be typed into.
 *
 * Arrow keys move by day and week, Page Up and Page Down by month, with
 * Shift by year, Home and End to the edges of the month. The first day of
 * the week, the numerals and the calendar system follow the locale. Days
 * outside `minValue`–`maxValue` dim; days refused by `isDateUnavailable` are
 * struck through but stay reachable, so nobody wonders where they went.
 */
export function Calendar<T extends DateValue, M extends 'single' | 'multiple' = 'single'>({
  visibleMonths = 1,
  showMonthYearPicker,
  errorMessage,
  className,
  ...rest
}: CalendarProps<T, M>) {
  const count = useMonthCount(visibleMonths);
  return (
    <AriaCalendar {...rest} visibleDuration={{ months: count }} className={rx('able-Calendar', className)}>
      {({ isInvalid }) => (
        <>
          <Months count={count} showMonthYearPicker={showMonthYearPicker} />
          {isInvalid && errorMessage != null && <Text slot="errorMessage" className="able-Calendar-error"><Icon name="danger" /><span>{errorMessage}</span></Text>}
        </>
      )}
    </AriaCalendar>
  );
}

/**
 * A calendar that selects a run of days: press the first, then the last, or
 * drag across them. Dragging is a shortcut, never a requirement. With the
 * keyboard, Enter starts the range, the arrow keys stretch it, Enter ends
 * it and Escape gives up.
 */
export function RangeCalendar<T extends DateValue>({
  visibleMonths = 1,
  showMonthYearPicker,
  errorMessage,
  className,
  ...rest
}: RangeCalendarProps<T>) {
  const count = useMonthCount(visibleMonths);
  return (
    <AriaRangeCalendar {...rest} visibleDuration={{ months: count }} className={rx('able-Calendar able-RangeCalendar', className)}>
      {({ isInvalid }) => (
        <>
          <Months count={count} showMonthYearPicker={showMonthYearPicker} />
          {isInvalid && errorMessage != null && <Text slot="errorMessage" className="able-Calendar-error"><Icon name="danger" /><span>{errorMessage}</span></Text>}
        </>
      )}
    </AriaRangeCalendar>
  );
}
