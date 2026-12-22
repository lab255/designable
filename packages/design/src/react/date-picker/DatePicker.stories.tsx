'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { DateFormatter, getLocalTimeZone, isWeekend, parseDate, parseDateTime, parseZonedDateTime, today, type CalendarDate } from '@internationalized/date';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { I18nProvider } from '../inputs';
import { Stack } from '../layout/Layout';
import { MessagesProvider } from '../messages/Messages';
import { DatePicker, DateRangePicker, rangePresets } from './DatePicker';

const meta = {
  title: 'Components/DatePicker',
  component: DatePicker,
  subcomponents: { DateRangePicker },
  args: { label: 'Delivery day' },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

const presets = [
  { label: 'Today', value: rangePresets.lastDays(1) },
  { label: 'Last 7 days', value: rangePresets.lastDays(7) },
  { label: 'Last 30 days', value: rangePresets.lastDays(30) },
  { label: 'This month', value: rangePresets.thisMonth() },
  { label: 'Last month', value: rangePresets.lastMonth() },
];

export const Default: Story = { args: { description: 'We deliver Monday to Friday.' } };

export const WithTime: Story = {
  args: { label: 'Maintenance starts', granularity: 'minute', defaultValue: parseDateTime('2026-03-18T22:30') },
};

export const Range: Story = {
  render: () => <DateRangePicker label="Report period" presets={presets} defaultValue={{ start: parseDate('2026-03-01'), end: parseDate('2026-03-18') }} />,
};

/** One free text field. It reads "12/3", "3 Mar", "tomorrow", "next fri", and says how before using it. */
export const FreeText: Story = {
  args: { label: 'Renewal date', entry: 'text', placeholder: 'For example, next Friday', defaultValue: parseDate('2026-03-18') },
};

/** The zone is named under the field, with what the time is where you are. */
export const TimeZones: Story = {
  args: { label: 'Launch', granularity: 'minute', timeZones: true, defaultValue: parseZonedDateTime('2026-03-18T13:30[Asia/Tokyo]') },
};

/** Presets can be relative ranges, which name themselves. The value is still two dates. */
export const RelativePresets: Story = {
  render: () => (
    <DateRangePicker
      label="Report period"
      presets={[
        { value: { type: 'rolling', direction: 'last', count: 14, unit: 'day' } },
        { value: { type: 'period', period: 'this', unit: 'quarter' } },
        { value: { type: 'period', period: 'last', unit: 'year' } },
      ]}
    />
  ),
};

export const Sizes: Story = {
  render: () => (
    <Stack gap="group">
      <DatePicker size="small" label="Small" defaultValue={parseDate('2026-03-18')} />
      <DatePicker label="Regular" defaultValue={parseDate('2026-03-18')} />
      <DatePicker size="large" label="Large" defaultValue={parseDate('2026-03-18')} />
    </Stack>
  ),
};

export const States: Story = {
  render: () => (
    <Stack gap="group">
      <DatePicker label="Required" isRequired />
      <DatePicker label="Invalid" isInvalid defaultValue={parseDate('2026-03-15')} errorMessage="We do not deliver on Sundays. Choose Monday to Friday." />
      <DateRangePicker label="Range, invalid" isInvalid defaultValue={{ start: parseDate('2026-03-18'), end: parseDate('2026-03-11') }} errorMessage="The end is before the start." />
      <DatePicker label="Disabled" isDisabled defaultValue={parseDate('2026-03-18')} />
      <DatePicker label="Read only" isReadOnly defaultValue={parseDate('2026-03-18')} />
    </Stack>
  ),
};

const stage = [(Story: () => React.ReactNode) => <div style={{ minBlockSize: '100dvh', padding: 'var(--able-space-lg) var(--able-space-md)', display: 'grid', justifyItems: 'center', alignContent: 'start' }}>{Story()}</div>];

/** The calendar open, for looking at one kit at a time. */
export const Open: Story = {
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: stage,
  render: () => <DatePicker label="Delivery day" defaultOpen defaultValue={parseDate('2026-03-18')} isDateUnavailable={(date) => isWeekend(date, 'en-GB')} />,
};

export const OpenWithTime: Story = {
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: stage,
  render: () => <DatePicker label="Maintenance starts" granularity="minute" defaultOpen defaultValue={parseDateTime('2026-03-18T22:30')} />,
};

export const OpenWithZone: Story = {
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: stage,
  render: () => <DatePicker label="Launch" granularity="minute" timeZones defaultOpen defaultValue={parseZonedDateTime('2026-03-18T13:30[Asia/Tokyo]')} />,
};

/** Move beyond the first page without leaving the input or accepting a zone. */
export const BrowseZones: Story = {
  ...OpenWithZone,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const page = within(canvasElement.ownerDocument.body);
    const box = await page.findByRole('combobox', { name: 'Time zone' });
    await expect(page.queryByRole('listbox')).toBeNull();
    await userEvent.click(box);
    const list = await page.findByRole('listbox');
    await expect(list.closest('[inert]')).toBeNull();
    const control = box.closest('.able-Field-control')!;
    const popup = list.closest('.able-Popover')!;
    await waitFor(() => expect(Math.abs(popup.getBoundingClientRect().width - control.getBoundingClientRect().width)).toBeLessThan(1));
    const active = () => canvasElement.ownerDocument.getElementById(box.getAttribute('aria-activedescendant') ?? '');
    const position = () => Number(active()?.getAttribute('aria-posinset'));
    const count = () => Number(active()?.getAttribute('aria-setsize'));
    await waitFor(() => expect(active()).toHaveAccessibleName(/^Tokyo/));
    await expect(position()).toBe(1);
    const initial = count();
    await expect(initial).toBe(8);
    // A short viewport may take several Page Downs to reach the boundary.
    for (let step = 0; step < initial && count() === initial; step++) {
      const before = position();
      await userEvent.keyboard('{PageDown}');
      await waitFor(() => expect(position()).toBeGreaterThan(before));
      if (position() >= initial) break;
    }
    await waitFor(() => expect(count()).toBeGreaterThan(initial), { timeout: 5000 });
    while (position() <= initial) {
      const before = position();
      await userEvent.keyboard('{PageDown}');
      await waitFor(() => expect(position()).toBeGreaterThan(before));
    }
    const later = position();
    await expect(list).toContainElement(active());
    await expect(later).toBeLessThanOrEqual(count());
    await userEvent.keyboard('{PageUp}');
    await waitFor(() => expect(position()).toBeLessThan(later));
    await expect(box).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect(box).toHaveFocus();
    await expect(box).toHaveAttribute('aria-expanded', 'false');
    await expect(parseFloat(getComputedStyle(control).outlineWidth)).toBeGreaterThan(0);
    await expect(box).toHaveValue('Tokyo, GMT+9');
  },
};

/**
 * Journey: find a zone by city, clear the field and search again, and see
 * what happens to text that names no zone: it stays, and says so.
 */
export const ClearZone: Story = {
  ...OpenWithZone,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const page = within(canvasElement.ownerDocument.body);
    const field = await page.findByRole('combobox', { name: 'Time zone' });
    await expect(field).toHaveValue('Tokyo, GMT+9');
    // Selecting the text and deleting it empties the field.
    await userEvent.clear(field);
    await expect(field).toHaveValue('');
    await userEvent.keyboard('new y');
    await expect(field).toHaveValue('new y');
    const york = await page.findByRole('option', { name: /New York/ });
    await waitFor(() => expect(page.getAllByRole('option')[0]).toBe(york));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect((field as HTMLInputElement).value).toMatch(/^New York, GMT[-−][45]$/));
    // The clear button empties the field and leaves focus in it; the zone stays until another is chosen.
    await userEvent.click(page.getByRole('button', { name: 'Clear time zone' }));
    await expect(field).toHaveValue('');
    await expect(field).toHaveFocus();
    await userEvent.keyboard('Lond');
    const london = await page.findByRole('option', { name: /London/ });
    await waitFor(() => expect(london).toBeVisible());
    // Clearing a partial query must not commit London on blur.
    await userEvent.click(page.getByRole('button', { name: 'Clear time zone' }));
    await expect(field).toHaveFocus();
    await expect(field).toHaveValue('');
    await waitFor(() => expect(page.getAllByRole('option')[0]).toHaveAccessibleName(/^New York/));
    // Text that names no zone stays as typed, and the list says so.
    await userEvent.keyboard('zzq');
    const none = await page.findByText(/No zone matches “zzq”/, {}, { timeout: 5000 });
    await waitFor(() => expect(none).toBeVisible());
    await userEvent.tab();
    await expect(field).toHaveValue('zzq');
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'), { timeout: 5000 });
    await expect(field).toHaveAccessibleDescription(/No zone matches “zzq”/);
  },
};

export const OpenRange: Story = {
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: stage,
  render: () => (
    <div style={{ inlineSize: '100%', maxInlineSize: '24rem', marginInlineEnd: 'auto' }}>
      <DateRangePicker label="Report period" presets={presets} defaultOpen defaultValue={rangePresets.lastDays(7)()} maxValue={today(getLocalTimeZone())} />
    </div>
  ),
};

/** Journey: type a date, then open the calendar from the keyboard and choose another. */
export const TypeOrPick: Story = {
  tags: ['!autodocs'],
  render: () => <I18nProvider locale="en-GB"><DatePicker label="Delivery day" description="We deliver Monday to Friday." isDateUnavailable={(date) => isWeekend(date, 'en-GB')} errorMessage="That is a weekend. Choose a day from Monday to Friday." /></I18nProvider>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const group = canvas.getByRole('group', { name: 'Delivery day' });
    await userEvent.tab();
    await userEvent.keyboard('14032026');
    await expect(group).toHaveTextContent('14/03/2026');
    // A Saturday: refused once the field is left, with the reason.
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: /Delivery day/ });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = await page.findByRole('dialog', { name: /Delivery day/ });
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /14 March 2026/ })).toHaveFocus());
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    await waitFor(() => expect(page.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(group).toHaveTextContent('16/03/2026'));
    await waitFor(() => expect(button).toHaveFocus());
  },
};

/** Journey: apply a preset and see it marked the next time the picker opens. */
export const PresetByKeyboard: Story = {
  tags: ['!autodocs'],
  render: () => <DateRangePicker label="Report period" presets={presets} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const button = canvas.getByRole('button', { name: /Report period/ });
    button.focus();
    await userEvent.keyboard('{Enter}');
    let choices = await page.findByRole('radiogroup', { name: 'Suggested ranges' });
    await waitFor(() => expect(canvasElement.ownerDocument.activeElement?.closest('[role="application"]')).not.toBeNull());
    // Presets sit before the calendar: back past its own buttons, then up to the one wanted.
    while (!choices.contains(canvasElement.ownerDocument.activeElement)) await userEvent.tab({ shift: true });
    const week = within(choices).getByRole('radio', { name: 'Last 7 days' });
    while (canvasElement.ownerDocument.activeElement !== week) await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(page.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(button).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    choices = await page.findByRole('radiogroup', { name: 'Suggested ranges' });
    await expect(within(choices).getByRole('radio', { name: 'Last 7 days' })).toBeChecked();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(button).toHaveFocus());
  },
};

const renewals = () => (
  <I18nProvider locale="en-GB">
    <form data-testid="form" onSubmit={(event) => { event.preventDefault(); event.currentTarget.dataset.sent = String(new FormData(event.currentTarget).get('renewal')); }}>
      <Stack gap="control">
        <DatePicker name="renewal" label="Renewal date" entry="text" isRequired description="Any way you like to write it." minValue={parseDate('2026-01-01')} maxValue={parseDate('2028-12-31')} isDateUnavailable={(date) => isWeekend(date, 'en-GB')} errorMessage="Renewals run from Monday to Friday, until 2028." />
        <div><Button type="submit">Save</Button></div>
      </Stack>
    </form>
  </I18nProvider>
);

/** Journey: send it empty, type nonsense, type a day that does not exist, then one that does. */
export const FreeTextJourney: Story = {
  tags: ['!autodocs'],
  render: renewals,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const input = canvas.getByRole('textbox', { name: /Renewal date/ });
    const form = canvas.getByTestId('form');
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await canvas.findByText('Enter a date.');
    await expect(input).toHaveFocus();
    await userEvent.type(input, 'soonish{Enter}');
    await canvas.findByText(/“soonish” is not a date we can read/);
    await expect(input).toHaveValue('soonish');
    await userEvent.clear(input);
    await userEvent.type(input, '31 feb 2027{Enter}');
    await canvas.findByText('February 2027 has 28 days.');
    await userEvent.clear(input);
    const field = canvas.getByRole('group', { name: /Renewal date/ });
    const before = field.getBoundingClientRect();
    await userEvent.type(input, '18/3/27');
    // Read back before it is used.
    await expect(canvas.getByText('Thu, 18 Mar 2027')).toBeVisible();
    await expect(field.getBoundingClientRect().width).toBe(before.width);
    await expect(field.getBoundingClientRect().height).toBe(before.height);
    await userEvent.keyboard('{ArrowLeft}');
    await expect(input).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(input).toHaveValue('18 Mar 2027');
    await expect(form.dataset.sent).toBeUndefined();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(form.dataset.sent).toBe('2027-03-18'));
    // A Saturday is a real date, but not one we can use.
    await userEvent.clear(input);
    await userEvent.type(input, '20 March 2027');
    await userEvent.tab();
    await canvas.findByText(/Renewals run from Monday to Friday/);
    // The calendar opens where the text left off, and replaces it.
    await userEvent.keyboard('{Enter}');
    const page = within(canvasElement.ownerDocument.body);
    const dialog = await page.findByRole('dialog');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: /20 March 2027/ })).toHaveFocus());
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{Enter}');
    await waitFor(() => expect(input).toHaveValue('22 Mar 2027'));
    await waitFor(() => expect(canvas.queryByText(/Renewals run from Monday to Friday/)).not.toBeInTheDocument());
  },
};

/** Journey: move a launch from Tokyo to New York. The clock time stays; the instant moves, and the field says so. */
export const ChangeZone: Story = {
  tags: ['!autodocs'],
  render: () => <I18nProvider locale="en-GB"><DatePicker label="Launch" granularity="minute" timeZones defaultValue={parseZonedDateTime('2026-03-18T13:30[Asia/Tokyo]')} /></I18nProvider>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const zone = canvasElement.querySelector<HTMLElement>('.able-DatePicker-zone')!;
    await expect(zone).toHaveTextContent('Tokyo time, GMT+9');
    const { height } = zone.getBoundingClientRect();
    const button = canvas.getByRole('button', { name: /Launch/ });
    button.focus();
    await userEvent.keyboard('{Enter}');
    const box = await page.findByRole<HTMLInputElement>('combobox', { name: 'Time zone' });
    await expect(box).toHaveValue('Tokyo, GMT+9');
    // Pressing in the field selects the zone's name, so typing replaces it.
    await userEvent.click(box);
    await expect([box.selectionStart, box.selectionEnd]).toEqual([0, box.value.length]);
    await userEvent.keyboard('new york');
    // Wait for the indexed row. The virtualizer can still be scrolling while
    // the city-only result is being replaced by the labelled offset.
    const newYork = await page.findByRole('option', { name: /^New York, GMT-4/ }, { timeout: 5000 });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    await waitFor(() => expect(getComputedStyle(newYork).pointerEvents).not.toBe('none'));
    await userEvent.click(newYork);
    await waitFor(() => expect(zone).toHaveTextContent('New York time, GMT-4'));
    await expect(zone.getBoundingClientRect().height).toBe(height);
    page.getByRole('button', { name: 'Done' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(button).toHaveFocus());
    await expect(canvas.getByRole('group', { name: 'Launch' })).toHaveTextContent(/18\/03\/2026.*13:30/);
  },
};

/** Pasting a country and leaving the picker immediately still commits the best match. */
export const CommitZone: Story = {
  ...OpenWithZone,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const page = within(canvasElement.ownerDocument.body);
    const zone = canvasElement.querySelector('.able-DatePicker-zone')!;
    const box = await page.findByRole('combobox', { name: 'Time zone' });
    box.focus();
    await userEvent.paste('United Kingdom');
    await expect(box).toHaveValue('United Kingdom');
    // Leave before the suggestions have had time to appear.
    await userEvent.tab();
    await waitFor(() => expect(zone).toHaveTextContent('London time'));
    page.getByRole('button', { name: 'Done' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(page.queryByRole('combobox')).toBeNull());
    await expect(zone).toHaveTextContent('London time');
  },
};

/**
 * Journey: the zone is found by what people know of it: a country, an
 * abbreviation, an offset, a city with or without its accents.
 */
export const FindZone: Story = {
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: stage,
  render: () => <I18nProvider locale="en-GB"><DatePicker label="Launch" granularity="minute" timeZones defaultOpen defaultValue={parseZonedDateTime('2026-03-18T13:30[Asia/Tokyo]')} /></I18nProvider>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const page = within(canvasElement.ownerDocument.body);
    const box = await page.findByRole('combobox', { name: 'Time zone' });
    for (const [typed, found] of [['japan', /^Tokyo/], ['pst', /^Los Angeles/], ['+5:30', /^Kolkata/], ['sao paulo', /^S[aã]o Paulo/], ['buenos', /^Buenos Aires/]] as const) {
      await userEvent.clear(box);
      await userEvent.type(box, typed, { skipClick: true });
      await waitFor(() => expect(page.getAllByRole('option')[0]).toHaveAccessibleName(found), { timeout: 5000 });
    }
    await userEvent.keyboard('{Escape}');
  },
};

/**
 * `parsePaste`: an ISO 8601 date pasted from an API or a spreadsheet is used
 * at once. A moment with an offset is moved to the field's zone, here Tokyo;
 * what it became is announced. On by default with `entry="text"`, set here on
 * the segmented field.
 */
export const PasteIso: Story = {
  tags: ['!autodocs'],
  render: () => (
    <I18nProvider locale="en-GB">
      <Stack gap="group">
        <DatePicker label="Launch" granularity="minute" timeZone="Asia/Tokyo" parsePaste description="Paste a time from the release API, such as 2026-03-18T04:30:00Z." />
        <DatePicker label="Renewal date" entry="text" description="Type it, or paste a date such as 2027-03-18." />
      </Stack>
    </I18nProvider>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const launch = canvas.getByRole('group', { name: 'Launch' });
    await userEvent.click(within(launch).getAllByRole('spinbutton')[0]!);
    await userEvent.paste('2026-03-18T04:30:00Z');
    await waitFor(() => expect(launch).toHaveTextContent(/18\/03\/2026.*13:30/));
    await expect(await canvas.findByText(/Pasted 2026-03-18T04:30:00Z\. Read as Wednesday,? 18 March 2026 at 13:30, Tokyo/)).toBeInTheDocument();
    const renewal = canvas.getByRole('textbox', { name: /Renewal date/ });
    await userEvent.click(renewal);
    await userEvent.paste('2027-03-18');
    await expect(renewal).toHaveValue('18 Mar 2027');
    // Anything else is pasted as text, to be read as typing is.
    await userEvent.clear(renewal);
    await userEvent.paste('next fri');
    await expect(renewal).toHaveValue('next fri');
    // Leave both fields as they were.
    await userEvent.clear(renewal);
    renewal.blur();
  },
};

const deutsch = {
  datePicker: { unreadable: (text: string, example: string) => `„${text}“ ist kein Datum, das wir lesen können. Versuchen Sie ${example}, morgen oder nächsten Freitag.` },
  typedDate: { today: 'heute', tomorrow: 'morgen', yesterday: 'gestern', next: 'nächster, nächsten, nächste, nächstes', last: 'letzter, letzten, letzte, letztes', this: 'dieser, diesen, diese, dieses', back: 'vor', day: 'Tag, Tage, Tagen, T', week: 'Woche, Wochen, W', month: 'Monat, Monate, Monaten, M', year: 'Jahr, Jahre, Jahren, J', joining: 'der, den', ordinals: '', at: 'um' },
};

/** Journey: the words people type come from the messages, the names of days and months from the locale. */
export const FreeTextTranslated: Story = {
  tags: ['!autodocs'],
  render: () => (
    <I18nProvider locale="de-DE">
      <MessagesProvider messages={deutsch}>
        <div lang="de"><DatePicker label="Wartungstermin" entry="text" placeholder="nächsten Freitag" description="Schreiben Sie ihn, wie Sie möchten." /></div>
      </MessagesProvider>
    </I18nProvider>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const input = canvas.getByRole('textbox', { name: /Wartungstermin/ });
    const read = (date: CalendarDate) => new DateFormatter('de-DE', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(date.toDate('UTC'));
    const now = today(getLocalTimeZone());
    for (const [text, date] of [['morgen', now.add({ days: 1 })], ['vor 2 Wochen', now.subtract({ weeks: 2 })], ['+3T', now.add({ days: 3 })]] as const) {
      await userEvent.clear(input);
      await userEvent.type(input, `${text}{Enter}`);
      await expect(input).toHaveValue(read(date));
    }
    await userEvent.clear(input);
    await userEvent.type(input, 'bald{Enter}');
    await expect(await canvas.findByText(/„bald“ ist kein Datum/)).toBeVisible();
  },
};
