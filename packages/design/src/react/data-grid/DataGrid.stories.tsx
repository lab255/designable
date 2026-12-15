'use client';
import { useState } from 'react';
import { Button, DataGrid, Inline, Text, Stack, type DataGridViewState } from '../index';
import { orders, columns } from '../patterns/Workspace';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import type { StoryObj } from '@storybook/react-vite';
export default { title: 'Components/DataGrid', component: DataGrid };
const props = { label: 'orders', columns, rows: orders, pinned: true };
// Measure the painted checkboxes across the header and every mounted row.
async function checkSelectionColumn(canvas: HTMLElement) {
  await document.fonts.ready;
  await waitFor(() => {
    for (const table of canvas.querySelectorAll('.able-DataGrid-table')) {
      const scroll = table.closest('.able-DataGrid-scroll')!;
      expect(scroll.scrollWidth).toBeLessThanOrEqual(Math.max(scroll.clientWidth, Math.ceil(table.getBoundingClientRect().width)));
      const centre = (node: Element) => {
        const box = node.getBoundingClientRect();
        return box.x + box.width / 2;
      };
      const header = table.querySelector('[role=columnheader] .able-Checkbox-box');
      const rows = table.querySelectorAll('[role=gridcell] .able-Checkbox-box');
      expect(header).toBeVisible();
      expect(rows.length).toBeGreaterThan(0);
      // A missing density token can collapse every box to its border in the six-kit gallery.
      const target = parseFloat(getComputedStyle(header!).getPropertyValue('--able-hit-target'));
      expect(header!.getBoundingClientRect().width).toBeGreaterThanOrEqual(target / 2);
      const offsets = Array.from(rows, (row) => Math.abs(centre(row) - centre(header!)));
      expect(Math.max(...offsets)).toBeLessThanOrEqual(0.5);
    }
  });
}
export const Default = {
  render: (_args: unknown, { globals }: { globals: Record<string, unknown> }) => (
    <DataGrid
      {...props}
      style={{ inlineSize: globals.kits === 'all' ? '100%' : 'min(60rem, 88vw)', maxInlineSize: '100%' }}
      details={(row) => 'Pickup at North Pier · ' + row.buyer}
    />
  ),
};
export const Compact = { render: () => <DataGrid {...props} density="compact" selectable={false} /> };
export const TenThousand: StoryObj = {
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await within(canvasElement).findByRole('grid');
    await checkSelectionColumn(canvasElement);
  },
  parameters: { layout: 'fullscreen' },
  render: () => (
    <DataGrid
      {...props}
      density="compact"
      virtualized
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
    if (globals.kits === 'all') return checkSelectionColumn(canvasElement);
    const c = within(canvasElement);
    const row = await c.findByRole('row', { name: /4218/ });
    await expect(c.getByRole('button', { name: 'Details for #4218' })).toBeVisible();
    if (c.queryByRole('region')) {
      await expect(c.getByRole('slider', { name: 'Resize Order' })).toBeInTheDocument();
    } else {
      await expect(c.getByRole('button', { name: 'Sort and filter' })).toBeVisible();
    }
    await expect(c.getByRole('checkbox', { name: /^Select (Details for )?#4218$/ })).toBeInTheDocument();
    for (let i = 0; i < 10 && document.activeElement !== row; i++) await userEvent.tab();
    await expect(row).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await c.findByText('1 selected');
    await checkSelectionColumn(canvasElement);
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
    await userEvent.keyboard('{ArrowUp}{ArrowRight}{ArrowRight}');
    const button = c.getByRole('button', { name: 'Order' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(button.closest('[role=columnheader]')).toHaveAttribute('aria-sort', 'ascending');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    const resize = c.getByRole('slider', { name: 'Resize Order' }) as HTMLInputElement;
    await expect(resize).toHaveFocus();
    const start = Number(resize.value);
    await userEvent.keyboard('{Enter}{ArrowRight}{Enter}');
    await expect(Number(resize.value)).toBeGreaterThan(start);
  },
};

function Queue({ paged = false, selected = false }: { paged?: boolean; selected?: boolean }) {
  const [rows, setRows] = useState(() =>
    paged
      ? Array.from({ length: 37 }, (_, i) => ({ ...orders[i % orders.length]!, id: String(4218 - i) }))
      : orders,
  );
  const [sort, setSort] = useState<import('react-aria-components').SortDescriptor>();
  const [ids, setIds] = useState(() => new Set(selected ? rows.map((r) => r.id) : []));
  return (
    <DataGrid
      {...props}
      rows={rows}
      selectedIds={ids}
      onSelectionChange={setIds}
      onReorder={setRows}
      sort={sort}
      onSortChange={setSort}
      onClearSort={() => setSort(undefined)}
      pagination={paged}
      pageSizeOptions={[5, 10, 20]}
      virtualized={false}
      style={{ inlineSize: 'min(60rem,100%)' }}
      bulkActions={(selected, clear) => (
        <Button
          variant="solid"
          onPress={() => {
            setRows(rows.map((row) => (selected.has(row.id) ? { ...row, status: 'In transit' } : row)));
            clear();
          }}
        >
          Mark in transit
        </Button>
      )}
    />
  );
}
export const CustomOrder = { render: () => <Queue /> };
export const Paginated = { render: () => <Queue paged /> };
export const ClearSelection = { render: () => <Queue selected /> };
export const Wave = { render: () => <DataGrid {...props} loading loadingAnimation="wave" /> };
export const Stagger = { render: () => <DataGrid {...props} loading loadingAnimation="stagger" /> };
async function tabTo(target: HTMLElement, shift = false) {
  for (let n = 0; n < 20 && document.activeElement !== target; n++) await userEvent.tab({ shift });
  await expect(target).toHaveFocus();
}
export const Range: StoryObj = {
  ...Paginated,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return checkSelectionColumn(canvasElement);
    const c = within(canvasElement);
    const row = await c.findByRole('row', { name: /4217/ });
    await tabTo(c.getByRole('row', { name: /4218/ }));
    await userEvent.keyboard('{ArrowDown} ');
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
    await expect(c.getByText('3 selected')).toBeVisible();
    await checkSelectionColumn(canvasElement);
    const band = c.getAllByRole('row', { selected: true });
    await expect(band).toHaveLength(3);
    const edges = band.map((row) => getComputedStyle(row, '::after'));
    await expect(parseFloat(edges[0]!.borderBlockStartWidth)).toBeGreaterThan(0);
    await expect(edges[0]!.borderBlockEndWidth).toBe('0px');
    await expect(edges[1]!.borderBlockStartWidth).toBe('0px');
    await expect(edges[1]!.borderBlockEndWidth).toBe('0px');
    await expect(edges[2]!.borderBlockStartWidth).toBe('0px');
    await expect(parseFloat(edges[2]!.borderBlockEndWidth)).toBeGreaterThan(0);
    await tabTo(c.getByRole('button', { name: 'Next page' }));
    await userEvent.keyboard('{Enter}');
    await expect(c.getByText('6–10 of 37')).toBeVisible();
    await expect(c.getByText('3 selected')).toBeVisible();
    await checkSelectionColumn(canvasElement);
  },
};

export const MoveWithoutDragging: StoryObj = {
  ...CustomOrder,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await tabTo(await c.findByRole('row', { name: /4218/ }));
    if (!c.queryByRole('region')) {
      await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
    } else await userEvent.keyboard('{ArrowRight}{End}{ArrowRight}');
    await expect(c.getByRole('button', { name: 'Move #4218' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const down = await within(document.body).findByRole('menuitem', { name: 'Move down' });
    await waitFor(() => expect(down).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(canvasElement.querySelector('[role=row][data-key]')).toHaveAttribute('data-key', '4217'),
    );
    const move = c.getByRole('button', { name: 'Move #4218' });
    // GridList returns focus to the moved row. Table restores its menu trigger.
    await waitFor(() => expect(c.queryByRole('region') ? move : c.getByRole('row', { name: /4218/ })).toHaveFocus());
    const cell = move.closest('[role=gridcell]');
    if (cell?.closest('table')) {
      const drag = cell.querySelector('button')!.getBoundingClientRect();
      const bounds = cell.getBoundingClientRect();
      const rtl = getComputedStyle(cell).direction === 'rtl';
      await expect(rtl ? bounds.right - drag.right : drag.left - bounds.left).toBeGreaterThanOrEqual(24);
    }
  },
};
export const ColumnFilter: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const desktop = c.queryByRole('region');
    if (desktop) {
      await tabTo(await c.findByRole('row', { name: /4218/ }));
      await userEvent.keyboard('{ArrowUp}{ArrowRight}{ArrowRight}{ArrowRight}');
      await expect(c.getByRole('button', { name: 'Order options' })).toHaveFocus();
    } else await tabTo(c.getByRole('button', { name: 'Sort and filter' }));
    await userEvent.keyboard('{Enter}');
    const field = await within(document.body).findByRole('searchbox', { name: 'Filter Order' });
    await tabTo(field);
    await userEvent.keyboard('4216');
    await waitFor(() => expect(canvasElement.querySelectorAll('[role=row][data-key]')).toHaveLength(1));
    await tabTo(within(document.body).getByRole('button', { name: 'Done' }));
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(c.getByRole('row', { name: /4216/ })).toBeVisible());
  },
};
export const PageSize: StoryObj = {
  ...Paginated,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await tabTo(await c.findByRole('button', { name: '5 per page' }));
    await userEvent.keyboard('{Enter}');
    const next = await within(document.body).findByRole('menuitemradio', { name: '10 per page' });
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(next).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await expect(await c.findByText('1–10 of 37')).toBeVisible();
  },
};

const dispatchView: DataGridViewState = {
  hiddenColumns: ['status'],
  columnWidths: { amount: 170 },
  columnOrder: ['order', 'amount', 'buyer', 'status'],
  density: 'compact',
  sort: { column: 'amount', direction: 'descending' },
  filters: { status: 'Ready' },
  pageSize: 2,
};

export const DefaultView: StoryObj = {
  render: () => <DataGrid {...props} defaultViewState={dispatchView} />,
};

function SavedGrid() {
  const [saved, save] = useState(JSON.stringify(dispatchView));
  const [view, apply] = useState<Partial<DataGridViewState>>(dispatchView);
  return (
    <Stack gap="md" style={{ inlineSize: 'min(54rem, 100%)' }}>
      <Inline justify="between">
        <Text role="title3">Dispatch queue</Text>
        <Inline gap="xs">
          <Button size="small" onPress={() => apply({})}>
            All orders
          </Button>
          <Button size="small" onPress={() => apply(JSON.parse(saved))}>
            Restore view
          </Button>
          <Button size="small" variant="solid" onPress={() => save(JSON.stringify(view))}>
            Save view
          </Button>
        </Inline>
      </Inline>
      <DataGrid {...props} pagination pageSizeOptions={[5, 2]} viewState={view} onViewStateChange={apply} />
    </Stack>
  );
}
export const SavedView: StoryObj = {
  render: () => <SavedGrid />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return checkSelectionColumn(canvasElement);
    const c = within(canvasElement);
    const checkSaved = async () => {
      await c.findByText('1–2 of 2');
      await checkSelectionColumn(canvasElement);
      await expect(canvasElement.querySelector('.able-DataGrid')).toHaveAttribute('data-able-density', 'compact');
      await expect(canvasElement.querySelector('[role=row][data-key]')).toHaveAttribute('data-key', '4216');
      if (c.queryByRole('region')) {
        await expect(c.queryByRole('columnheader', { name: 'Delivery' })).toBeNull();
        await expect(c.getByRole('columnheader', { name: 'Total (USD)' })).toHaveAttribute(
          'aria-sort',
          'descending',
        );
        await expect(c.getAllByRole('columnheader')[2]).toHaveAccessibleName('Total (USD)');
      }
    };
    await checkSaved();
    await tabTo(c.getByRole('button', { name: 'All orders' }));
    await userEvent.keyboard('{Enter}');
    await c.findByText('1–5 of 5');
    await tabTo(c.getByRole('button', { name: 'Restore view' }));
    await userEvent.keyboard('{Enter}');
    await checkSaved();
    await tabTo(c.getByRole('button', { name: '2 per page' }));
    await userEvent.keyboard('{Enter}');
    await within(document.body).findByRole('menuitemradio', { name: '5 per page' });
    await userEvent.keyboard('{Home}{Enter}');
    await c.findByRole('button', { name: '5 per page' });
    await tabTo(c.getByRole('button', { name: 'Save view' }), true);
    await userEvent.keyboard('{Enter}{Shift>}{Tab}{Tab}{/Shift}{Enter}');
    await c.findByText('1–5 of 5');
    await userEvent.keyboard('{Tab}{Enter}');
    await checkSaved();
    await expect(c.getByRole('button', { name: '5 per page' })).toBeVisible();
  },
};

export const ColumnOrder: StoryObj = {
  ...DefaultView,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    if (!c.queryByRole('region')) return;
    const display = c.getByRole('button', { name: 'Display' });
    await tabTo(display);
    await userEvent.keyboard('{Enter}');
    const body = within(document.body);
    const earlier = await body.findByRole('button', { name: 'Move Customer earlier' });
    await tabTo(earlier);
    await userEvent.keyboard('{Enter}');
    const later = body.getByRole('button', { name: 'Move Customer later' });
    await waitFor(() => expect(later).toHaveFocus());
    await expect(earlier).toBeDisabled();
    await expect(body.getByText('Customer, column 2 of 4')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(display).toHaveFocus());
    await expect(c.getAllByRole('columnheader')[2]).toHaveAccessibleName('Customer');
  },
};
