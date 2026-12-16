'use client';
import { useState } from 'react';
import { FilterBar, type FilterValues } from './FilterBar';
import { views, filters } from '../patterns/Workspace';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/FilterBar', component: FilterBar };

const orderFilters = [
  ...filters,
  { label: 'Site', options: ['North Pier', 'East Depot', 'Harbour Road'] },
  { label: 'Driver', options: ['Ama Owusu', 'Jonas Berg', 'Priya Natarajan'] },
];
const orderViews: { name: string; value: FilterValues }[] = [
  ...views,
  { name: 'North Pier in transit', value: { Delivery: 'In transit', Site: 'North Pier' } },
  { name: 'Everything', value: {} },
];

function Orders({ initial = { Delivery: 'Ready' } }: { initial?: FilterValues }) {
  const [value, set] = useState<FilterValues>(initial);
  return <FilterBar filters={filters} views={views} value={value} onChange={set} />;
}
function Dispatch({ initial = {} }: { initial?: FilterValues }) {
  const [value, set] = useState<FilterValues>(initial);
  return (
    <FilterBar
      filters={orderFilters}
      views={orderViews}
      value={value}
      onChange={set}
      onSave={() => {}}
      style={{ inlineSize: '40rem', maxInlineSize: '100%' }}
    />
  );
}

export const Default = { render: () => <Orders /> };

/** Nothing applied: the applied row keeps its height and "Clear all" keeps its place, hidden. */
export const NoneApplied = { render: () => <Dispatch /> };

/** Three filters, three menus and saved views with names of different lengths. */
export const SeveralApplied = {
  render: () => <Dispatch initial={{ Delivery: 'In transit', Site: 'Harbour Road', Driver: 'Priya Natarajan' }} />,
};

/**
 * Applying the first filter. The play opens the Site menu, so the layout gate's
 * first target is a menu item: choosing it adds the first token, and nothing
 * above or beside the applied row may move.
 */
export const ApplyFirstFilter: StoryObj = {
  render: () => <Dispatch />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Site' }));
    await within(document.body).findByRole('menu', { name: 'Site' });
  },
};

/**
 * Switching saved view replaces the whole set: the count, the tokens and the
 * name on the saved-view button all change, and the button keeps its width.
 */
export const SwitchSavedView: StoryObj = {
  render: () => <Dispatch initial={{ Delivery: 'In transit', Site: 'North Pier' }} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.click(within(canvasElement).getByRole('button', { name: /^Saved views/ }));
    await within(document.body).findByRole('menu', { name: /^Saved views/ });
  },
};

export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const status = canvas.getByRole('status');
    await expect(status).toHaveTextContent('1 applied');
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Delivery' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Saved views, Awaiting pickup' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Clear all' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: /Remove Delivery/ })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('button', { name: 'Delivery' })).toHaveFocus();
    await expect(status).toHaveTextContent('No filters');
    // With nothing applied, "Clear all" keeps its place but leaves the tab order.
    await expect(canvas.queryByRole('button', { name: 'Clear all' })).toBeNull();
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvasElement.contains(document.activeElement)).toBe(false);
  },
};
