'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { parseDate, parseTime, Time } from '@internationalized/date';
import { expect, userEvent, within } from 'storybook/test';
import { TextField } from '../field/TextField';
import { I18nProvider } from '../inputs';
import { Stack } from '../layout/Layout';
import { DateField, TimeField } from './DateField';

const meta = {
  title: 'Components/DateField',
  component: DateField,
  subcomponents: { TimeField },
  args: { label: 'Date of birth' },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(18rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof DateField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { description: 'As it appears on your passport.' } };

export const Times: Story = {
  render: () => (
    <Stack gap="group">
      <TimeField label="Shift starts" defaultValue={parseTime('06:00')} />
      <I18nProvider locale="en-GB"><TimeField label="Shift ends" defaultValue={parseTime('14:30')} description="24-hour clock, from the locale." /></I18nProvider>
    </Stack>
  ),
};

/** It lines up with the fields around it. */
export const BesideText: Story = {
  render: () => (
    <Stack gap="group">
      <TextField label="Serial number" defaultValue="AX-20418" />
      <DateField label="Installed on" defaultValue={parseDate('2024-11-06')} />
      <TimeField label="Installed at" />
    </Stack>
  ),
};

export const Sizes: Story = {
  render: () => (
    <Stack gap="group">
      <DateField size="small" label="Small" defaultValue={parseDate('2026-03-18')} />
      <DateField label="Regular" defaultValue={parseDate('2026-03-18')} />
      <DateField size="large" label="Large" defaultValue={parseDate('2026-03-18')} />
    </Stack>
  ),
};

export const States: Story = {
  render: () => (
    <Stack gap="group">
      <DateField label="Required" isRequired />
      <DateField label="Invalid" isInvalid defaultValue={parseDate('2031-03-18')} errorMessage="Enter a date in the past." />
      <DateField label="Disabled" isDisabled defaultValue={parseDate('2026-03-18')} />
      <DateField label="Read only" isReadOnly defaultValue={parseDate('2026-03-18')} />
    </Stack>
  ),
};

/** Journey: digits fill each part and move on; the arrow keys correct one. */
export const TypeADate: Story = {
  tags: ['!autodocs'],
  render: () => (
    <I18nProvider locale="en-GB">
      <Stack gap="group">
        <DateField label="Date of birth" isRequired maxValue={parseDate('2026-01-01')} />
        <TimeField label="Opening time" minValue={new Time(8)} maxValue={new Time(18)} errorMessage="We are open from 08:00 to 18:00." />
      </Stack>
    </I18nProvider>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('spinbutton', { name: /day, Date of birth/ })).toHaveFocus();
    await userEvent.keyboard('04071988');
    const group = canvas.getByRole('group', { name: /Date of birth/ });
    await expect(group).toHaveTextContent('04/07/1988');
    await expect(canvas.getByRole('spinbutton', { name: /year, Date of birth/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowUp}');
    await expect(group).toHaveTextContent('04/08/1988');
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('0730');
    await userEvent.tab();
    await expect(await canvas.findByText('We are open from 08:00 to 18:00.')).toBeVisible();
    await expect(canvas.getByRole('spinbutton', { name: /hour/ })).toHaveAccessibleDescription(/We are open/);
  },
};
