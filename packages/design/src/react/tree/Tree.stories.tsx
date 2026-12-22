'use client';
import { useState } from 'react';
import { Tree, type TreeNode } from './Tree';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
export default { title: 'Components/Tree', component: Tree };
const nodes: TreeNode[] = [
  {
    id: 'pier',
    label: 'North Pier',
    children: [
      { id: 'notes', label: 'Delivery notes' },
      { id: 'labels', label: 'Shipping labels' },
    ],
  },
  {
    id: 'depot',
    label: 'East Depot',
    expectedChildren: 2,
    load: async () => {
      await new Promise((r) => setTimeout(r, 800));
      return [
        { id: 'log', label: 'Receiving log' },
        { id: 'returns', label: 'Returns register' },
      ];
    },
  },
  { id: 'archive', label: 'Archive' },
];
export const Default = {
  render: () => (
    <Tree
      aria-label="Files"
      nodes={nodes}
      defaultExpandedKeys={['pier']}
      style={{ inlineSize: '100%', maxInlineSize: '18rem' }}
    />
  ),
};
function Reorder({ handlePosition }: { handlePosition?: 'start' | 'end' }) {
  const [list, set] = useState(nodes.map(({ id, label }) => ({ id, label })));
  return (
    <Tree
      aria-label="Locations"
      handlePosition={handlePosition}
      style={{ inlineSize: '100%', maxInlineSize: '20rem' }}
      nodes={list}
      onReorder={(keys, target, position) => {
        if (keys.includes(target)) return;
        const next = list.filter((n) => !keys.includes(n.id));
        next.splice(
          next.findIndex((n) => n.id === target) + (position === 'after' ? 1 : 0),
          0,
          ...list.filter((n) => keys.includes(n.id)),
        );
        set(next);
      }}
    />
  );
}
export const ReorderLocations = { render: () => <Reorder /> };
/** Every row is one line, so the handle can lead: drag by the dots at the start of the row. */
export const HandleAtStart = { render: () => <Reorder handlePosition="start" /> };
const loadingNodes: TreeNode[] = [
  { id: 'pier', label: 'North Pier', children: [{ id: 'notes', label: 'Delivery notes' }] },
  {
    id: 'depot',
    label: 'East Depot',
    expectedChildren: 3,
    load: () => new Promise<readonly TreeNode[]>(() => {}),
    children: undefined,
  },
  { id: 'archive', label: 'Archive' },
];
/** A branch that is still loading shows placeholder rows at its children's depth, not a message at the top. */
export const LoadingBranch = {
  render: () => (
    <Tree
      aria-label="Files"
      nodes={loadingNodes}
      defaultExpandedKeys={['pier', 'depot']}
      style={{ inlineSize: '100%', maxInlineSize: '18rem' }}
    />
  ),
};
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await c.findAllByRole('row');
    await expect(c.getByRole('button', { name: 'Collapse North Pier' })).toBeVisible();
    await userEvent.tab();
    await userEvent.keyboard('a');
    const item = c.getByRole('row', { name: /Archive/ });
    await expect(item).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowDown}{Enter}');
    await expect(item).toHaveAttribute('aria-selected', 'true');
  },
};
export const MoveWithoutDragging: StoryObj = {
  ...ReorderLocations,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const trigger = await c.findByRole('button', { name: 'Reorder North Pier' });
    await userEvent.click(trigger);
    await userEvent.click(await within(document.body).findByRole('menuitem', { name: 'Move down' }));
    await expect(c.getAllByRole('row')[1]).toHaveAccessibleName('North Pier');
  },
};
export const LazyChildren: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: 'Expand East Depot' });
    const status = c.getByRole('status');
    await expect(status).toBeEmptyDOMElement();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}{ArrowDown}{ArrowRight}');
    await expect(c.getByRole('row', { name: 'East Depot' })).toHaveFocus();
    await waitFor(() => expect(status).toHaveTextContent('Loading East Depot'));
    // Two placeholder rows stand at the children's depth, then the two children take their places.
    const pending = canvasElement.querySelectorAll<HTMLElement>('.able-Tree-pending');
    await expect(pending).toHaveLength(2);
    const depot = c.getByRole('row', { name: 'East Depot' }).querySelector('.able-Tree-line')!;
    const skeleton = pending[0]!.querySelector('.able-Skeleton')!.getBoundingClientRect();
    const archive = c.getByRole('row', { name: /Archive/ }).getBoundingClientRect();
    const indent = parseFloat(getComputedStyle(pending[0]!.querySelector('.able-Tree-line')!).paddingInlineStart);
    await expect(indent).toBeGreaterThan(parseFloat(getComputedStyle(depot).paddingInlineStart));
    await expect(skeleton.width).toBeGreaterThan(0);
    const log = await c.findByRole('row', { name: 'Receiving log' }, { timeout: 3000 });
    await expect(log).toBeVisible();
    const label = within(log).getByText('Receiving log').getBoundingClientRect();
    await expect(label.left).toBe(skeleton.left);
    await expect(c.getByRole('status')).toBe(status);
    await expect(status).toHaveTextContent('East Depot loaded, 2 items');
    await expect(Math.abs(c.getByRole('row', { name: /Archive/ }).getBoundingClientRect().top - archive.top)).toBeLessThanOrEqual(0.5);
  },
};

/** A single edge connects adjacent selected files. Separate branches stay distinct. */
export const SelectedFiles: StoryObj = {
  render: () => (
    <Tree
      aria-label="Files for dispatch"
      nodes={nodes}
      selectionMode="multiple"
      defaultExpandedKeys={['pier']}
      defaultSelectedKeys={['notes', 'labels', 'archive']}
      style={{ inlineSize: '100%', maxInlineSize: '22rem' }}
    />
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const first = await c.findByRole('row', { name: 'Delivery notes', selected: true });
    const last = c.getByRole('row', { name: 'Shipping labels', selected: true });
    await expect(getComputedStyle(first, '::after').borderBlockEndWidth).toBe('0px');
    await expect(getComputedStyle(last, '::after').borderBlockStartWidth).toBe('0px');
    await expect(parseFloat(getComputedStyle(last, '::after').borderBlockEndWidth)).toBeGreaterThan(0);
  },
};
