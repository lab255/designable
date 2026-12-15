'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { AlarmList } from './AlarmList';

const pressure = { id: 'A1', time: '14:32:09', priority: 'high', source: 'PT-204', message: 'Melt pressure high' } as const;

const meta = {
  title: 'Machine/AlarmList',
  component: AlarmList,
  args: {
    alarms: [
      { id: 'A2', time: '14:32:12', priority: 'medium', source: 'FT-102', message: 'Coolant flow low' },
      pressure,
      { id: 'A3', time: '14:20:05', priority: 'low', source: 'LT-105', message: 'Additive bin low', acknowledged: true },
      { id: 'A4', time: '14:18:02', priority: 'low', source: 'TT-011', message: 'Oil temperature low', shelvedUntil: '14:48:02' },
    ],
    onAcknowledge: fn(), onShelve: fn(), onUnshelve: fn(),
  },
  decorators: [(Story) => <div style={{ inlineSize: 'min(64rem, 100%)', minInlineSize: 0 }}><Story /></div>],
  render: function Queue({ alarms, ...actions }) {
    const [rows, setRows] = useState(alarms);
    return <AlarmList {...actions} alarms={rows} onAcknowledge={id => {
      setRows(rows.map(row => row.id === id ? { ...row, acknowledged: true } : row));
      actions.onAcknowledge?.(id);
    }} onShelve={(id, minutes) => {
      setRows(rows.map(row => row.id === id ? { ...row, shelvedUntil: '14:42:09' } : row));
      actions.onShelve?.(id, minutes);
    }} onUnshelve={id => {
      setRows(rows.map(row => row.id === id ? { ...row, shelvedUntil: undefined } : row));
      actions.onUnshelve?.(id);
    }} />;
  },
} satisfies Meta<typeof AlarmList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Clear: Story = { args: { alarms: [], clearSince: '14:38' } };

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await expect(canvas.getAllByRole('alert')).toHaveLength(2);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getAllByRole('alert')[0]).toHaveTextContent('FT-102');
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getAllByRole('alert')[0]).toHaveTextContent('PT-204');
    await userEvent.tab();
    const row = canvas.getByRole('button', { name: /Actions for PT-204/ });
    await expect(row).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: /Acknowledge PT-204/ })).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(canvas.getAllByRole('alert')).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect(row).toHaveFocus();
  },
};
