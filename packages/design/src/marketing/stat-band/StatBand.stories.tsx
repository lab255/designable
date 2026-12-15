import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stage } from '../__fixtures__/brands';
import { Stat, StatBand } from './StatBand';

const meta = {
  title: 'Marketing/Sections/StatBand',
  component: StatBand,
  args: { children: null },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof StatBand>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Four figures. Each counts up once when the band is scrolled to; the real values are in the page throughout. */
export const Default: Story = {
  render: (args) => (
    <StatBand {...args} label="Meridian in numbers">
      <Stat value={12480} label="Machines in production" description="Across 31 countries" />
      <Stat value={99.995} suffix="%" label="Runtime availability" description="Trailing twelve months" />
      <Stat value={4} prefix="< " suffix=" µs" label="Loop jitter" description="Worst case, measured" />
      <Stat value={90} suffix=" s" label="To roll back a release" description="Fleet-wide" />
    </StatBand>
  ),
  play: async ({ canvasElement }) => {
    // Each figure is a term and its value, and the value is real text.
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('region', { name: 'Meridian in numbers' })).toBeVisible();
    await expect(canvas.getByText('Machines in production')).toBeVisible();
    await expect(canvas.getByText('12,480')).toBeVisible();
  },
};

/** With a header, on a muted ground. */
export const WithHeader: Story = {
  render: (args) => (
    <StatBand {...args} tone="muted" padding="regular" align="center" overline="A year of Tandem" title="Small numbers that add up to calmer weeks">
      <Stat value={38} suffix=" min" label="Saved each week" description="Per household, on average" />
      <Stat value={2.4} suffix="M" label="Pickups arranged" description="Without a single group chat" />
      <Stat value={4.9} label="App Store rating" description="From 41,000 families" />
    </StatBand>
  ),
};
