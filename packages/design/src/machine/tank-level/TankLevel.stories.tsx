import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { TankLevel } from './TankLevel';

const meta = {
  title: 'Machine/TankLevel',
  component: TankLevel,
  args: { label: 'Coolant', value: 365, capacity: 500, unit: 'L', limits: [80, 450] },
  decorators: [(Story) => <div style={{ inlineSize: 'min(18rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof TankLevel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Levels: Story = {
  render: args => <Stack gap="lg">
    <TankLevel {...args} />
    <TankLevel {...args} value={32} />
    <TankLevel {...args} value={500} />
    <TankLevel {...args} quality="stale" />
    <TankLevel {...args} quality="bad" />
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('status', { name: 'Coolant' })).toHaveTextContent('365 L');
  },
};
