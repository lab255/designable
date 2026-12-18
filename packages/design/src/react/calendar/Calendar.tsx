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
import { CalendarPanel, CalendarZoom, ModifierSelection } from './parts';
import { useMediaQuery } from './useMediaQuery';

interface CalendarLook {
  /**
   * How many months to show side by side. Falls back to one when the window
   * is too narrow for them.
   */
  visibleMonths?: 1 | 2 | 3;
  /**
   * How days that can be chosen stand out when `isDateUnavailable` says some
   * cannot. `accent`, the default, sets each free day on a tile of the accent
   * tint, in a heavier weight, so the free days are found at a glance. `text`
   * marks only the figures: heavier, in the accent, and underlined; `plain` leaves them as they are, for when nearly
   * every day is free. Days that are taken are struck through either way.
   */
  availability?: 'accent' | 'text' | 'plain';
  /**
   * The days of the months before and after, which square off the first and
   * last weeks. `shown` sets them faintly, so every month is the same full
   * block; they cannot be chosen and are not read out, since each day is
   * read in its own month. `auto`, the default, shows them when several
   * months stand side by side, so a month of five weeks does not look shorter
   * than its neighbour of six.
   */
  outsideDays?: 'auto' | 'shown' | 'hidden';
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
    CalendarLook {
  /**
   * Desktop shortcuts for the pointer, off by default: Shift and click
   * stretches the range from its anchor (the day it was started from) to the
   * day clicked; Ctrl or Cmd and click starts a new range there, whatever is
   * half done. Plain clicks, dragging and the keyboard work as always.
   */
  modifierSelection?: boolean;
}

/** What both calendars have in common: the panels, or the caller's own arrangement, and the message. */
function Body({ count, isInvalid, errorMessage, strings, modifiers = false, children }: { count: number; isInvalid: boolean; errorMessage: ReactNode; strings?: Strings<'calendar'>; modifiers?: boolean; children?: ReactNode }) {
  const months = (
    <div className="able-Calendar-months">
      {Array.from({ length: count }, (_, index) => <CalendarPanel key={index} offset={index} />)}
    </div>
  );
  return (
    <MessagesProvider messages={strings && { calendar: strings }}>
      <CalendarZoom panels={count}>
        {modifiers ? <ModifierSelection>{children ?? months}</ModifierSelection> : children ?? months}
      </CalendarZoom>
      {isInvalid && errorMessage != null && <Text slot="errorMessage" className="able-Calendar-error"><Icon name="danger" /><span>{errorMessage}</span></Text>}
    </MessagesProvider>
  );
}

const showsOutside = (outsideDays: CalendarLook['outsideDays'], count: number) => (outsideDays === 'shown' || (outsideDays === 'auto' && count > 1) ? 'shown' : undefined);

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
  outsideDays = 'auto',
  children,
  errorMessage,
  strings,
  className,
  ...rest
}: CalendarProps<T, M>) {
  const count = useMonthCount(visibleMonths);
  return (
    <AriaCalendar {...rest} visibleDuration={{ months: count }} weeksInMonth={6} data-availability={rest.isDateUnavailable ? availability : undefined} data-outside-days={showsOutside(outsideDays, count)} className={rx('able-Calendar', className)}>
      {({ isInvalid }) => <Body count={count} isInvalid={isInvalid} errorMessage={errorMessage} strings={strings}>{children}</Body>}
    </AriaCalendar>
  );
}

/**
 * A calendar that selects a run of days: press the first, then the last, or
 * drag across them. Dragging is a shortcut, never a requirement. With the
 * keyboard, Enter starts the range, the arrow keys stretch it, Enter ends
 * it and Escape gives up. `modifierSelection` adds Shift and Ctrl or Cmd
 * clicks for people used to them from desktop lists.
 */
export function RangeCalendar<T extends DateValue>({
  visibleMonths = 1,
  availability = 'accent',
  outsideDays = 'auto',
  modifierSelection = false,
  children,
  errorMessage,
  strings,
  className,
  ...rest
}: RangeCalendarProps<T>) {
  const count = useMonthCount(visibleMonths);
  return (
    <AriaRangeCalendar {...rest} visibleDuration={{ months: count }} weeksInMonth={6} data-availability={rest.isDateUnavailable ? availability : undefined} data-outside-days={showsOutside(outsideDays, count)} className={rx('able-Calendar able-RangeCalendar', className)}>
      {({ isInvalid }) => <Body count={count} isInvalid={isInvalid} errorMessage={errorMessage} strings={strings} modifiers={modifierSelection}>{children}</Body>}
    </AriaRangeCalendar>
  );
}
