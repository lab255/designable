'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Icon } from '../icon/Icon';
import { Button } from '../button/Button';
import { Table, TableHeader, TableBody, Column, Row, Cell, EmptyState, type SortDescriptor } from '../overlays';

export default { title: 'Components/Table', component: Table } satisfies Meta<typeof Table>;
type Story = StoryObj<typeof Table>;

const projects = [
  { id: 'a', name: 'East Depot', files: 12 },
  { id: 'b', name: 'North Pier', files: 8 },
  { id: 'c', name: 'Orchard', files: 29 },
  { id: 'd', name: 'Rail Park', files: 34 },
  { id: 'e', name: 'West End', files: 7 },
];

function Projects({ dense, single, empty, scroll }: { scroll?: boolean; dense?: boolean; single?: boolean; empty?: boolean }) {
  const [sort, setSort] = useState<SortDescriptor>({ column: 'name', direction: 'ascending' });
  const [filtered, setFiltered] = useState(empty);
  const rows = filtered ? [] : [...projects].sort((a, b) => {
    const delta = sort.column === 'files' ? a.files - b.files : a.name.localeCompare(b.name);
    return sort.direction === 'ascending' ? delta : -delta;
  });
  // One sticky heading and three checkbox rows, including the frame and separators.
  const rowHeight = '(var(--able-hit-target) + 2 * var(--able-space-row-inset-y) + var(--able-stroke-hairline))';
  const height = `calc(${rowHeight} * 4 + 2 * var(--able-stroke-hairline))`;
  return (
    <Table aria-label="Projects" dense={dense} stickyHeader maxHeight={scroll ? height : undefined}
      selectionMode={single ? 'single' : 'multiple'} defaultSelectedKeys={empty ? [] : ['b']}
      disabledKeys={['e']} sortDescriptor={sort} onSortChange={setSort}>
      <TableHeader>
        <Column id="name" isRowHeader allowsSorting>Project</Column>
        <Column id="files" align="end" allowsSorting>Files</Column>
      </TableHeader>
      <TableBody items={rows} renderEmptyState={() => <EmptyState title="No matching projects" icon={<Icon name="search" />}
        action={<Button onPress={() => setFiltered(false)}>Clear filters</Button>}>
        Try searching across all locations.
      </EmptyState>}>
        {row => <Row id={row.id} textValue={row.name}><Cell>{row.name}</Cell><Cell>{row.files}</Cell></Row>}
      </TableBody>
    </Table>
  );
}

export const Default: Story = { render: () => <Projects /> };
export const StickyHeader: Story = { render: () => <Projects scroll /> };
export const Dense: Story = { render: () => <Projects dense /> };
export const Single: Story = { render: () => <Projects single /> };
export const Empty: Story = { render: () => <Projects empty /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const table = canvas.getByRole('grid', { name: 'Projects' });
    await canvas.findAllByRole('rowheader');
    await userEvent.tab();
    await expect(within(table).getByRole('row', { name: /North Pier/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowUp}{ArrowUp}');
    const column = canvas.getByRole('columnheader', { name: /Project/ });
    await userEvent.keyboard('{ArrowRight}');
    await expect(column).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(column).toHaveAttribute('aria-sort', 'descending');
  },
};
