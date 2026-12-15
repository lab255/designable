'use client';

import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from 'react-aria-components';
import { InterlockList } from './InterlockList';

const meta = {
  title: 'Machine/InterlockList',
  component: InterlockList,
  args: {
    items: [
      { id: 'water', label: 'Coolant circulating', state: 'met' },
      { id: 'guard', label: 'Access door closed', state: 'blocked', detail: 'East panel open' },
      { id: 'drive', label: 'Drive ready', state: 'unknown' },
    ],
  },
  decorators: [(Story) => <div style={{ inlineSize: 'min(25rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof InterlockList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Empty: Story = { args: { items: [] } };
export const Ready: Story = { args: { items: meta.args.items.map(item => ({ id: item.id, label: item.label, state: 'met' })) } };

/** Refreshing feedback is read-only. It cannot override a permissive. */
export const RefreshFeedback: Story = {
  render: function Feedback({ items }) {
    const [connected, setConnected] = useState(false);
    return <div style={{ display: 'grid', gap: 'var(--able-space-lg)' }}>
      <InterlockList items={items.map(item => connected && item.id === 'drive' ? { ...item, state: 'met' } : item)} />
      <Button className="able-MachineKey" onPress={() => setConnected(true)}>Refresh feedback</Button>
    </div>;
  },
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await userEvent.tab();
    await expect(panel.getByRole('button', { name: 'Refresh feedback' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(panel.getByRole('status')).toHaveTextContent('2 of 3 met');
    await expect(panel.getByRole('list')).toHaveTextContent('Blocked');
  },
};

export const Semantics: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getByRole('status')).toHaveTextContent('1 of 3 met');
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
  },
};
