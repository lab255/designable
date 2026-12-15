'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { AlarmBanner } from './AlarmBanner';

const pressure = { id: 'A1', time: '14:32:09', priority: 'high', source: 'PT-204', message: 'Melt pressure high' } as const;

const meta = {
  title: 'Machine/AlarmBanner',
  component: AlarmBanner,
  args: { alarm: pressure, onAcknowledge: fn(), onShelve: fn(), onUnshelve: fn() },
  decorators: [(Story) => <div style={{ inlineSize: 'min(42rem, 100%)', minInlineSize: 0 }}><Story /></div>],
  render: function Banner({ alarm, ...actions }) {
    const [ack, setAck] = useState(false);
    const [shelf, setShelf] = useState(alarm.shelvedUntil);
    return <AlarmBanner {...actions} alarm={{ ...alarm, acknowledged: ack || alarm.acknowledged, shelvedUntil: shelf }}
      onAcknowledge={id => { setAck(true); actions.onAcknowledge?.(id); }}
      onShelve={(id, minutes) => { setShelf('14:42:09'); actions.onShelve?.(id, minutes); }}
      onUnshelve={id => { setShelf(undefined); actions.onUnshelve?.(id); }} />;
  },
} satisfies Meta<typeof AlarmBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Acknowledged: Story = { args: { alarm: { ...pressure, acknowledged: true } } };
export const Shelved: Story = { args: { alarm: { ...pressure, shelvedUntil: '14:42:09' } } };
export const ReadOnly: Story = { args: { isDisabled: true } };

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const button = canvas.getByRole('button', { name: /Acknowledge PT-204/ });
    await expect(canvas.getByRole('alert')).toHaveTextContent('Melt pressure high');
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await canvasElement.ownerDocument.fonts.ready;
    const checkLabel = async (label: string) => {
      const key = button.getBoundingClientRect();
      const text = within(button).getByText(label).getBoundingClientRect();
      await expect(Math.abs(text.left + text.width / 2 - key.left - key.width / 2)).toBeLessThanOrEqual(0.5);
      await expect(Math.abs(text.top + text.height / 2 - key.top - key.height / 2)).toBeLessThanOrEqual(0.5);
      return [key.width, key.height];
    };
    const size = await checkLabel('Acknowledge');
    await userEvent.keyboard('{Enter}');
    await expect(args.onAcknowledge).toHaveBeenCalledWith('A1');
    await expect(canvas.getByRole('status')).toHaveTextContent('Acknowledged');
    await expect(await checkLabel('Acknowledged')).toEqual(size);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('status')).toHaveTextContent('Shelved until');
  },
};
