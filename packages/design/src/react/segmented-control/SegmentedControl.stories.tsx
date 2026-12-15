import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { Segment, SegmentedControl } from './SegmentedControl';

const meta = {
  title: 'Components/SegmentedControl',
  component: SegmentedControl,
  args: { 'aria-label': 'Calendar view', defaultValue: 'week', onChange: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  render: (args) => (
    <SegmentedControl {...args}>
      <Segment value="day">Day</Segment>
      <Segment value="week">Week</Segment>
      <Segment value="month">Month</Segment>
    </SegmentedControl>
  ),
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="lg" align="start">
      {(['small', 'regular', 'large'] as const).map((size) => (
        <SegmentedControl key={size} {...args} size={size} aria-label={`Calendar view, ${size}`}>
          <Segment value="day">Day</Segment>
          <Segment value="week">Week</Segment>
          <Segment value="month">Month</Segment>
        </SegmentedControl>
      ))}
    </Stack>
  ),
};

export const WithIcons: Story = {
  render: (args) => (
    <Stack gap="lg" align="start">
      <SegmentedControl {...args} aria-label="Layout" defaultValue="list">
        <Segment value="list" icon={<Icon name="menu" />}>List</Segment>
        <Segment value="board" icon={<Icon name="settings" />}>Board</Segment>
      </SegmentedControl>
      <SegmentedControl {...args} aria-label="Direction" defaultValue="back">
        <Segment value="back" aria-label="Back" icon={<Icon name="arrow-left" />} />
        <Segment value="up" aria-label="Up" icon={<Icon name="chevron-up" />} />
        <Segment value="forward" aria-label="Forward" icon={<Icon name="arrow-right" />} />
      </SegmentedControl>
    </Stack>
  ),
};

/**
 * Sized to their labels, segments share one padding. At full width they are equal,
 * until an equal split would cut a label. Labels shorten only when no padding is left.
 */
export const UnevenLabels: Story = {
  args: { defaultValue: '84' },
  render: (args) => (
    <Stack gap="lg" align="start">
      {[
        ['Roomy', '24rem', true],
        ['Natural', '24rem', false],
        ['Tight', '14rem', true],
        ['Too tight', '11.5rem', true],
      ].map(([name, width, full]) => (
        <div key={String(name)} style={{ inlineSize: `min(${width}, 80vw)` }}>
          <SegmentedControl {...args} aria-label={`Period, ${name}`} fullWidth={Boolean(full)}>
            <Segment value="7">Week</Segment>
            <Segment value="28">4 weeks</Segment>
            <Segment value="84">12 weeks</Segment>
          </SegmentedControl>
        </div>
      ))}
    </Stack>
  ),
};

/** Full width splits the space equally: for the top of a panel or a narrow screen. */
export const FullWidth: Story = {
  args: { fullWidth: true },
  decorators: [(Story) => <div style={{ inlineSize: 'min(22rem, 88vw)' }}><Story /></div>],
};

export const States: Story = {
  render: (args) => (
    <Stack gap="lg" align="start">
      <SegmentedControl {...args} aria-label="Disabled" isDisabled>
        <Segment value="day">Day</Segment>
        <Segment value="week">Week</Segment>
        <Segment value="month">Month</Segment>
      </SegmentedControl>
      <SegmentedControl {...args} aria-label="One option unavailable" defaultValue="day">
        <Segment value="day">Day</Segment>
        <Segment value="week">Week</Segment>
        <Segment value="month" isDisabled>Month</Segment>
      </SegmentedControl>
    </Stack>
  ),
};

/** Keyboard focus lands on the selected segment. */
export const Focus: Story = {
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Segment-button[data-selected]').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: a radio group with one tab stop. Arrow keys move and select at once. */
export const KeyboardSwitch: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radiogroup', { name: 'Calendar view' })).toBeVisible();
    const week = canvas.getByRole('radio', { name: 'Week' });
    await userEvent.tab();
    await expect(week).toHaveFocus();
    await expect(week).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    const month = canvas.getByRole('radio', { name: 'Month' });
    await expect(month).toHaveFocus();
    await expect(month).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('month');
    // One is always selected: pressing the selected segment again changes nothing, and the arrows wrap.
    await userEvent.keyboard(' ');
    await expect(month).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'Day' })).toBeChecked();
  },
};
