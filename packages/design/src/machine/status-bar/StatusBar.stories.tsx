import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { StatusBar } from './StatusBar';

const meta = {
  title: 'Machine/StatusBar',
  component: StatusBar,
  args: { machine: 'Extruder 04', state: 'running', user: 'M. Chen', clock: '14:32:09', mode: 'auto', connected: true },
  decorators: [(Story) => <div style={{ inlineSize: 'min(60rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof StatusBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Connection: Story = {
  render: args => <Stack gap="lg">
    <StatusBar {...args} />
    <StatusBar {...args} state="interlocked" mode="manual" />
    <StatusBar {...args} connected={false} lastData="14:31:02" />
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('group', { name: 'Machine status' })).toHaveTextContent('Connected');
    await expect(canvas.getByRole('status')).toHaveTextContent('Running');
  },
};
