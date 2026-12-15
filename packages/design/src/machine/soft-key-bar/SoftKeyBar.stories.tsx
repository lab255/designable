import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { SoftKeyBar } from './SoftKeyBar';

const meta = {
  title: 'Machine/SoftKeyBar',
  component: SoftKeyBar,
  args: { keys: [
    { id: 'overview', label: 'Overview', onPress: fn() },
    { id: 'trend', label: 'Trends', onPress: fn() },
    { id: 'events', label: 'Events', onPress: fn() },
    { id: 'service', label: 'Service', isDisabled: true, onPress: fn() },
  ], current: 'overview' },
  decorators: [(Story) => <div style={{ inlineSize: 'min(40rem, 100%)', minInlineSize: 0 }}><Story /></div>],
  render: function Navigation({ keys, current }) {
    const [page, setPage] = useState(current);
    return <SoftKeyBar current={page} keys={keys.map(key => ({ ...key, onPress() { setPage(key.id); key.onPress(); } }))} />;
  },
} satisfies Meta<typeof SoftKeyBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Overview' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await expect(canvas.getByRole('button', { name: 'Trends' })).toHaveFocus();
    await expect(args.keys[1]!.onPress).toHaveBeenCalled();
  },
};
