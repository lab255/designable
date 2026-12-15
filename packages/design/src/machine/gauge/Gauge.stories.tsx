import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { Gauge } from './Gauge';

const meta = {
  title: 'Machine/Gauge',
  component: Gauge,
  args: { label: 'Drive load', value: 62, unit: '%', normal: [35, 75], setpoint: 65, min: 0, max: 100 },
  decorators: [(Story) => <div style={{ inlineSize: 'min(17rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof Gauge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Radial: Story = { args: { variant: 'radial' } };
export const LoadLimits: Story = {
  render: args => <Stack gap="group">
    <Gauge {...args} variant="radial" />
    <Gauge {...args} />
    <Gauge {...args} value={85} />
    <Gauge {...args} quality="stale" />
    <Gauge {...args} quality="bad" />
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('status', { name: 'Drive load' })).toHaveTextContent('Normal 35 – 75 %');
  },
};
