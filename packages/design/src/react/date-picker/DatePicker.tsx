'use client';

import { startTransition, useContext, useEffect, useId, useLayoutEffect, useMemo, useOptimistic, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import {
  Button as AriaButton,
  DatePicker as AriaDatePicker,
  DatePickerStateContext,
  DateRangePicker as AriaDateRangePicker,
  DateRangePickerStateContext,
  Dialog as AriaDialog,
  Collection,
  ComboBoxStateContext,
  ListStateContext,
  PopoverContext,
  useSlottedContext,
  ListLayout,
  Virtualizer,
  useLocale,
  type DatePickerProps as AriaDatePickerProps,
  type DateRangePickerProps as AriaDateRangePickerProps,
  type DateValue,
  type TimeValue,
} from 'react-aria-components';
import {
  DateFormatter, endOfMonth, getLocalTimeZone, isEqualDay, now as nowIn, startOfMonth, startOfWeek, toCalendarDateTime, today, toZoned,
  type CalendarDate, type ZonedDateTime,
} from '@internationalized/date';
import { DismissButton, Overlay, usePopover } from 'react-aria';
import { useMergedRef } from '../useMergedRef';
import { useKitScope } from '../provider/DesignProvider';
import { useOverlayContainer } from '../provider/OverlayContainer';
import { Button } from '../button/Button';
import { Calendar, RangeCalendar, type CalendarProps } from '../calendar/Calendar';
import { ComboBox } from '../combobox/ComboBox';
import { TimeField } from '../date-field/DateField';
import { DateSegments } from '../date-field/DateSegments';
import { FieldControl, FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { ListBoxItem } from '../listbox/ListBox';
import { useLiveRegion } from '../live-region/useLiveRegion';
import type { MessageCatalogue, Strings } from '../messages/catalogue';
import { MessagesProvider, useMessages } from '../messages/Messages';
import { Popover } from '../popover/Popover';
import { rx, type Size } from '../shared';
import { DateTextInput } from './DateTextInput';
import { PresetList } from './PresetList';
import { describeRange, resolveRange, type DateRangeValue, type RelativeRange } from './range';
import { fitIso, readIso } from './pasteIso';
import { allTimeZones, describeZone, fold, prepareZoneIndex, searchZones, zoneEntry, zonePlaces, type ZoneEntry } from './timeZone';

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

/** A date as it would be said: "Wednesday 18 March 2026 at 22:30, Tokyo time, GMT+9". */
function spoken(value: DateValue, locale: string, m: MessageCatalogue['datePicker']): string {
  const zoned = 'timeZone' in value ? (value as ZonedDateTime) : null;
  const hasTime = 'hour' in value;
  const text = new DateFormatter(locale, {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    ...(hasTime ? { hour: 'numeric', minute: '2-digit' } : {}),
    timeZone: zoned?.timeZone ?? 'UTC',
  }).format(zoned ? zoned.toDate() : (hasTime ? toCalendarDateTime(value) : value).toDate('UTC'));
  return zoned ? `${text}, ${describeZone(zoned.timeZone, zoned, locale, m).name}` : text;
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
  /**
   * Read an ISO 8601 date or date-time pasted into the field, such as
   * `2026-03-18T04:30:00Z` from an API or a spreadsheet, and use it at once.
   * A moment with an offset or a zone is moved to this field's zone first; a
   * date alone keeps the time of day. What it became is announced. Anything
   * else pastes as usual. On by default with `entry="text"`; set it to use it
   * with the segmented field.
   */
  parsePaste?: boolean;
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

const INITIAL_ZONES = 8;
const ZONE_PAGE = 50;

/**
 * The zone, as a ComboBox: type a city, a country, an abbreviation or an
 * offset ("lisbon", "japan", "pst", "+5:30"). The words are worked out once
 * when the picker first opens, so a keystroke only compares strings. The text
 * echoes at once; the list follows in the next idle moment and gives way to
 * the next key. Only rows in and near the viewport are drawn.
 *
 * The clear button, or selecting the text and deleting it, empties the field
 * to type afresh; the zone stays until another is chosen. Leaving the field
 * takes the best match, as Tab does. Text that matches no zone stays as typed
 * and says so; leaving it empty puts the zone's name back.
 */
function ZonePicker({ zones, zone, size, onZone }: { zones: boolean | string[]; zone: string; size?: Size; onZone: (zone: string) => void }) {
  const state = useContext(DatePickerStateContext)!;
  const { locale } = useLocale();
  const m = useMessages('datePicker');
  const { ready, entries, chosen, build } = useZoneIndex(zones, zone, state.value ? state.value.toDate(zone) : null, locale);
  // The field's text is held here: typing never reverts it, and a choice writes the chosen name.
  const [text, setText] = useState<string | null>(null);
  const shown = text ?? chosen.label;
  const selecting = useRef(false);
  const [unmatched, setUnmatched] = useState(false);
  // Keep the browsing order stable across searches. React Aria builds a
  // collection even for virtual rows, so only hand it the best 50 matches.
  const all = useMemo(() => {
    const first = [zone, getLocalTimeZone(), 'UTC'];
    const lead = first.map((id) => entries.find((entry) => entry.id === id)).filter((entry, at, all): entry is ZoneEntry => !!entry && all.indexOf(entry) === at);
    return [...lead, ...entries.filter((entry) => !lead.includes(entry))];
  }, [entries, zone]);
  // Register more options as they come into view. This also keeps the
  // first character from having to unregister hundreds of hidden rows.
  const [limit, setLimit] = useState(INITIAL_ZONES);
  const page = useMemo(() => limit < all.length ? all.slice(0, limit) : all, [all, limit]);
  const query = shown === chosen.label ? '' : shown.trim();
  const browsing = !query;
  const items = useMemo(() => query ? searchZones(entries, query).slice(0, ZONE_PAGE) : page, [entries, page, query]);
  const options = useMemo(() => <Collection items={items}>{zoneOption}</Collection>, [items]);
  const choose = (id: string) => {
    setText(null);
    setUnmatched(false);
    onZone(id);
  };
  // Leaving the field: empty puts the name back, a partial name takes the best match, and text that
  // names no zone stays, marked, so it can be corrected rather than lost.
  const settle = (text: string) => {
    if (text === chosen.label || !text.trim()) {
      setText(null);
      setUnmatched(false);
      return;
    }
    // A blur can close the whole picker. Resolve ambiguous text here while
    // the field still exists. Exact city names need no additional indexing.
    const query = fold(text);
    const exact = entries.find(entry => entry.place === query);
    const best = exact ?? searchZones(ready ? entries : build.finish(), text)[0];
    if (best) choose(best.id);
    else {
      setText(text);
      setUnmatched(true);
    }
  };
  return (
    <Virtualizer layout={ListLayout}>
      <ComboBox
        label={m.timeZone}
        description={m.zoneHint}
        errorMessage={unmatched ? m.noZone(shown.trim()) : undefined}
        isInvalid={unmatched}
        size={size}
        className="able-DatePicker-zonePicker"
        popover={ZonePopover}
        // Capture scrolling from the portalled list, including keyboard paging.
        // The initial size estimate alone must never request another page.
        render={(props) => (
          <div {...props} onScrollCapture={({ target }) => {
            if (!browsing || limit >= all.length || !(target instanceof HTMLElement) || target.role !== 'listbox') return;
            const { scrollTop, scrollHeight, clientHeight } = target;
            if (scrollTop > 1 && scrollHeight - scrollTop <= clientHeight * 1.5) setLimit(limit + ZONE_PAGE);
          }} />
        )}
        data-empty={shown === '' || undefined}
        items={items}
        value={zone}
        inputValue={shown}
        allowsCustomValue
        // Typed text that matches nothing keeps the list open to say so.
        allowsEmptyCollection
        menuTrigger="focus"
        noMatchesState={m.noZone}
        isLoading={!ready && items.length === 0}
        onInputChange={(next) => {
          setText(next);
          setUnmatched(false);
        }}
        // React Aria ignores focus restored by the list while typing.
        onFocus={(event) => {
          selecting.current = true;
          (event.target as HTMLInputElement).select();
        }}
        renderInput={(props) => <ZoneInput {...props} selecting={selecting} settle={settle} />}
        onBlur={(event) => settle(event.target.value)}
        onChange={(key) => key != null && choose(String(key))}
        suffix={
          // Always laid out, shown only when there is text, so the field never changes width.
          <AriaButton
            className="able-Field-button able-DatePicker-zoneClear"
            aria-label={m.clearZone}
            data-react-aria-top-layer=""
            preventFocusOnPress
            excludeFromTabOrder
            isDisabled={shown === ''}
            onPress={(event) => {
              setText('');
              setUnmatched(false);
              event.target.closest('.able-Field-control')?.querySelector('input')?.focus();
            }}
          >
            <Icon name="close" />
          </AriaButton>
        }
      >
        {options}
      </ComboBox>
    </Virtualizer>
  );
}

// Warm up the first page while the calendar is idle. Keep the popup in
// React Aria's overlay tree, inert and invisible until the field opens.
interface ZonePopoverProps {
  children: ReactNode;
  'data-size': Size;
  offset: number;
}

function ZonePopover({ children, ...props }: ZonePopoverProps) {
  const state = useContext(ComboBoxStateContext);
  const [warm, setWarm] = useState(false);
  const building = !state;
  useEffect(() => {
    if (building) return;
    const prepare = () => startTransition(() => setWarm(true));
    if (typeof requestIdleCallback === 'function') {
      const id = requestIdleCallback(prepare);
      return () => cancelIdleCallback(id);
    }
    const id = requestAnimationFrame(prepare);
    return () => cancelAnimationFrame(id);
  }, [building]);
  // The collection builder visits these children without a ComboBox state.
  if (!state) return children;
  if (!warm && !state.isOpen) return null;
  return <ZoneOverlay {...props}>{children}</ZoneOverlay>;
}

function ZoneOverlay({ children, offset, ...rest }: ZonePopoverProps) {
  const state = useContext(ComboBoxStateContext)!;
  const context = useSlottedContext(PopoverContext)!;
  const overlay = useOverlayContainer();
  const popoverRef = useRef<HTMLDivElement>(null);
  const ref = useMergedRef(popoverRef, context.ref);
  const { popoverProps, placement } = usePopover({
    triggerRef: context.triggerRef!, scrollRef: context.scrollRef, popoverRef,
    placement: context.placement, isNonModal: true, offset,
  }, state);
  // The overlay is portalled. Measure the trigger while the list is still
  // hidden so the virtualizer lays rows out at their final width.
  const trigger = context.triggerRef;
  useLayoutEffect(() => {
    const element = trigger?.current;
    const popup = popoverRef.current;
    if (!element || !popup) return;
    const measure = () => popup.style.setProperty('--trigger-width', element.getBoundingClientRect().width + 'px');
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [trigger]);
  // React Aria freezes the last visible collection on close. Before the
  // first open, use the registered collection to lay out an actual page.
  const list = state.isOpen ? state : { ...state, collection: state.selectionManager.collection };
  // The outer date dialog would otherwise mark each option inert while
  // the list is prepared. Control visibility on the popup as a whole.
  return (
    <Overlay portalContainer={overlay.UNSTABLE_portalContainer} restoreFocus={false}>
      <div
        {...useKitScope()}
        {...rest}
        {...popoverProps}
        ref={ref}
        className="able-Popover able-DatePicker-zonePopover"
        style={{
          ...popoverProps.style,
          zIndex: 'var(--able-layer-overlay)',
          ...(!state.isOpen && { position: 'fixed', top: 0, left: 0, visibility: 'hidden' }),
        }}
        data-trigger="ComboBox"
        data-placement={placement ?? undefined}
        data-react-aria-top-layer={!state.isOpen ? '' : undefined}
        aria-hidden={!state.isOpen || undefined}
        inert={!state.isOpen}
      >
        <ListStateContext.Provider value={list}>{children}</ListStateContext.Provider>
        {state.isOpen && <DismissButton onDismiss={state.close} />}
      </div>
    </Overlay>
  );
}

// Only the native field echoes each edit synchronously. Rebuilding React
// Aria’s collection is interruptible, even when the next key arrives first.
function ZoneInput({ value, onChange, onKeyDown, onMouseDown, onMouseUp, settle, selecting, ...props }: ComponentPropsWithRef<'input'> & {
  settle: (text: string) => void;
  selecting: { current: boolean };
}) {
  const state = useContext(ComboBoxStateContext);
  const [draft, echo] = useOptimistic(value);
  return (
    <input
      {...props}
      value={draft}
      onMouseDown={(event) => {
        selecting.current = false;
        onMouseDown?.(event);
      }}
      onMouseUp={(event) => {
        onMouseUp?.(event);
        if (selecting.current) {
          event.preventDefault();
          event.currentTarget.select();
          selecting.current = false;
        }
      }}
      onChange={(event) => {
        const next = event.currentTarget.value;
        startTransition(() => {
          echo(next);
          onChange?.(event);
        });
      }}
      onKeyDown={(event) => {
        selecting.current = false;
        // Never accept the previous query's highlighted row.
        if (draft !== value && !event.nativeEvent.isComposing) {
          if (event.key === 'Tab') return;
          if (event.key === 'Enter') {
            event.preventDefault();
            settle(event.currentTarget.value);
            state?.close();
            return;
          }
        }
        onKeyDown?.(event);
      }}
    />
  );
}

function zoneOption(item: ZoneEntry) {
  return <ListBoxItem id={item.id} textValue={item.label} description={item.country || item.region || undefined} className="able-DatePicker-zoneOption">{item.label}</ListBoxItem>;
}

/** Search places immediately. Build offsets, localised names and abbreviations
 * in short tasks, including while the field has focus. */
function useZoneIndex(zones: boolean | string[], zone: string, at: Date | null, locale: string) {
  const [opened] = useState(() => new Date());
  const day = (at ?? opened).toISOString().slice(0, 10);
  const names = Array.isArray(zones) ? zones.join(',') : null;
  const ids = useMemo(() => names === null ? allTimeZones() : names ? names.split(',') : [], [names]);
  const build = useMemo(() => prepareZoneIndex(ids, at ?? opened, locale), [ids, day, locale]);
  const [index, setIndex] = useState(() => ({ ids, locale, entries: build.result() }));
  const current = build.result();
  // Keep the previous day's labels while the offsets refresh. Never reuse
  // entries from another language or another set of allowed zones.
  const entries = current ?? (index.ids === ids && index.locale === locale ? index.entries : null);
  const chosen = useMemo(() => entries?.find(entry => entry.id === zone) ?? zoneEntry(zone, at ?? opened, locale), [entries, zone, day, locale]);
  const places = useMemo(() => entries ?? zonePlaces(ids).map(entry => entry.id === zone ? chosen : entry), [entries, ids, chosen, zone]);
  useEffect(() => {
    if (current) {
      if (index.entries !== current) setIndex({ ids, locale, entries: current });
      return;
    }
    // Yield between chunks without the delay browsers impose on nested timers.
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      const until = performance.now() + 6;
      do {
        if (build.step()) return setIndex({ ids, locale, entries: build.result() });
      } while (performance.now() < until);
      port2.postMessage(null);
    };
    port2.postMessage(null);
    return () => {
      port1.close();
      port2.close();
    };
  }, [build, current, index.entries, ids, locale]);
  return { ready: !!current, entries: places, chosen, build };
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
  entry = 'segments', placeholder, timeZone, timeZones, name, autoComplete, autoFocus, strings, parsePaste,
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
  const readsPaste = parsePaste ?? isText;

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
        /** Uses pasted ISO 8601 text, if that is what it is. Returns whether it was. */
        const paste = (text: string): boolean => {
          if (!readsPaste || rest.isDisabled || rest.isReadOnly) return false;
          const reading = readIso(text);
          if (!reading) return false;
          const value = fitIso(reading, { hasTime: state.hasTime, timeZone: hasZone ? zone : undefined, current: state.value as DateValue | null });
          state.setValue(value as never);
          state.commitValidation();
          announce(m.pasted(text.trim(), spoken(value, locale, m)));
          return true;
        };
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
              <FieldControl
                className="able-DatePicker-control"
                // Segments take one digit at a time; a whole date pasted on any of them goes to the picker.
                onPasteCapture={readsPaste && !isText ? (event) => { if (paste(event.clipboardData.getData('text'))) { event.preventDefault(); event.stopPropagation(); } } : undefined}
              >
                {isText
                  ? (
                    <DateTextInput
                      name={name} placeholder={placeholder} autoFocus={autoFocus} aria-label={rest['aria-label']}
                      describedBy={hasZone ? `${id}-zone` : undefined}
                      isRequired={rest.isRequired} isDisabled={rest.isDisabled} isReadOnly={rest.isReadOnly} isInvalid={problem != null || rest.isInvalid}
                      minValue={rest.minValue} maxValue={rest.maxValue} timeZone={hasZone ? zone : undefined}
                      onProblem={setProblem}
                      onPaste={paste}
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
