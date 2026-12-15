import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { StatusIndicator } from './StatusIndicator';

const meta = {
  title: 'Machine/StatusIndicator',
  component: StatusIndicator,
  args: { state: 'running' },
} satisfies Meta<typeof StatusIndicator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const States: Story = {
  render: () => <Stack gap="md">
    {(['running', 'ready', 'stopped', 'fault', 'interlocked', 'offline'] as const).map(state =>
      <StatusIndicator key={state} state={state} />)}
  </Stack>,
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('Running');
  },
};
