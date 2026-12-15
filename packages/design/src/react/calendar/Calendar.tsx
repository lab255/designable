'use client';

import type { ReactNode } from 'react';
import {
  Calendar as AriaCalendar,
  RangeCalendar as AriaRangeCalendar,
  Text,
  type CalendarProps as AriaCalendarProps,
  type DateValue,
  type RangeCalendarProps as AriaRangeCalendarProps,
} from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { MessagesProvider } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { rx } from '../shared';
import { CalendarPanel, CalendarZoom } from './parts';
import { useMediaQuery } from './useMediaQuery';

interface CalendarLook {
  /**
   * How many months to show side by side. Falls back to one when the window
   * is too narrow for them.
   */
  visibleMonths?: 1 | 2 | 3;
  /**
   * How days that can be chosen stand out when `isDateUnavailable` says some
   * cannot. `accent` sets them in the accent colour and a heavier weight, so
   * the free days are found first; `plain` leaves them as they are. Days that
   * are taken are struck through either way.
   */
  availability?: 'accent' | 'plain';
  /** Arrange the parts yourself: `CalendarHeader`, `CalendarGrid`, `MonthGrid`, `YearGrid` or `CalendarPanel`. */
  children?: ReactNode;
  /** Words of your own for this calendar. For a whole page, use a MessagesProvider. */
  strings?: Strings<'calendar'>;
  /** Shown under the calendar, and read with the selected day, while `isInvalid`. */
  errorMessage?: ReactNode;
}

export interface CalendarProps<T extends DateValue, M extends 'single' | 'multiple' = 'single'>
  extends Omit<AriaCalendarProps<T, M>, 'children' | 'visibleDuration'>,
    CalendarLook {}

export interface RangeCalendarProps<T extends DateValue>
  extends Omit<AriaRangeCalendarProps<T>, 'children' | 'visibleDuration'>,
    CalendarLook {}

/** What both calendars have in common: the panels, or the caller's own arrangement, and the message. */
function Body({ count, isInvalid, errorMessage, strings, children }: { count: number; isInvalid: boolean; errorMessage: ReactNode; strings?: Strings<'calendar'>; children?: ReactNode }) {
  return (
    <MessagesProvider messages={strings && { calendar: strings }}>
      <CalendarZoom panels={count}>
        {children ?? (
          <div className="able-Calendar-months">
            {Array.from({ length: count }, (_, index) => <CalendarPanel key={index} offset={index} />)}
          </div>
        )}
      </CalendarZoom>
      {isInvalid && errorMessage != null && <Text slot="errorMessage" className="able-Calendar-error"><Icon name="danger" /><span>{errorMessage}</span></Text>}
    </MessagesProvider>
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
 * Press the month or the year in the title to zoom out and pick another,
 * then come back down to the days.
 *
 * Arrow keys move by day and week, Page Up and Page Down by month, with
 * Shift by year, Home and End to the edges of the month. The first day of
 * the week, the numerals and the calendar system follow the locale. Days
 * outside `minValue`–`maxValue` dim; days refused by `isDateUnavailable` are
 * struck through but stay reachable, so nobody wonders where they went.
 */
export function Calendar<T extends DateValue, M extends 'single' | 'multiple' = 'single'>({
  visibleMonths = 1,
  availability = 'accent',
  children,
  errorMessage,
  strings,
  className,
  ...rest
}: CalendarProps<T, M>) {
  const count = useMonthCount(visibleMonths);
  return (
    <AriaCalendar {...rest} visibleDuration={{ months: count }} weeksInMonth={6} data-availability={rest.isDateUnavailable ? availability : undefined} className={rx('able-Calendar', className)}>
      {({ isInvalid }) => <Body count={count} isInvalid={isInvalid} errorMessage={errorMessage} strings={strings}>{children}</Body>}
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
  availability = 'accent',
  children,
  errorMessage,
  strings,
  className,
  ...rest
}: RangeCalendarProps<T>) {
  const count = useMonthCount(visibleMonths);
  return (
    <AriaRangeCalendar {...rest} visibleDuration={{ months: count }} weeksInMonth={6} data-availability={rest.isDateUnavailable ? availability : undefined} className={rx('able-Calendar able-RangeCalendar', className)}>
      {({ isInvalid }) => <Body count={count} isInvalid={isInvalid} errorMessage={errorMessage} strings={strings}>{children}</Body>}
    </AriaRangeCalendar>
  );
}
