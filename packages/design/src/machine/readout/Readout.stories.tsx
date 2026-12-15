import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { Readout } from './Readout';

const meta = {
  title: 'Machine/Readout',
  component: Readout,
  args: { label: 'Melt pressure', value: 148.6, unit: 'bar', limits: [120, 160], trend: 'rising', setpoint: 145 },
  decorators: [(Story) => <div style={{ inlineSize: 'min(19rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof Readout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Quality: Story = {
  render: args => <Stack gap="group">
    <Readout {...args} trend="steady" />
    <Readout {...args} quality="stale" />
    <Readout {...args} quality="bad" value={null} />
    <Readout {...args} value={168.4} />
    <Readout {...args} value={116.2} trend="falling" />
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const channel = canvas.getByRole('status', { name: 'Melt pressure' });
    await expect(channel).toHaveTextContent('148.6');
    await expect(channel).toHaveAttribute('aria-live', 'polite');
  },
};
