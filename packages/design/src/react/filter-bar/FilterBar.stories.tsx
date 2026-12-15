'use client';
import { useState } from 'react';
import { FilterBar, type FilterValues } from './FilterBar';
import { views, filters } from '../patterns/Workspace';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/FilterBar', component: FilterBar };
function Orders() {
  const [value, set] = useState<FilterValues>({ Delivery: 'Ready' });
  return <FilterBar filters={filters} views={views} value={value} onChange={set} />;
}
export const Default = { render: () => <Orders /> };
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('button', { name: /Remove Delivery/ })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(within(canvasElement).getByRole('button', { name: 'Delivery' })).toHaveFocus();
  },
};
