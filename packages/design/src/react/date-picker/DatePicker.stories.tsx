'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { getLocalTimeZone, isWeekend, parseDate, parseDateTime, today } from '@internationalized/date';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { I18nProvider } from '../inputs';
import { Stack } from '../layout/Layout';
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
  render: () => <I18nProvider locale="en-GB"><DatePicker label="Delivery day" isDateUnavailable={(date) => isWeekend(date, 'en-GB')} errorMessage="We deliver Monday to Friday." /></I18nProvider>,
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
