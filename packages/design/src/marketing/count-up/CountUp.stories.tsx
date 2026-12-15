import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { Text } from '../../react/text/Text';
import { Spacer } from '../__fixtures__/brands';
import { CountUp } from './CountUp';

const meta = {
  title: 'Marketing/Motion/CountUp',
  component: CountUp,
  args: { value: 12480 },
} satisfies Meta<typeof CountUp>;

export default meta;
type Story = StoryObj<typeof meta>;

/** On screen when the page opens, so it is simply the value: nothing counts in front of you unasked. */
export const Default: Story = {
  render: (args) => <Text role="display2" numeric><CountUp {...args} /></Text>,
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText('12,480')).toBeVisible();
  },
};

export const Formats: Story = {
  render: () => (
    <Stack gap="lg" align="center">
      <Text role="title1" numeric><CountUp value={99.995} suffix="%" /></Text>
      <Text role="title1" numeric><CountUp value={4} prefix="< " suffix=" µs" /></Text>
      <Text role="title1" numeric><CountUp value={2.4} format={{ notation: 'compact', maximumFractionDigits: 1 }} suffix="M" /></Text>
      <Text role="title1" numeric><CountUp value={1840} format={{ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }} /></Text>
    </Stack>
  ),
};

/** Below the fold it counts once, when scrolled to. The final value holds the space throughout, so nothing shifts. */
export const OnScroll: Story = {
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <Stack gap="none" align="center">
      <Spacer size="100vh">Scroll down.</Spacer>
      <Text role="display1" numeric><CountUp {...args} /></Text>
      <Text tone="secondary">machines running Meridian tonight</Text>
      <Spacer size="60vh" />
    </Stack>
  ),
};
