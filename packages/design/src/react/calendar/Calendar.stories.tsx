'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { isWeekend, parseDate, type CalendarDate } from '@internationalized/date';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Inline, Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { I18nProvider } from '../inputs';
import { Calendar, RangeCalendar } from './Calendar';
import { CalendarGrid, CalendarHeader, MonthGrid } from './parts';

const meta = {
  title: 'Components/Calendar',
  component: Calendar,
  subcomponents: { RangeCalendar },
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj;

const march = parseDate('2026-03-18');

/** The month and the year in the title are quiet text buttons: an outline appears under the pointer or with focus. */
export const Default: Story = {
  render: () => <Calendar aria-label="Delivery day" defaultValue={march} />,
};

/**
 * Journey: open the months by accident, wander, and come back. Back (or
 * Escape) returns to the days that were showing, March, with nothing chosen;
 * picking a month still drills down to its days.
 */
export const BackFromMonths: Story = {
  tags: ['!autodocs'],
  render: () => <I18nProvider locale="en-GB"><Calendar aria-label="Delivery day" defaultValue={march} onChange={picked} /></I18nProvider>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    picked.mockClear();
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Mar, choose a month' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Mar 2026' })).toHaveFocus());
    // Wander: two months on, then a year on.
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{PageDown}');
    await waitFor(() => expect(canvas.getByRole('button', { name: 'May 2027' })).toHaveFocus());
    await userEvent.click(canvas.getByRole('button', { name: 'Back to Mar 2026' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: /18 March 2026 selected/ })).toHaveFocus());
    await expect(canvas.getByRole('button', { name: 'Mar, choose a month' })).toBeVisible();
    await expect(picked).not.toHaveBeenCalled();
    // Escape does the same from the years.
    await userEvent.click(canvas.getByRole('button', { name: '2026, choose a year' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: '2026' })).toHaveFocus());
    await userEvent.keyboard('{ArrowUp}{Escape}');
    await waitFor(() => expect(canvas.getByRole('button', { name: /18 March 2026 selected/ })).toHaveFocus());
    await oneOfEach(canvasElement);
    // Picking still drills down: a month, then its days.
    await userEvent.click(canvas.getByRole('button', { name: 'Mar, choose a month' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'Jun 2026' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Jun, choose a month' })).toBeVisible());
    await expect(picked).not.toHaveBeenCalled();
  },
};

const picked = fn();

const taken = (date: { day: number } & Parameters<typeof isWeekend>[0]) => isWeekend(date, 'en-GB') || [12, 17, 25].includes(date.day);
const bookable = { defaultFocusedValue: march, minValue: parseDate('2026-03-05'), maxValue: parseDate('2026-04-10'), isDateUnavailable: taken };

/** Free days sit on an accent tile, in a heavier figure; taken ones are struck through but still reachable and announced. */
export const Availability: Story = {
  render: () => <Calendar aria-label="Appointment" {...bookable} />,
};

/** `availability="text"` marks only the figures of the free days, underlined as taken ones are struck through: quieter, for a calendar beside other accented things. */
export const AvailabilityText: Story = {
  render: () => (
    <Stack gap="sm">
      <Calendar aria-label="Appointment" availability="text" {...bookable} />
      <Text role="footnote" tone="secondary">Underlined days are available.</Text>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    for (const calendar of canvasElement.querySelectorAll('.able-Calendar')) {
      const day = (date: string) => calendar.querySelector(`[data-date="2026-03-${date}"] .able-Calendar-day`)!;
      const free = day('18');
      const taken = day('17');
      await expect(getComputedStyle(free).textDecorationLine).toBe('underline');
      await expect(getComputedStyle(taken).textDecorationLine).toBe('line-through');
      const size = (node: Element) => [node.clientWidth, node.clientHeight];
      await expect(size(free)).toEqual(size(taken));
    }
  },
};

/** `availability="plain"` leaves the free days as they are, for when nearly every day is free. */
export const AvailabilityPlain: Story = {
  render: () => <Calendar aria-label="Appointment" availability="plain" {...bookable} />,
};

export const Range: Story = {
  render: () => <RangeCalendar aria-label="Stay" defaultValue={{ start: parseDate('2026-03-11'), end: parseDate('2026-03-24') }} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const middle = canvasElement.querySelector<HTMLElement>('[data-date="2026-03-18"]')!;
    await userEvent.hover(middle);
    await expect(middle).toHaveAttribute('data-hovered');
    await expect(middle).toHaveAttribute('data-selected');
    // Hover must keep the same system colour pair as the rest of the band.
    if (matchMedia('(forced-colors: active)').matches) {
      const adjacent = getComputedStyle(canvasElement.querySelector('[data-date="2026-03-19"] .able-Calendar-day')!);
      const day = middle.querySelector('.able-Calendar-day')!;
      await waitFor(() => expect(day).toHaveStyle({ backgroundColor: adjacent.backgroundColor, color: adjacent.color }));
    }
  },
};

/**
 * Side by side when there is room, one at a time when there is not. With
 * weeks starting on Monday, March 2026 spans six weeks and April five; the
 * neighbouring months' days, set faintly, square both off into the same
 * block. They cannot be chosen and are not read out.
 */
export const TwoMonths: Story = {
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div style={{ display: 'grid', placeItems: 'start center', minBlockSize: '100dvh', padding: 'var(--able-space-md)' }}><Story /></div>],
  render: () => <I18nProvider locale="en-GB"><RangeCalendar aria-label="Stay" visibleMonths={2} defaultValue={{ start: parseDate('2026-03-26'), end: parseDate('2026-04-08') }} /></I18nProvider>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const [march, april] = [...canvasElement.querySelectorAll<HTMLElement>('.able-Calendar-grid')];
    // A narrow screen shows one month at a time, so there is nothing to line up.
    if (!april) return;
    await expect(march!.getBoundingClientRect().height).toBe(april!.getBoundingClientRect().height);
    // The faint days are there to the eye only.
    const ghost = canvasElement.querySelector('.able-Calendar-cell[data-outside-month]')!;
    await expect(getComputedStyle(ghost).visibility).toBe('visible');
    await expect(ghost).toHaveAttribute('aria-hidden', 'true');
  },
};

/** `outsideDays="hidden"` leaves the first and last weeks open, as a single month does by default. */
export const OutsideDaysHidden: Story = {
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div style={{ display: 'grid', placeItems: 'start center', padding: 'var(--able-space-md)' }}><Story /></div>],
  render: () => <I18nProvider locale="en-GB"><RangeCalendar aria-label="Stay" visibleMonths={2} outsideDays="hidden" defaultValue={{ start: parseDate('2026-03-26'), end: parseDate('2026-04-08') }} /></I18nProvider>,
};

const stay = fn();

/**
 * `modifierSelection`: Shift and click stretches the range from where it
 * was started; Ctrl or Cmd and click starts a new one. Off by default.
 */
export const ModifierSelection: Story = {
  render: () => <I18nProvider locale="en-GB"><RangeCalendar aria-label="Stay" modifierSelection defaultFocusedValue={march} onChange={stay} /></I18nProvider>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    stay.mockClear();
    // One session, so a held modifier is still held at the click.
    const user = userEvent.setup();
    const canvas = within(canvasElement);
    const day = (n: number) => canvas.getByRole('button', { name: new RegExp(`\\b${n} March 2026`) });
    const range = () => { const last = stay.mock.lastCall?.[0]; return last && `${last.start}..${last.end}`; };
    await user.click(day(11));
    await user.keyboard('{Shift>}');
    await user.click(day(24));
    await user.keyboard('{/Shift}');
    await expect(range()).toBe('2026-03-11..2026-03-24');
    // Shift again: the same anchor, a new end.
    await user.keyboard('{Shift>}');
    await user.click(day(16));
    await user.keyboard('{/Shift}');
    await expect(range()).toBe('2026-03-11..2026-03-16');
    // Ctrl moves the anchor; Shift then stretches from there, backwards too.
    await user.keyboard('{Control>}');
    await user.click(day(20));
    await user.keyboard('{/Control}{Shift>}');
    await user.click(day(5));
    await user.keyboard('{/Shift}');
    await expect(range()).toBe('2026-03-05..2026-03-20');
  },
};

/** For a date far from today: press the year, choose one, then the month, then the day. */
export const MonthAndYear: Story = {
  render: () => <Calendar aria-label="Date of birth" defaultValue={parseDate('1988-07-04')} maxValue={parseDate('2026-03-18')} />,
};

/** The parts, arranged by hand: months always in view beside their days. */
export const OwnArrangement: Story = {
  render: () => (
    <Calendar aria-label="Inspection day" defaultValue={march}>
      <CalendarHeader />
      <CalendarGrid />
      <MonthGrid />
    </Calendar>
  ),
};

/** The first day of the week, the numerals, the direction and the calendar system come from the locale. */
export const Locales: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Inline gap="xl" align="start" justify="center" style={{ padding: 'var(--able-space-xl)' }}>
      {[
        ['en-US', 'United States'],
        ['de-DE', 'Germany'],
        ['ar-EG', 'Egypt'],
        ['th-TH-u-ca-buddhist', 'Thailand'],
        ['ja-JP', 'Japan'],
      ].map(([locale, name]) => (
        <Stack key={locale} gap="xs" style={{ maxInlineSize: '100%' }}>
          <Text role="footnote" tone="secondary">{name}</Text>
          <div dir={locale!.startsWith('ar') ? 'rtl' : 'ltr'} lang={locale!.slice(0, 2)} style={{ maxInlineSize: '100%' }}>
            <I18nProvider locale={locale}><Calendar aria-label="Date" defaultValue={march} /></I18nProvider>
          </div>
        </Stack>
      ))}
    </Inline>
  ),
};

function Invalid() {
  const [value, setValue] = useState<CalendarDate>(parseDate('2026-03-14'));
  const closed = isWeekend(value, 'en-GB');
  return <Calendar aria-label="Collection day" value={value} onChange={setValue} isInvalid={closed} errorMessage="The depot is closed at weekends. Choose a weekday." />;
}

export const States: Story = {
  render: () => (
    <Stack gap="xl">
      <Invalid />
      <RangeCalendar aria-label="Stay" isInvalid errorMessage="The cabin is taken from the 12th. Choose other days." defaultValue={{ start: parseDate('2026-03-11'), end: parseDate('2026-03-24') }} />
      <Calendar aria-label="Delivery day" isDisabled defaultValue={march} />
      <RangeCalendar aria-label="Booked stay" isDisabled defaultValue={{ start: parseDate('2026-03-11'), end: parseDate('2026-03-24') }} />
    </Stack>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    // Switched off, a calendar still tells a screen reader what is chosen.
    const chosen = (name: RegExp) => within(within(canvasElement).getByRole('application', { name })).getAllByRole('gridcell', { selected: true });
    const [day, ...others] = chosen(/^Delivery day/);
    await expect(others).toHaveLength(0);
    await expect(within(day!).getByRole('button')).toHaveAccessibleName(/18.* selected$/);
    const stay = chosen(/^Booked stay/);
    await expect(stay).toHaveLength(14);
    for (const one of stay) await expect(within(one).getByRole('button')).toHaveAccessibleName(/ selected$/);
  },
};

/** One of each arrow, whichever views have been open. A leftover would sit under the real one as an extra tab stop. */
const oneOfEach = async (canvasElement: HTMLElement) => {
  for (const arrow of ['previous', 'next']) await expect(canvasElement.querySelectorAll(`.able-Calendar-${arrow}`)).toHaveLength(1);
};

/** A phone, or a desktop page at 400%: the columns narrow, nothing scrolls sideways and no target drops under 24px. */
export const Narrow: Story = {
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  render: () => (
    <div style={{ inlineSize: 240, paddingBlock: 'var(--able-space-md)' }}>
      <RangeCalendar aria-label="Stay" visibleMonths={2} defaultValue={{ start: parseDate('2026-03-11'), end: parseDate('2026-03-24') }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const calendar = canvasElement.querySelector<HTMLElement>('.able-Calendar')!;
    await expect(calendar.getBoundingClientRect().width).toBeLessThanOrEqual(240);
    for (const target of calendar.querySelectorAll('.able-Calendar-cell, .able-Calendar-header button')) {
      const { width, height } = target.getBoundingClientRect();
      await expect(Math.min(width, height)).toBeGreaterThanOrEqual(24);
    }
  },
};

const onChange = fn();

/** Journey: page to the next month and choose a day without the mouse. */
export const KeyboardChoose: Story = {
  tags: ['!autodocs'],
  render: () => <Calendar aria-label="Delivery day" defaultValue={march} onChange={onChange} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    onChange.mockClear();
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Previous' })).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: '2026, choose a year' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getAllByRole('button', { name: 'Next' })[0]).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: /Wednesday, 18 March 2026|Wednesday, March 18, 2026/ })).toHaveFocus();
    await userEvent.keyboard('{PageDown}{ArrowRight}{ArrowDown}');
    await waitFor(() => expect(canvas.getByRole('button', { name: /April 26, 2026|26 April 2026/ })).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await expect(String(onChange.mock.lastCall?.[0])).toBe('2026-04-26');
    await expect(canvas.getByRole('button', { name: /April 26, 2026 selected|26 April 2026 selected/ })).toBeVisible();
  },
};

const birthday = () => <I18nProvider locale="en-GB"><Calendar aria-label="Date of birth" defaultValue={parseDate('1991-07-04')} maxValue={parseDate('2026-03-18')} /></I18nProvider>;

/** Changing the year keeps the month, even after paging as far as the last date allowed, which is in March. */
export const YearKeepsMonth: Story = {
  tags: ['!autodocs'],
  render: birthday,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const calendar = canvasElement.querySelector<HTMLElement>('.able-Calendar')!;
    const { height } = calendar.getBoundingClientRect();
    await userEvent.click(canvas.getByRole('button', { name: '1991, choose a year' }));
    while (!canvas.queryByRole('button', { name: '2019' })) await userEvent.click(canvas.getByRole('button', { name: 'Next 12 years' }));
    await userEvent.click(canvas.getByRole('button', { name: '2019' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Jul 2019' })).toHaveFocus());
    await expect(calendar.getBoundingClientRect().height).toBe(height);
    await userEvent.click(canvas.getByRole('button', { name: 'Jul 2019' }));
    await expect(canvas.getByRole('button', { name: 'Jul, choose a month' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: '2019, choose a year' })).toBeVisible();
    await waitFor(() => expect(canvas.getByRole('button', { name: /\b4 July 2019/ })).toHaveFocus());
    await oneOfEach(canvasElement);
    await expect(calendar.getBoundingClientRect().height).toBe(height);
  },
};

/** Journey: out to the years, back down to a day, and out again with Escape, all from the keyboard. */
export const KeyboardZoom: Story = {
  tags: ['!autodocs'],
  render: birthday,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    canvas.getByRole('button', { name: '1991, choose a year' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('button', { name: '1991' })).toHaveFocus());
    // Down a row of three, then past the page's edge.
    await userEvent.keyboard('{ArrowDown}{PageUp}');
    await waitFor(() => expect(canvas.getByRole('button', { name: '1982' })).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Jul 1982' })).toHaveFocus());
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await waitFor(() => expect(canvas.getByRole('button', { name: /\b4 August 1982/ })).toHaveFocus());
    // Shift and Page Down go a year at a time without leaving the days.
    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');
    await waitFor(() => expect(canvas.getByRole('button', { name: /\b4 August 1983/ })).toHaveFocus());
    canvas.getByRole('button', { name: 'Aug, choose a month' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Aug 1983' })).toHaveFocus());
    await oneOfEach(canvasElement);
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(canvas.getByRole('button', { name: /\b4 August 1983/ })).toHaveFocus());
    await oneOfEach(canvasElement);
    // Four stops before the days, and then out of the calendar.
    for (const name of ['Next', '1983, choose a year', 'Aug, choose a month', 'Previous']) {
      await userEvent.tab({ shift: true });
      await expect(canvasElement.ownerDocument.activeElement).toHaveAccessibleName(name);
    }
    await userEvent.tab({ shift: true });
    await expect(canvasElement.querySelector('.able-Calendar')).not.toContainElement(canvasElement.ownerDocument.activeElement as HTMLElement);
  },
};
