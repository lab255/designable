'use client';
import { useState } from 'react';
import { Button, DataGrid } from '../index';
import { orders, columns } from '../patterns/Workspace';
import { expect, userEvent, within } from 'storybook/test';
import type { StoryObj } from '@storybook/react-vite';
export default { title: 'Components/DataGrid', component: DataGrid };
const props = { label: 'orders', columns, rows: orders, pinned: true };
export const Default = {
  render: (_args: unknown, { globals }: { globals: Record<string, unknown> }) => (
    <DataGrid
      {...props}
      style={{ inlineSize: globals.kits === 'all' ? '100%' : 'min(52rem, 80vw)', maxInlineSize: '100%' }}
      details={(row) => 'Pickup at North Pier · ' + row.buyer}
    />
  ),
};
export const Compact = { render: () => <DataGrid {...props} density="compact" selectable={false} /> };
export const TenThousand = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <DataGrid
      {...props}
      density="compact"
      rows={Array.from({ length: 10000 }, (_, i) => ({ ...orders[i % orders.length]!, id: String(i + 1) }))}
    />
  ),
};
export const Loading = { render: () => <DataGrid {...props} loading /> };
function Recovery({ state }: { state: 'empty' | 'error' | 'filtered' }) {
  const [resolved, set] = useState(false);
  const recover = () => set(true);
  return resolved ? (
    <DataGrid {...props} />
  ) : (
    <DataGrid
      {...props}
      rows={[]}
      error={state === 'error' ? 'Connection lost. Your orders are safe.' : undefined}
      onRetry={recover}
      filterSummary={state === 'filtered' ? 'Awaiting payment' : undefined}
      onClearFilters={recover}
      emptyAction={<Button onPress={recover}>Import orders</Button>}
    />
  );
}
export const Empty = { render: () => <Recovery state="empty" /> };
export const NoResults = { render: () => <Recovery state="filtered" /> };
export const Error = { render: () => <Recovery state="error" /> };
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const row = await c.findByRole('row', { name: /4218/ });
    await expect(c.getByRole('button', { name: 'Details for #4218' })).toBeVisible();
    if (c.queryByRole('region')) {
      await expect(c.getByRole('slider', { name: 'Resize Order' })).toBeInTheDocument();
    } else {
      await expect(c.getByRole('button', { name: 'Sort' })).toBeVisible();
    }
    await expect(c.getByRole('checkbox', { name: /^Select (Details for )?#4218$/ })).toBeInTheDocument();
    for (let i = 0; i < 10 && document.activeElement !== row; i++) await userEvent.tab();
    await expect(row).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await c.findByText('1 selected');
  },
};
export const SortAndResize: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await c.findByRole('grid');
    if (!c.queryByRole('region')) return;
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowUp}{ArrowRight}');
    const button = c.getByRole('button', { name: 'Order' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(button.closest('[role=columnheader]')).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.keyboard('{ArrowRight}');
    const resize = c.getByRole('slider', { name: 'Resize Order' }) as HTMLInputElement;
    await expect(resize).toHaveFocus();
    const start = Number(resize.value);
    await userEvent.keyboard('{Enter}{ArrowRight}{Enter}');
    await expect(Number(resize.value)).toBeGreaterThan(start);
  },
};
