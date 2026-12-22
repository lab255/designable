'use client';

import {
  createContext, startTransition, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState,
  type KeyboardEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject,
} from 'react';
import {
  Button as AriaButton,
  CalendarCell,
  CalendarGrid as AriaCalendarGrid,
  CalendarGridBody,
  CalendarGridHeader,
  CalendarHeaderCell,
  CalendarStateContext,
  RangeCalendarStateContext,
  useLocale,
  type DateValue,
} from 'react-aria-components';
import {
  DateFormatter, endOfMonth, parseDate, endOfYear, GregorianCalendar, isSameMonth, isSameYear,
  startOfMonth, startOfYear, toCalendar, toCalendarDate, today, type CalendarDate,
} from '@internationalized/date';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { useLiveRegion } from '../live-region/useLiveRegion';
import { useMessages } from '../messages/Messages';
import { cx } from '../shared';

/**
 * The parts a calendar is made of. `Calendar` and `RangeCalendar` arrange
 * them for you; pass your own `children` to arrange them yourself.
 */

/** How far the calendar is zoomed out: the days of a month, the months of a year, or a page of years. */
export type CalendarView = 'days' | 'months' | 'years';

const YEARS = 12;

/** One running number per year, whatever the era. Calendars that only rename Gregorian years use the Gregorian number. */
function yearNumber(date: CalendarDate): number {
  return ['gregory', 'japanese', 'roc', 'buddhist'].includes(date.calendar.identifier)
    ? toCalendar(date, new GregorianCalendar()).year
    : date.year;
}

/** Which page of a view a date is on. */
const pageOf = (view: CalendarView, date: CalendarDate) => (view === 'years' ? Math.floor(yearNumber(date) / YEARS) : yearNumber(date));

function useCalendarParts() {
  const single = useContext(CalendarStateContext);
  const range = useContext(RangeCalendarStateContext);
  const state = single ?? range;
  if (!state) throw new Error('Calendar parts must be inside a Calendar or RangeCalendar.');
  return state;
}

interface Zoom {
  view: CalendarView;
  /** The page shown by the first panel, in the current view's unit. */
  page: number;
  panels: number;
  /** Zoom to a view around a date, keeping that date in the panel it was pressed in. */
  open: (view: CalendarView, date: CalendarDate, offset: number) => void;
  step: (direction: 1 | -1) => void;
  canStep: (direction: 1 | -1) => boolean;
  /** Set when the next grid to render should take focus. */
  takesFocus: RefObject<boolean>;
  /** The same day and month as before the years were opened, in another year. A limit met on the way must not change the month. */
  inYear: (year: CalendarDate) => CalendarDate;
  /** The day the cursor was on when the days were left: Back and Escape return to it. */
  origin: CalendarDate | null;
  /** Back to the days that were showing, wherever the month and year views wandered. Nothing is chosen. */
  back: () => void;
}

const ZoomContext = /* @__PURE__ */ createContext<Zoom | null>(null);

function useZoom(): Zoom {
  const zoom = useContext(ZoomContext);
  if (!zoom) throw new Error('Calendar parts must be inside a Calendar or RangeCalendar.');
  return zoom;
}

/** Remembers the view for the parts beneath it. `Calendar` renders one; you do not need to. */
export function CalendarZoom({ panels, children }: { panels: number; children: ReactNode }) {
  const state = useCalendarParts();
  const { locale } = useLocale();
  const [view, setView] = useState<CalendarView>('days');
  const [stored, setPage] = useState(0);
  const takesFocus = useRef(false);
  const before = useRef<CalendarDate | null>(null);
  const [origin, setOrigin] = useState<CalendarDate | null>(null);
  const [live, announce] = useLiveRegion();

  // The page follows the cursor, and stays put while the cursor is on it.
  const current = pageOf(view, state.focusedDate);
  const page = Math.min(Math.max(stored, current - panels + 1), current);
  if (view !== 'days' && page !== stored) setPage(page);

  const size = view === 'years' ? YEARS : 1;
  const canStep = (direction: 1 | -1, from = page) => {
    const edge = state.focusedDate.add({ years: ((direction > 0 ? from + panels : from - 1) - current) * size });
    const offset = view === 'years' ? yearNumber(edge) % YEARS : 0;
    return direction > 0
      ? !state.maxValue || startOfYear(edge.subtract({ years: offset })).compare(state.maxValue) <= 0
      : !state.minValue || endOfYear(edge.add({ years: size - 1 - offset })).compare(state.minValue) >= 0;
  };

  const open = (next: CalendarView, date: CalendarDate, offset: number) => {
    if (next === 'years') before.current = date;
    if (view === 'days' && next !== 'days') setOrigin(state.focusedDate);
    if (next === 'days') setOrigin(null);
    takesFocus.current = next !== 'days';
    // The day cell with the cursor focuses itself once the calendar says it has focus.
    state.setFocused(next === 'days');
    if (date.compare(state.focusedDate) !== 0) state.setFocusedDate(date);
    setView(next);
    setPage(pageOf(next, date) - offset);
  };

  const zoom: Zoom = {
    view, page, panels, takesFocus, canStep, origin, open,
    inYear: (year) => (before.current ? year.set({ month: before.current.month, day: before.current.day }) : year),
    back: () => open('days', origin ?? state.focusedDate, 0),
    step: (direction) => {
      const target = state.focusedDate.add({ years: direction * size * panels });
      const next = page + direction * panels;
      // The last step there is disables its own button. Leave focus somewhere useful.
      if (!canStep(direction, next)) takesFocus.current = true;
      setPage(next);
      state.setFocusedDate(target);
      announce(pageTitle(view, target, locale, state.timeZone));
    },
  };
  return (
    <ZoomContext.Provider value={zoom}>
      {children}
      {live}
    </ZoomContext.Provider>
  );
}

const format = (date: CalendarDate, locale: string, timeZone: string, options: Intl.DateTimeFormatOptions) =>
  new DateFormatter(locale, { ...options, calendar: date.calendar.identifier, timeZone }).format(date.toDate(timeZone));

/** The years on a date's page, first to last. */
function yearsOf(date: CalendarDate): CalendarDate[] {
  const offset = ((yearNumber(date) % YEARS) + YEARS) % YEARS;
  return Array.from({ length: YEARS }, (_, index) => date.add({ years: index - offset }));
}

function pageTitle(view: CalendarView, date: CalendarDate, locale: string, timeZone: string): string {
  if (view !== 'years') return format(date, locale, timeZone, { year: 'numeric' });
  const years = yearsOf(date);
  return `${format(years[0]!, locale, timeZone, { year: 'numeric' })} – ${format(years[YEARS - 1]!, locale, timeZone, { year: 'numeric' })}`;
}

/** The date a panel stands for in the current view: its month, its year, or a year on its page. */
function usePanelDate(offset: number): CalendarDate {
  const state = useCalendarParts();
  const { view, page } = useZoom();
  if (view === 'days') return state.visibleRange.start.add({ months: offset });
  const pages = page + offset - pageOf(view, state.focusedDate);
  return state.focusedDate.add({ years: pages * (view === 'years' ? YEARS : 1) });
}

export interface CalendarHeaderProps {
  /** Which month this header is for when several are side by side. The first has the previous button, the last the next. */
  offset?: number;
  className?: string;
}

/**
 * Previous, title, next. The month and the year in the title are quiet
 * buttons that zoom out to choose a month or a year, so any date is a few
 * presses away; the month and year views have a Back button, and Escape,
 * that return to the days without choosing anything. Previous and next step
 * by what is shown: a month, a year, or a page of years.
 */
export function CalendarHeader({ offset = 0, className }: CalendarHeaderProps) {
  const state = useCalendarParts();
  const { locale } = useLocale();
  const { view, panels, open, step, canStep } = useZoom();
  const date = usePanelDate(offset);
  const isFirst = offset === 0;
  const isLast = offset === panels - 1;
  const m = useMessages('calendar');

  // The day a header zooms from: the cursor's, if it is in this month.
  const from = view !== 'days' || isSameMonth(date, state.focusedDate) ? null : date;
  // The title keeps room for the longest month, so paging moves neither button.
  const months = Array.from({ length: date.calendar.getMonthsInYear(date) }, (_, index) => format(date.set({ day: 1, month: index + 1 }), locale, state.timeZone, { month: 'short' }));
  const month = (
    <TitleButton key="month" room={months} name={format(date, locale, state.timeZone, { month: 'short' })} action={m.chooseMonth} isDisabled={state.isDisabled} onPress={() => open('months', from ?? state.focusedDate, offset)} />
  );
  const held = (
    <span key="month" className="able-Calendar-zoom able-Calendar-held" aria-hidden="true">
      <span className="able-Calendar-name">
        {format(date, locale, state.timeZone, { month: 'short' })}
        {months.map((other, index) => <span key={index} className="able-Calendar-room">{other}</span>)}
      </span>
    </span>
  );
  const year = (
    <TitleButton key="year" name={format(date, locale, state.timeZone, { year: 'numeric' })} action={m.chooseYear} isDisabled={state.isDisabled} onPress={() => open('years', view === 'days' ? from ?? state.focusedDate : date, offset)} />
  );
  // Japanese, Hungarian and others write the year first.
  const order = new DateFormatter(locale, { year: 'numeric', month: 'long' }).formatToParts(new Date(0)).map((part) => part.type);

  return (
    // Each arrow is a different button in each view. The keys must differ between the two arrows as well: they are siblings.
    <div className={cx('able-Calendar-header', className)}>
      {isFirst && (view === 'days'
        ? <Button key="previous-days" slot="previous" variant="ghost" iconOnly className="able-Calendar-previous"><Icon name="chevron-left" data-flip="" /></Button>
        : <Button key="previous-zoomed" slot={null} variant="ghost" iconOnly className="able-Calendar-previous" aria-label={view === 'months' ? m.previousYear : m.previousYears(YEARS, locale)} isDisabled={!canStep(-1)} onPress={() => step(-1)}><Icon name="chevron-left" data-flip="" /></Button>)}
      <div className="able-Calendar-title" data-view={view}>
        {view === 'years'
          ? <span className="able-Calendar-span">{pageTitle(view, date, locale, state.timeZone)}</span>
          // The months of a year: the year still zooms out, and the month keeps its place as text, so the year does not move under the pointer. The way back is the Back button under them.
          : (order.indexOf('year') < order.indexOf('month') ? [year, view === 'months' ? held : month] : [view === 'months' ? held : month, year])}
      </div>
      {isLast && (view === 'days'
        ? <Button key="next-days" slot="next" variant="ghost" iconOnly className="able-Calendar-next"><Icon name="chevron-right" data-flip="" /></Button>
        : <Button key="next-zoomed" slot={null} variant="ghost" iconOnly className="able-Calendar-next" aria-label={view === 'months' ? m.nextYear : m.nextYears(YEARS, locale)} isDisabled={!canStep(1)} onPress={() => step(1)}><Icon name="chevron-right" data-flip="" /></Button>)}
    </div>
  );
}

/** Set as part of the title, with no chevron and no fill: an outline under the pointer or the keyboard says it can be pressed. */
function TitleButton({ name, action, room = [], isDisabled, onPress }: { name: string; action: (name: string) => string; room?: string[]; isDisabled: boolean; onPress: () => void }) {
  return (
    <AriaButton slot={null} className="able-Calendar-zoom" aria-label={action(name)} isDisabled={isDisabled} onPress={onPress}>
      <span className="able-Calendar-name">
        {name}
        {room.map((other, index) => <span key={index} className="able-Calendar-room" aria-hidden="true">{other}</span>)}
      </span>
    </AriaButton>
  );
}

export interface CalendarGridProps {
  /** Months after the first visible one. */
  offset?: number;
  className?: string;
}

/** The days of one month. Always six weeks tall, so paging never changes the calendar's height. */
export function CalendarGrid({ offset = 0, className }: CalendarGridProps) {
  return (
    <div className={cx('able-Calendar-frame', className)}>
      <AriaCalendarGrid
        offset={{ months: offset }}
        weekdayStyle="short"
        className="able-Calendar-grid"
        // Let the next field receive focus before repainting six weeks of days.
        render={({ onBlur, ...props }) => (
          <table {...props} onBlur={(event) => {
            if (event.relatedTarget?.getAttribute('role') === 'combobox') startTransition(() => onBlur?.(event));
            else onBlur?.(event);
          }} />
        )}
      >
        <CalendarGridHeader>{(day) => <CalendarHeaderCell className="able-Calendar-weekday">{day}</CalendarHeaderCell>}</CalendarGridHeader>
        <CalendarGridBody>
          {(date) => <DayCell date={date} offset={offset} />}
        </CalendarGridBody>
      </AriaCalendarGrid>
    </div>
  );
}

/**
 * React Aria does not call a disabled day selected, to the eye or to a screen
 * reader, so a calendar that is switched off would hide its own value. This
 * says it in the day's name and on its grid cell as well as showing it.
 */
function DayCell({ date, offset }: { date: CalendarDate; offset: number }) {
  const state = useCalendarParts();
  const m = useMessages('calendar');
  const cell = useRef<HTMLTableCellElement>(null);
  const isShown = isSameMonth(date, state.visibleRange.start.add({ months: offset }));
  const held = isShown && state.isCellDisabled(date) ? heldAs(state.value, date) : null;
  // A day of the month before or after, shown only to square off the grid: the same day is read in its own month.
  const isGhost = !isShown;
  // The grid cell takes no props of ours. React Aria leaves this attribute off a disabled day, so nothing overwrites it.
  useLayoutEffect(() => {
    const element = cell.current;
    if (!held || !element) return;
    element.setAttribute('aria-selected', 'true');
    return () => element.removeAttribute('aria-selected');
  }, [held]);
  return (
    <CalendarCell
      ref={cell}
      date={date}
      className="able-Calendar-cell"
      // The date rides on the element, so a modifier press can tell which day it landed on.
      render={(props) => <div {...props} data-date={date.toString()} aria-label={held ? m.selected(props['aria-label'] ?? '') : props['aria-label']} aria-hidden={isGhost || undefined} />}
    >
      {({ formattedDate }) => <span className="able-Calendar-day" data-held={held ?? undefined}>{formattedDate}</span>}
    </CalendarCell>
  );
}

interface ZoomItem {
  date: CalendarDate;
  text: string;
  name: string;
  isCursor: boolean;
  isCurrent: boolean;
  isSelected: boolean;
  isDisabled: boolean;
}

/** Whether the calendar's value touches the days between two dates. */
function touches(value: unknown, first: CalendarDate, last: CalendarDate): boolean {
  if (!value) return false;
  if (Array.isArray(value)) return value.some((one) => touches(one, first, last));
  if (typeof value === 'object' && 'start' in value) {
    const { start, end } = value as { start: DateValue | null; end: DateValue | null };
    return !!start && !!end && toCalendarDate(start).compare(last) <= 0 && toCalendarDate(end).compare(first) >= 0;
  }
  const date = toCalendarDate(value as DateValue);
  return date.compare(first) >= 0 && date.compare(last) <= 0;
}

/** Where a day sits in the calendar's value: an end (or the only day), or between the ends. */
function heldAs(value: unknown, date: CalendarDate): 'end' | 'middle' | null {
  if (!touches(value, date, date)) return null;
  if (typeof value !== 'object' || value === null || !('start' in value)) return 'end';
  const { start, end } = value as { start: DateValue; end: DateValue };
  return [start, end].some((edge) => toCalendarDate(edge).compare(date) === 0) ? 'end' : 'middle';
}

const COLUMNS = 3;

/** Twelve or so large targets with one tab stop: arrow keys move, Enter chooses, Escape goes back to the days. */
function ZoomGrid({ label, items, unit, page, isFirst, onMove, onPick, className }: {
  label: string;
  /** The first panel holds the Back button; the others keep its room, so the grids line up. */
  isFirst: boolean;
  items: ZoomItem[];
  /** What an arrow key moves by. */
  unit: 'months' | 'years';
  /** What Page Up and Page Down move by. */
  page: { years: number };
  onMove: (date: CalendarDate) => void;
  onPick: (date: CalendarDate) => void;
  className?: string;
}) {
  const state = useCalendarParts();
  const { takesFocus, back } = useZoom();
  const { direction } = useLocale();
  const cursor = useRef<HTMLButtonElement>(null);
  const index = items.findIndex((item) => item.isCursor);

  useEffect(() => {
    if (!takesFocus.current || !cursor.current) return;
    takesFocus.current = false;
    cursor.current.focus();
  });

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || index < 0) return;
    const forward = direction === 'rtl' ? -1 : 1;
    // Past the edge of this grid the cursor carries on into the next page.
    const by = (count: number) => items[index]!.date.add({ [unit]: count });
    const target: Record<string, () => CalendarDate> = {
      ArrowRight: () => by(forward), ArrowLeft: () => by(-forward),
      ArrowDown: () => by(COLUMNS), ArrowUp: () => by(-COLUMNS),
      Home: () => items[0]!.date, End: () => items[items.length - 1]!.date,
      PageDown: () => items[index]!.date.add(page), PageUp: () => items[index]!.date.subtract(page),
    };
    if (event.key === 'Escape') {
      event.preventDefault();
      // Back to the days, not out of the popover the calendar may be in.
      event.stopPropagation();
      back();
    } else if (target[event.key]) {
      event.preventDefault();
      event.stopPropagation();
      takesFocus.current = true;
      onMove(target[event.key]!());
    }
  };

  const rows = Array.from({ length: Math.ceil(items.length / COLUMNS) }, (_, row) => items.slice(row * COLUMNS, (row + 1) * COLUMNS));
  return (
    <div className={cx('able-Calendar-frame able-Calendar-zoomFrame', className)}>
      {/* Where the weekday names are in the days: the way back, so it is the first thing under the title. */}
      <div className="able-Calendar-backRow">{isFirst && <BackButton />}</div>
      <div role="grid" aria-label={label} className="able-Calendar-zoomGrid" onKeyDown={onKeyDown}>
        {rows.map((row, number) => (
          <div key={number} role="row" className="able-Calendar-zoomRow">
            {row.map((item, column) => (
              <div key={column} role="gridcell" aria-selected={item.isSelected}>
                <button
                  ref={item.isCursor ? cursor : undefined}
                  type="button"
                  className="able-Calendar-zoomCell"
                  tabIndex={item.isCursor ? 0 : -1}
                  aria-label={item.name}
                  aria-current={item.isCurrent ? 'date' : undefined}
                  disabled={item.isDisabled}
                  data-selected={item.isSelected || undefined}
                  data-today={item.isCurrent || undefined}
                  onClick={() => onPick(item.date)}
                >
                  {item.text}
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function useZoomItems(dates: CalendarDate[], unit: 'month' | 'year', text: Intl.DateTimeFormatOptions, name: Intl.DateTimeFormatOptions): ZoomItem[] {
  const state = useCalendarParts();
  const { locale } = useLocale();
  const calendar = state.focusedDate.calendar;
  const now = useMemo(() => toCalendar(today(state.timeZone), calendar), [state.timeZone, calendar]);
  const same = unit === 'month' ? isSameMonth : isSameYear;
  const value = 'highlightedRange' in state && state.anchorDate ? null : state.value;
  return dates.map((date) => {
    const first = unit === 'month' ? startOfMonth(date) : startOfYear(date);
    const last = unit === 'month' ? endOfMonth(date) : endOfYear(date);
    return {
      date,
      text: format(date, locale, state.timeZone, text),
      name: format(date, locale, state.timeZone, name),
      isCursor: same(date, state.focusedDate),
      isCurrent: same(date, now),
      isSelected: touches(value, first, last),
      isDisabled: state.isDisabled || (!!state.minValue && last.compare(state.minValue) < 0) || (!!state.maxValue && first.compare(state.maxValue) > 0),
    };
  });
}

/** Leaves the month or year view for the days that were showing when it opened. Escape does the same. */
function BackButton() {
  const state = useCalendarParts();
  const { locale } = useLocale();
  const { view, origin, back } = useZoom();
  const m = useMessages('calendar');
  const to = origin ?? state.focusedDate;
  // A month or year grid placed beside the days by hand has no way back to give: the days are already there.
  if (view === 'days') return null;
  return (
    <AriaButton slot={null} className="able-Calendar-back" isDisabled={state.isDisabled} onPress={back}>
      <Icon name="chevron-left" data-flip="" />
      <span>{m.backToDays(format(to, locale, state.timeZone, { month: 'short', year: 'numeric' }))}</span>
    </AriaButton>
  );
}

/** The months of a year. Choosing one shows its days; the day of the month is kept. */
export function MonthGrid({ offset = 0, className }: CalendarGridProps) {
  const state = useCalendarParts();
  const { locale } = useLocale();
  const { open } = useZoom();
  const m = useMessages('calendar');
  const date = usePanelDate(offset);
  const count = date.calendar.getMonthsInYear(date);
  const dates = Array.from({ length: count }, (_, index) => date.set({ month: index + 1 }));
  return (
    <ZoomGrid
      label={m.months(format(date, locale, state.timeZone, { year: 'numeric' }))}
      items={useZoomItems(dates, 'month', { month: 'short' }, { month: 'short', year: 'numeric' })}
      unit="months"
      page={{ years: 1 }}
      isFirst={offset === 0}
      onMove={(next) => state.setFocusedDate(next)}
      onPick={(next) => open('days', next, 0)}
      className={className}
    />
  );
}

/** Twelve years. Choosing one shows its months; the month and the day are kept. */
export function YearGrid({ offset = 0, className }: CalendarGridProps) {
  const state = useCalendarParts();
  const { locale } = useLocale();
  const { open, inYear } = useZoom();
  const m = useMessages('calendar');
  const date = usePanelDate(offset);
  return (
    <ZoomGrid
      label={m.years(pageTitle('years', date, locale, state.timeZone))}
      items={useZoomItems(yearsOf(date), 'year', { year: 'numeric' }, { year: 'numeric' })}
      unit="years"
      page={{ years: YEARS }}
      isFirst={offset === 0}
      onMove={(next) => state.setFocusedDate(next)}
      onPick={(next) => open('months', inYear(next), offset)}
      className={className}
    />
  );
}

/** A header and the grid for the current view: one month's worth of calendar. */
export function CalendarPanel({ offset = 0 }: { offset?: number }) {
  const { view, back } = useZoom();
  const Grid = { days: CalendarGrid, months: MonthGrid, years: YearGrid }[view];
  return (
    <div
      className="able-Calendar-month"
      // Escape from anywhere in a month or year view, the title included, goes back to the days rather than out of a popover.
      onKeyDown={view === 'days' ? undefined : (event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        back();
      }}
    >
      <CalendarHeader offset={offset} />
      <Grid offset={offset} />
    </div>
  );
}

/**
 * Shift and click stretches a range from its anchor; Ctrl or Cmd and click
 * starts a new one. `RangeCalendar` renders this when `modifierSelection` is
 * on. Plain presses pass straight through to React Aria.
 */
export function ModifierSelection({ children }: { children: ReactNode }) {
  const single = useContext(CalendarStateContext);
  const range = useContext(RangeCalendarStateContext);
  // The day the current range was started from, kept after it is finished so Shift can stretch it again.
  const anchor = useRef<CalendarDate | null>(null);
  useEffect(() => {
    if (range?.anchorDate) anchor.current = toCalendarDate(range.anchorDate);
  }, [range?.anchorDate]);
  if (!range || single) return <>{children}</>;

  const dayAt = (target: EventTarget | null): CalendarDate | null => {
    const cell = (target as Element | null)?.closest?.('.able-Calendar-cell[data-date]');
    if (!cell || cell.hasAttribute('data-disabled') || cell.hasAttribute('data-unavailable')) return null;
    return parseDate(cell.getAttribute('data-date')!);
  };
  const modifier = (event: { shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; altKey: boolean }) =>
    event.altKey ? null : event.shiftKey ? 'extend' : event.ctrlKey || event.metaKey ? 'restart' : null;

  const onPointerDown = (event: ReactPointerEvent) => {
    const kind = modifier(event);
    const date = kind && event.button === 0 ? dayAt(event.target) : null;
    if (!kind || !date) return;
    // React Aria never sees this press: it would start or finish a range of its own.
    event.preventDefault();
    event.stopPropagation();
    if (range.isReadOnly || range.isDisabled) return;
    const from = range.anchorDate ? toCalendarDate(range.anchorDate) : anchor.current ?? (range.value ? toCalendarDate(range.value.start) : null);
    range.setFocusedDate(date);
    if (kind === 'restart' || !from) {
      anchor.current = date;
      range.setAnchorDate(date);
      return;
    }
    const [start, end] = from.compare(date) <= 0 ? [from, date] : [date, from];
    range.setAnchorDate(null);
    range.setValue({ start, end });
  };
  // The click that follows the press is React Aria's too.
  const swallow = (event: ReactMouseEvent) => {
    if (modifier(event) && dayAt(event.target)) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  return <div className="able-Calendar-modifiers" onPointerDownCapture={onPointerDown} onMouseDownCapture={swallow} onClickCapture={swallow}>{children}</div>;
}
