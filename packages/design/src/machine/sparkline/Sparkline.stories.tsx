import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { Sparkline } from './Sparkline';

const samples = Array.from({ length: 48 }, (_, i) =>
  [36000000 + i * 10000, 58 + 4 * Math.sin(i / 4) + 2 * Math.cos(i) + i / 8] as const);

const meta = {
  title: 'Machine/Sparkline',
  component: Sparkline,
  args: { label: 'Return temperature', samples, unit: '°C', limits: [54, 68], precision: 1 },
  decorators: [(Story) => <div style={{ inlineSize: 'min(18rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof Sparkline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Channels: Story = {
  render: args => <Stack gap="lg">
    <span>Return temperature</span><Sparkline {...args} />
    <span>Sensor dropout</span><Sparkline {...args} samples={samples.map(([t, v], i) => [t, i > 20 && i < 30 ? null : v])} />
    <span>High return</span><Sparkline {...args} limits={[54, 58]} />
    <span>Reserve loop</span><Sparkline {...args} samples={[]} />
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('img', { name: /Return temperature.*°C/ })).toBeVisible();
  },
};
