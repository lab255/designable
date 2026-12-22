'use client';
import { useState } from 'react';
import {
  Button,
  DataGrid,
  Inline,
  Text,
  Stack,
  SegmentedControl,
  Segment,
  type DataColumn,
  type DataGridViewState,
  type SkeletonProps,
} from '../index';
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
/** Each order opens to its pickup details. Click a row or its checkbox to select it; Shift-click
 * another to select the run between them, and Ctrl-click (Command-click on a Mac) to add or remove one. */
export const Default = {
  render: (_args: unknown, { globals }: { globals: Record<string, unknown> }) => (
    <DataGrid
      {...props}
      style={{ inlineSize: globals.kits === 'all' ? '100%' : 'min(60rem, 88vw)', maxInlineSize: '100%' }}
      details={(row) => 'Pickup at North Pier · ' + row.buyer}
    />
  ),
};
export const ShiftSelect: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await c.findByRole('grid');
    const boxes = () => canvasElement.querySelectorAll<HTMLElement>('[role=row][data-key] .able-Checkbox');
    // One user session, so the held Shift carries from the keyboard into the second click.
    const user = userEvent.setup();
    await user.click(boxes()[0]!);
    await user.keyboard('{Shift>}');
    await user.click(boxes()[2]!);
    await user.keyboard('{/Shift}');
    await expect(await c.findByText('3 selected')).toBeVisible();
    const rows = canvasElement.querySelectorAll('[role=row][data-key]');
    await expect(rows[1]).toHaveAttribute('aria-selected', 'true');
    await expect(rows[3]).toHaveAttribute('aria-selected', 'false');
    // The disclosure leads the name and keeps its own gap: the chevron's box ends before the number starts.
    if (c.queryByRole('region')) {
      const toggle = c.getByRole('button', { name: 'Details for #4218' }).getBoundingClientRect();
      const name = c.getByText('#4218').getBoundingClientRect();
      const rtl = getComputedStyle(canvasElement).direction === 'rtl';
      await expect(rtl ? toggle.left - name.right : name.left - toggle.right).toBeGreaterThanOrEqual(0);
      const header = c.getByRole('button', { name: 'Order' }).getBoundingClientRect();
      await expect(Math.abs((rtl ? header.right - name.right : header.left - name.left))).toBeLessThanOrEqual(1);
    }
  },
};
const compactColumns = columns.map((column) => ({ ...column, sortable: true }));
function CompactOrders() {
  const [rows, setRows] = useState(orders);
  return (
    <DataGrid
      {...props}
      columns={compactColumns}
      density="compact"
      selectable={false}
      rows={rows}
      onReorder={setRows}
    />
  );
}

/** Sort or filter from a heading. Return to Custom order to drag a row or use its Move menu. */
export const Compact: StoryObj = { render: () => <CompactOrders /> };
/** Check a delivery filter, sort, then return to custom order with the filter still applied. */
export const CompactKeyboard: StoryObj = {
  ...Compact,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const table = !!c.queryByRole('region');
    const options = c.getByRole('button', { name: table ? 'Delivery options' : 'Sort and filter' });
    if (table) {
      await tabTo(await c.findByRole('row', { name: /4218/ }));
      await userEvent.keyboard('{ArrowUp}');
      for (let i = 0; i < 10 && document.activeElement !== options; i++) await userEvent.keyboard('{ArrowRight}');
      await expect(options).toHaveFocus();
    } else await tabTo(options);
    await userEvent.keyboard('{Enter}');
    const dialog = within(await within(document.body).findByRole('dialog'));
    const ready = dialog.getByRole('checkbox', { name: 'Ready' });
    await tabTo(ready);
    await userEvent.keyboard(' ');
    await expect(ready).toBeChecked();
    const ascending = dialog.getByRole('radio', { name: 'Ascending' });
    await tabTo(ascending, true);
    await userEvent.keyboard(' ');
    await expect(ascending).toBeChecked();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(options).toHaveFocus());
    await expect(c.getByText('2 orders')).toBeVisible();
    await expect(canvasElement.querySelector('.able-DataGrid')).not.toHaveAttribute('data-reorderable');
    await tabTo(c.getByRole('button', { name: 'Custom order' }), true);
    await userEvent.keyboard('{Enter}');
    await expect(await c.findByRole('button', { name: 'Move #4218' })).toBeEnabled();
    await expect(c.getByRole('button', { name: 'Drag #4216' })).toBeEnabled();
    await expect(c.getByText('2 orders')).toBeVisible();
  },
};

const archive = Array.from({ length: 10000 }, (_, i) => ({ ...orders[i % orders.length]!, id: String(i + 1) }));
/** Ten thousand orders, a thousand to a page. Only the rows on screen are rendered, so a long page
 * scrolls as smoothly as a short one; choose the page size below the grid. */
export const TenThousand: StoryObj = {
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await c.findByRole('grid');
    await checkSelectionColumn(canvasElement);
    await expect(c.getByText('1–1,000 of 10,000')).toBeVisible();
    await expect(canvasElement.querySelectorAll('[role=row][data-key]').length).toBeLessThan(200);
    const field = c.getByRole('textbox', { name: 'Page number' });
    await userEvent.click(field);
    await userEvent.clear(field);
    await userEvent.keyboard('7{Enter}');
    await expect(await c.findByText('6,001–7,000 of 10,000')).toBeVisible();
    // Leave focus outside the page field: stepping back from it into a grid enters at the last row,
    // which scrolls a thousand rows and is not what this story shows.
    field.blur();
  },
  parameters: { layout: 'fullscreen' },
  render: () => (
    <DataGrid
      {...props}
      density="compact"
      virtualized
      pagination
      pageSizeOptions={[1000, 250, 5000]}
      rows={archive}
    />
  ),
};
const animations = ['pulse', 'wave', 'stagger', 'none'] as const;
function LoadingOrders() {
  const [animation, setAnimation] = useState<NonNullable<SkeletonProps['animation']>>('pulse');
  return (
    <Stack gap="md" style={{ inlineSize: 'min(60rem, 100%)' }}>
      <SegmentedControl
        aria-label="Loading animation"
        value={animation}
        onChange={(v) => setAnimation(v as typeof animation)}
        size="small"
      >
        {animations.map((a) => (
          <Segment key={a} value={a}>
            {{ pulse: 'Pulse', wave: 'Wave', stagger: 'Stagger', none: 'Still' }[a]}
          </Segment>
        ))}
      </SegmentedControl>
      <DataGrid {...props} loading loadingAnimation={animation} />
    </Stack>
  );
}
/** Placeholders take the shape of the rows they stand for. Pick how they move: a slow pulse, a wave
 * that sweeps across, a stagger that runs down the rows, or none. Reduced motion always holds them still. */
export const Loading = { render: () => <LoadingOrders /> };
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
const placed = ['2026-05-04', '2026-05-05', '2026-05-07', '2026-05-07', '2026-05-08'];
type Dated = (typeof orders)[number] & { placed: string };
const dated: Dated[] = orders.map((o, i) => ({ ...o, placed: placed[i]! }));
const datedColumns: DataColumn<Dated>[] = [
  ...(columns as unknown as DataColumn<Dated>[]),
  { id: 'placed', label: 'Placed', value: (r) => r.placed, sortable: true, filter: 'date' },
];
/** Each column's menu has one sort row and the filter that suits it: text contains for names, a pick
 * list for status, a range for totals and dates. These filters leave nothing to show. */
export const NoResults: StoryObj = {
  render: () => (
    <DataGrid
      label="orders"
      rows={dated}
      columns={datedColumns}
      style={{ inlineSize: 'min(60rem, 100%)' }}
      defaultViewState={{ filters: { status: { values: ['Delivered'] }, amount: { min: 200 } } }}
    />
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await expect(await c.findByText(/No matches for Delivery: Delivered, Total \(USD\): from 200/)).toBeVisible();
    if (!c.queryByRole('region')) return;
    await userEvent.click(c.getByRole('button', { name: 'Total (USD) options, filtered' }));
    const body = within(document.body);
    const dialog = await body.findByRole('dialog', { name: 'Total (USD) options' });
    const sort = within(dialog).getByRole('radiogroup', { name: 'Sort Total (USD)' });
    const ascending = within(sort).getByRole('radio', { name: 'Ascending' });
    await userEvent.click(ascending);
    await expect(ascending).toBeChecked();
    await userEvent.click(ascending);
    await expect(ascending).not.toBeChecked();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Clear filter' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    await expect(await c.findByRole('row', { name: /4215/ })).toBeVisible();
  },
};
/** When the source itself is filtered and returns nothing, the grid names the filter and offers to clear it. */
export const NoResultsFromSource = { render: () => <Recovery state="filtered" /> };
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
    await userEvent.keyboard('{ArrowUp}{ArrowRight}');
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

function Queue({
  paged = false,
  selected = false,
  reorder = false,
  handle,
  handleSide,
}: {
  paged?: boolean;
  selected?: boolean;
  reorder?: boolean;
  handle?: 'grip' | 'edge';
  handleSide?: 'start' | 'top' | 'end';
}) {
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
      onReorder={reorder ? setRows : undefined}
      handle={handle}
      handleSide={handleSide}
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
/** Drag a row by its handle and the others slide aside to show where it will land. The handle is the
 * first column; the Move menu at the end of each row does the same without dragging. */
export const CustomOrder = { render: () => <Queue reorder /> };
/** The edge handle: a quiet strip down the start of each row, and of each card in the narrow list, is the grip. */
export const EdgeHandle = { render: () => <Queue reorder handle="edge" /> };
/** `handleSide="top"`: in the narrow list the strip runs along the top of each card. A table row keeps it at the start. */
export const EdgeHandleTop = { render: () => <Queue reorder handle="edge" handleSide="top" /> };
/** `handleSide="end"`: the strip runs down the end of each row, after the Move menu. */
export const EdgeHandleEnd = { render: () => <Queue reorder handle="edge" handleSide="end" /> };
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
    } else await userEvent.keyboard('{ArrowRight}{End}');
    await expect(c.getByRole('button', { name: 'Move #4218' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const down = await within(document.body).findByRole('menuitem', { name: 'Move down' });
    await waitFor(() => expect(down).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(canvasElement.querySelector('[role=row][data-key]')).toHaveAttribute('data-key', '4217'),
    );
    const move = c.getByRole('button', { name: 'Move #4218' });
    await expect(c.getByText('Moved #4218 after #4217')).toHaveAttribute('role', 'status');
    // GridList returns focus to the moved row. Table restores its menu trigger.
    await waitFor(() => expect(c.queryByRole('region') ? move : c.getByRole('row', { name: /4218/ })).toHaveFocus());
    // The drag handle leads the row, before the checkbox.
    const row = c.getByRole('row', { name: /4218/ });
    const first = row.querySelector('[role=gridcell], .able-DataGrid-grip')!;
    await expect(within(first.closest('[role=gridcell]') ?? row).getAllByRole('button')[0]).toHaveAccessibleName(
      'Drag #4218',
    );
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
      await userEvent.keyboard('{ArrowUp}{ArrowRight}{ArrowRight}');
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
  filters: { status: { values: ['Ready'] } },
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
    const headerBounds = () =>
      Array.from(canvasElement.querySelectorAll('.able-DataGrid-bar'), (node) => {
        const { top, width, height } = node.getBoundingClientRect();
        return { top, width, height };
      });
    const savedBounds = headerBounds();
    await tabTo(c.getByRole('button', { name: 'All orders' }));
    await userEvent.keyboard('{Enter}');
    await c.findByText('1–5 of 5');
    await expect(headerBounds()).toEqual(savedBounds);
    await tabTo(c.getByRole('button', { name: 'Restore view' }));
    await userEvent.keyboard('{Enter}');
    await checkSaved();
    await expect(headerBounds()).toEqual(savedBounds);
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
