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

export const Default: Story = {
  render: () => <Calendar aria-label="Delivery day" defaultValue={march} />,
};

const taken = (date: { day: number } & Parameters<typeof isWeekend>[0]) => isWeekend(date, 'en-GB') || [12, 17, 25].includes(date.day);
const bookable = { defaultFocusedValue: march, minValue: parseDate('2026-03-05'), maxValue: parseDate('2026-04-10'), isDateUnavailable: taken };

/** Free days are set in the accent and heavier; taken ones are struck through but still reachable and announced. */
export const Availability: Story = {
  render: () => <Calendar aria-label="Appointment" {...bookable} />,
};

/** `availability="plain"` leaves the free days as they are, for when nearly every day is free. */
export const AvailabilityPlain: Story = {
  render: () => <Calendar aria-label="Appointment" availability="plain" {...bookable} />,
};

export const Range: Story = {
  render: () => <RangeCalendar aria-label="Stay" defaultValue={{ start: parseDate('2026-03-11'), end: parseDate('2026-03-24') }} />,
};

/** Side by side when there is room, one at a time when there is not. Every month is six weeks tall, so March and April match. */
export const TwoMonths: Story = {
  parameters: { layout: 'fullscreen' },
  decorators: [(Story) => <div style={{ display: 'grid', placeItems: 'start center', minBlockSize: '100dvh', padding: 'var(--able-space-md)' }}><Story /></div>],
  render: () => <RangeCalendar aria-label="Stay" visibleMonths={2} defaultValue={{ start: parseDate('2026-03-26'), end: parseDate('2026-04-08') }} />,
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
