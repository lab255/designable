'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { parseDate } from '@internationalized/date';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { I18nProvider } from '../inputs';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { MessagesProvider } from '../messages/Messages';
import { DateRangeFilter } from './DateRangeFilter';
import { stringifyRange, type DateSelection } from './range';

const meta = {
  title: 'Components/DateRangeFilter',
  component: DateRangeFilter,
  args: { label: 'Created' },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(22rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof DateRangeFilter>;

export default meta;
type Story = StoryObj<typeof meta>;

const week: DateSelection = { type: 'rolling', direction: 'last', count: 7, unit: 'day' };
const fixed: DateSelection = { type: 'absolute', start: parseDate('2026-03-01'), end: parseDate('2026-03-18') };

/** What was asked for, then the days it means today. */
export const Default: Story = { args: { defaultValue: week } };

export const Values: Story = {
  render: () => (
    <Stack gap="group">
      <DateRangeFilter label="No filter" />
      <DateRangeFilter label="Relative" defaultValue={{ type: 'period', period: 'last', unit: 'quarter' }} />
      <DateRangeFilter label="Fixed" defaultValue={fixed} />
      <DateRangeFilter label="Invalid" defaultValue={fixed} isInvalid errorMessage="Reports go back 90 days. Choose a later first day." />
      <DateRangeFilter label="Disabled" isDisabled defaultValue={week} />
      <DateRangeFilter size="small" label="Small" defaultValue={week} />
      <DateRangeFilter size="large" label="Large" defaultValue={week} />
    </Stack>
  ),
};

/** Looking ahead, in the zone the crews work in. */
export const Ahead: Story = {
  args: {
    label: 'Shifts',
    direction: 'next',
    timeZone: 'Asia/Tokyo',
    emptyLabel: 'All shifts',
    presets: [
      { value: { type: 'period', period: 'this', unit: 'day' } },
      { value: { type: 'period', period: 'next', unit: 'day' } },
      { label: 'Next fortnight', value: { type: 'rolling', direction: 'next', count: 14, unit: 'day' } },
    ],
    defaultValue: { type: 'rolling', direction: 'next', count: 3, unit: 'day' },
  },
};

/** Another language: dates come from the locale, words from a MessagesProvider. */
export const Translated: Story = {
  render: () => (
    <I18nProvider locale="de-DE">
      <MessagesProvider
        messages={{
          dateRange: {
            rolling: (direction, count, unit) => `${direction === 'last' ? 'Letzte' : 'Nächste'} ${count} ${{ day: 'Tage', week: 'Wochen', month: 'Monate', quarter: 'Quartale', year: 'Jahre' }[unit]}`,
            period: (period, unit) => (unit === 'day' ? { this: 'Heute', last: 'Gestern', next: 'Morgen' }[period] : `${{ this: 'Aktuell', last: 'Zuletzt', next: 'Demnächst' }[period]}: ${{ week: 'Woche', month: 'Monat', quarter: 'Quartal', year: 'Jahr' }[unit]}`),
          },
        }}
      >
        <div lang="de"><DateRangeFilter label="Erstellt" defaultValue={week} strings={{ anyTime: 'Jederzeit', apply: 'Übernehmen', cancel: 'Abbrechen' }} /></div>
      </MessagesProvider>
    </I18nProvider>
  ),
};

const stage = [(Story: () => React.ReactNode) => <div style={{ minBlockSize: '100dvh', padding: 'var(--able-space-lg) var(--able-space-md)' }}>{Story()}</div>];

function Opened(props: { value: DateSelection }) {
  return <div style={{ maxInlineSize: '22rem' }}><DateRangeFilter label="Created" defaultValue={props.value} /></div>;
}

const openIt = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  const trigger = canvasElement.querySelector<HTMLElement>('.able-DateRangeFilter-trigger');
  if (!trigger) return;
  trigger.focus();
  await userEvent.keyboard('{Enter}');
  await within(canvasElement.ownerDocument.body).findByRole('dialog');
};

/** Open on a relative range: nothing is fixed, and the footer says so. */
export const OpenRelative: Story = { tags: ['!autodocs'], parameters: { layout: 'fullscreen' }, decorators: stage, render: () => <Opened value={{ ...week, count: 14 }} />, play: openIt };
export const OpenFixed: Story = { tags: ['!autodocs'], parameters: { layout: 'fullscreen' }, decorators: stage, render: () => <Opened value={fixed} />, play: openIt };

function Saved() {
  const [value, setValue] = useState<DateSelection | null>(null);
  return (
    <I18nProvider locale="en-GB">
      <Stack gap="control">
        <DateRangeFilter label="Created" value={value} onChange={setValue} />
        <Text role="footnote" tone="secondary">Saved with this view: <code data-testid="saved">{value ? stringifyRange(value) : 'nothing'}</code></Text>
      </Stack>
    </I18nProvider>
  );
}

/** Journey: apply a ready-made range, build "last 3 weeks", then fix two dates, and clear it. */
export const KeyboardJourney: Story = {
  tags: ['!autodocs'],
  render: () => <Saved />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const saved = canvas.getByTestId('saved');
    const trigger = canvas.getByRole('button', { name: /Created/ });
    const closed = () => waitFor(async () => {
      await expect(page.queryByRole('dialog')).not.toBeInTheDocument();
      await expect(trigger).toHaveFocus();
    });
    trigger.focus();
    const field = canvasElement.querySelector<HTMLElement>('.able-DateRangeFilter')!;
    const { height } = field.getBoundingClientRect();

    // One press applies a ready-made range.
    await userEvent.keyboard('{Enter}');
    let list = await page.findByRole('radiogroup', { name: 'Ready-made ranges' });
    await expect(within(list).getByRole('radio', { name: 'Any time' })).toBeChecked();
    await waitFor(() => expect(within(list).getByRole('radio', { name: 'Any time' })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(within(list).getByRole('radio', { name: 'Last 7 days' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await closed();
    await expect(saved).toHaveTextContent('last-7-day');
    await expect(trigger).toHaveAccessibleName('Created Last 7 days');
    // The days it means are said after the name, and shown in full at any width.
    await expect(trigger).toHaveAccessibleDescription(/\d{4}$/);

    // A count of your own waits for Apply, and says what it will do.
    await userEvent.keyboard('{Enter}');
    const count = await page.findByRole('textbox', { name: 'Last' });
    await userEvent.clear(count);
    await userEvent.type(count, '10');
    await userEvent.tab();
    await waitFor(() => expect(page.getByText('Last 10 days. Moves forward each day.')).toBeVisible());
    await expect(saved).toHaveTextContent('last-7-day');
    page.getByRole('button', { name: 'Apply' }).focus();
    await userEvent.keyboard('{Enter}');
    await closed();
    await expect(saved).toHaveTextContent('last-10-day');
    await expect(field.getBoundingClientRect().height).toBe(height);

    // Changing a day makes it fixed.
    await userEvent.keyboard('{Enter}');
    const from = await page.findByRole('group', { name: 'From' });
    const parts = within(from).getAllByRole('spinbutton');
    await userEvent.click(parts[0]!);
    await userEvent.keyboard('{ArrowUp}');
    await waitFor(() => expect(page.getByText('Fixed dates. They stay as they are.')).toBeVisible());
    await userEvent.click(page.getByRole('button', { name: 'Apply' }));
    await closed();
    await expect(saved).toHaveTextContent(/^\d{4}-\d\d-\d\d\.\.\d{4}-\d\d-\d\d$/);

    // Cancel keeps what there was; Any time clears it.
    await userEvent.keyboard('{Enter}');
    (await page.findByRole('button', { name: 'Cancel' })).focus();
    await userEvent.keyboard('{Enter}');
    await closed();
    await userEvent.keyboard('{Enter}');
    list = await page.findByRole('radiogroup', { name: 'Ready-made ranges' });
    await userEvent.click(within(list).getByRole('radio', { name: 'Any time' }));
    await closed();
    await expect(saved).toHaveTextContent('nothing');
  },
};
