'use client';
import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import {
  PaneLayout, AppShell, Sidebar, SidebarItem, Text, Heading, Stack, Inline, Badge, Button, List, ListItem, TextArea, Icon,
  MenuTrigger, Menu, MenuItem, Popover, openPane, paneGroups, type PaneLayoutNode, type PaneDefinition,
} from '../index';

export default {
  title: 'Components/PaneLayout',
  component: PaneLayout,
  parameters: {
    docs: {
      description: {
        component:
          'An opt-in workspace for desktop-style tools: tabbed groups of panes that people split, resize, reorder and move. Most apps never need it. Every drag has a menu command and a key.',
      },
    },
  },
} satisfies Meta<typeof PaneLayout>;
type Story = StoryObj<typeof PaneLayout>;
type Globals = { globals: Record<string, unknown> };

const orders = [
  { id: '4471', customer: 'Northline Retail', stops: 3, status: 'Loading' },
  { id: '4472', customer: 'Harbour Freight', stops: 5, status: 'On route' },
  { id: '4475', customer: 'Kestrel Parts', stops: 2, status: 'Waiting' },
  { id: '4480', customer: 'Pier 9 Cold Store', stops: 4, status: 'On route' },
];

const stops = ['Eastgate depot', 'Kestrel Parts, Unit 4', 'Northline Retail, Dock B', 'Quayside hub'];

function Orders() {
  return (
    <List aria-label="Orders today" selectionMode="single" selectionBehavior="replace" defaultSelectedKeys={['4472']}>
      {orders.map((o) => (
        <ListItem key={o.id} id={o.id} textValue={'Order ' + o.id + ', ' + o.customer}>
          <Stack gap="xxs" style={{ minInlineSize: 0, flex: 1 }}>
            <Inline justify="between" wrap={false}>
              <Text role="headline">Order {o.id}</Text>
              <Text role="footnote" tone="secondary">{o.stops} stops</Text>
            </Inline>
            <Text role="callout" tone="secondary">{o.customer} · {o.status}</Text>
          </Stack>
        </ListItem>
      ))}
    </List>
  );
}

function RouteMap() {
  return (
    <svg viewBox="0 0 160 100" role="img" aria-label="Route 14 from Eastgate depot through four stops"
      style={{ display: 'block', flex: 1, inlineSize: '100%', minBlockSize: '10rem', background: 'var(--able-color-group-background)', borderRadius: 'var(--able-radius-medium)' }}>
      <g stroke="var(--able-color-separator)" strokeWidth="3" fill="none" strokeLinecap="round">
        <path d="M-5 30 C 40 25, 90 40, 165 28" />
        <path d="M40 -5 L 52 105" />
        <path d="M110 -5 C 100 40, 118 70, 108 105" />
        <path d="M-5 78 L 165 86" />
      </g>
      <path d="M22 72 L 50 34 L 104 40 L 132 78" fill="none" stroke="var(--able-color-accent-indicator)" strokeWidth="2" strokeDasharray="4 3" />
      {[[22, 72], [50, 34], [104, 40], [132, 78]].map(([x, y], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <circle r="5" fill="var(--able-color-accent-indicator)" />
          <text textAnchor="middle" dy="2" fontSize="6" fontWeight="600" fill="var(--able-color-on-accent-indicator)">{i + 1}</text>
        </g>
      ))}
    </svg>
  );
}

function Route() {
  return (
    <Stack gap="related">
      <Inline justify="between">
        <Heading level={2} role="headline">Route 14</Heading>
        <Badge tone="success">On time</Badge>
      </Inline>
      <ol style={{ margin: 0, paddingInlineStart: 'var(--able-space-lg)' }}>
        {stops.map((s) => <li key={s}><Text as="span">{s}</Text></li>)}
      </ol>
    </Stack>
  );
}

function Notes() {
  const [text, setText] = useState('Dock B closes at 17:00. Ask for Sam at the gatehouse.');
  return <TextArea label="Notes for the driver" value={text} onChange={setText} minRows={3} />;
}

function Activity() {
  return (
    <Stack gap="related" as="ul" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
      {[
        ['14:02', 'Route 14 left Eastgate depot'],
        ['13:48', 'Order 4475 added to Route 14'],
        ['13:30', 'Sam Okafor signed in on van 6'],
      ].map(([time, what]) => (
        <li key={time}>
          <Text role="footnote" tone="secondary">{time}</Text> <Text as="span" role="callout">{what}</Text>
        </li>
      ))}
    </Stack>
  );
}

const panes: Record<string, PaneDefinition> = {
  orders: { title: 'Orders', icon: <Icon name="package" />, content: <Orders />, closable: false },
  map: { title: 'Map', icon: <Icon name="globe" />, content: <RouteMap /> },
  route: { title: 'Route 14', icon: <Icon name="truck" />, content: <Route /> },
  notes: { title: 'Driver notes', icon: <Icon name="edit" />, content: <Notes /> },
  activity: { title: 'Activity', icon: <Icon name="clock" />, content: <Activity /> },
};

const start: PaneLayoutNode = {
  type: 'split',
  id: 'split-1',
  orientation: 'horizontal',
  size: 32,
  children: [
    { type: 'group', id: 'group-1', panes: ['orders'] },
    {
      type: 'split',
      id: 'split-2',
      orientation: 'vertical',
      size: 60,
      children: [
        { type: 'group', id: 'group-2', panes: ['map', 'route'] },
        { type: 'group', id: 'group-3', panes: ['notes', 'activity'] },
      ],
    },
  ],
};

const frame = (globals: Record<string, unknown>, inlineSize = 'min(72rem, 100%)') => ({
  inlineSize: globals.kits === 'all' ? '100%' : inlineSize,
  blockSize: '34rem',
  border: 'var(--able-stroke-hairline) solid var(--able-color-separator)',
});

function DefaultDemo({ globals }: { globals: Record<string, unknown> }) {
  const [layout, setLayout] = useState<PaneLayoutNode>(start);
  const open = new Set(paneGroups(layout).flatMap((g) => g.panes));
  const closed = Object.keys(panes).filter((id) => !open.has(id));
  return (
    <Stack gap="related" style={{ inlineSize: '100%' }}>
      <Inline>
        <Button variant="outline" onPress={() => setLayout(start)}>Reset layout</Button>
        <MenuTrigger>
          <Button variant="outline" isDisabled={!closed.length} iconEnd={<Icon name="chevron-down" />}>Reopen</Button>
          <Popover placement="bottom start">
            <Menu aria-label="Closed panes" onAction={(id) => setLayout(openPane(layout, String(id)))}>
              {closed.map((id) => <MenuItem key={id} id={id}>{panes[id]!.title}</MenuItem>)}
            </Menu>
          </Popover>
        </MenuTrigger>
        <Text role="footnote" tone="secondary" aria-live="polite">
          {paneGroups(layout).length} groups · {open.size} panes open
        </Text>
      </Inline>
      <PaneLayout label="Dispatch workspace" panes={panes} layout={layout} onLayoutChange={setLayout} style={frame(globals)} />
    </Stack>
  );
}

/** A dispatcher's workspace: orders beside a map and route, with notes and activity below. */
export const Default: Story = {
  render: (_args: unknown, { globals }: Globals) => (
    <PaneLayout label="Dispatch workspace" panes={panes} defaultLayout={start} style={frame(globals)} />
  ),
};

/**
 * The opt-in: `mainLayout="panes"` gives AppShell's main region to the layout,
 * edge to edge. Here the grips sit at the top of each separator
 * (`handleAlign="start"`), level with the tab bars; each opens one third,
 * half and two thirds.
 */
export const InAppShell: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <AppShell
      title="Dispatch"
      mainLayout="panes"
      style={{ blockSize: '100dvh' }}
      sidebar={
        <Sidebar aria-label="Dispatch">
          <SidebarItem href="#today" isCurrent>Today</SidebarItem>
          <SidebarItem href="#drivers">Drivers</SidebarItem>
          <SidebarItem href="#vans">Vans</SidebarItem>
        </Sidebar>
      }
    >
      <PaneLayout label="Dispatch workspace" panes={panes} defaultLayout={start} handleAlign="start" />
    </AppShell>
  ),
};

/** Controlled: the app keeps the tree, can reset it, and reopens closed panes with `openPane`. */
export const Controlled: Story = {
  render: (_args: unknown, { globals }: Globals) => <DefaultDemo globals={globals} />,
};

/** Narrower than 45rem every pane joins one tab group; the stored tree is unchanged. */
export const Narrow: Story = {
  render: (_args: unknown, { globals }: Globals) => (
    <PaneLayout label="Dispatch workspace" panes={panes} defaultLayout={start} style={frame(globals, '20rem')} />
  ),
};

/** Every pane closed. */
export const Empty: Story = {
  render: (_args: unknown, { globals }: Globals) => (
    <PaneLayout label="Dispatch workspace" panes={panes} defaultLayout={{ type: 'group', id: 'group-1', panes: [] }}
      style={{ ...frame(globals), blockSize: '14rem' }}
      emptyState={<Stack gap="related" align="center"><Text role="headline">No panes open</Text><Text tone="secondary">Open orders, the map or a route from the toolbar.</Text></Stack>} />
  ),
};

/** Keys and menus do everything a drag does. */
export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const tab = (name: string) => canvas.getByRole('tab', { name });
    // Below 45rem every pane is in one group: nothing to split or move between.
    if (canvasElement.querySelector('.able-PaneLayout[data-compact]')) return;
    // Reorder within a group.
    tab('Map').focus();
    await userEvent.keyboard('{Alt>}{Shift>}{ArrowRight}{/Shift}{/Alt}');
    const group2 = canvas.getByRole('tablist', { name: 'Pane group 2' });
    await waitFor(() => expect(within(group2).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Route 14', 'Map']));
    await waitFor(() => expect(tab('Map')).toHaveFocus());
    // Split the shown pane out with the menu, opened from the keyboard.
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    await userEvent.click(await body.findByRole('menuitem', { name: 'Split right' }));
    await waitFor(() => expect(canvas.getAllByRole('tablist')).toHaveLength(4));
    await waitFor(() => expect(tab('Map')).toHaveFocus());
    // F6 moves between groups.
    await userEvent.keyboard('{F6}');
    await expect(tab('Driver notes')).toHaveFocus();
    // Move a pane to another group from its menu.
    await userEvent.click(canvas.getByRole('button', { name: 'Driver notes actions' }));
    await userEvent.click(await body.findByRole('menuitem', { name: 'Group with Orders' }));
    await waitFor(() => expect(within(canvas.getByRole('tablist', { name: 'Pane group 1' })).getAllByRole('tab')).toHaveLength(2));
    // Resize a split from its separator.
    const separator = canvas.getAllByRole('separator')[0]!;
    separator.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(separator).toHaveAttribute('aria-valuenow', '34');
  },
};

/** A separator's grip offers one third, half and two thirds, each with a picture of the split. */
export const GripPresets: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    if (canvasElement.querySelector('.able-PaneLayout[data-compact]')) return;
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const separator = canvas.getAllByRole('separator')[0]!;
    await userEvent.click(canvas.getAllByRole('button', { name: /^Resize / })[0]!);
    await userEvent.click(await body.findByRole('menuitemradio', { name: 'Half' }));
    await expect(separator).toHaveAttribute('aria-valuenow', '50');
    await userEvent.click(canvas.getAllByRole('button', { name: /^Resize / })[0]!);
    await userEvent.click(await body.findByRole('menuitemradio', { name: 'One third' }));
    await expect(separator).toHaveAttribute('aria-valuenow', '33');
  },
};
