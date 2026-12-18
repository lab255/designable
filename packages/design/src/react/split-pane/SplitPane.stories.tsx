'use client';
import { useState, type ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { SplitPane, Heading, Text, Stack, Inline, Badge, Button, List, ListItem, TextArea, Icon } from '../index';

export default {
  title: 'Components/SplitPane',
  component: SplitPane,
  parameters: {
    docs: {
      description: {
        component:
          'Use a split pane when people need two related views at once and should decide how much room each gets: a list beside the item it opens, a source beside its preview, a map above its results. Drag the separator, use the arrow keys on it, or press its grip for a menu of sizes (one third, half, two thirds, each with a picture of the split); Enter or the menu hides the leading pane.',
      },
    },
  },
} satisfies Meta<typeof SplitPane>;
type Story = StoryObj<typeof SplitPane>;
type Globals = { globals: Record<string, unknown> };

const frame = (globals: Record<string, unknown>, blockSize?: string) => ({
  inlineSize: globals.kits === 'all' ? '100%' : 'min(64rem, 100%)',
  maxInlineSize: '100%',
  blockSize,
});

const conversations = [
  { id: 'c1', from: 'Harbour Freight', subject: 'Pickup requested for Friday', preview: 'Can the driver collect after three? The dock closes at five.', time: '09:42', unread: true },
  { id: 'c2', from: 'Northline Retail', subject: 'Damaged pallet on order 4471', preview: 'Two cartons were crushed. Photos attached.', time: '08:15', unread: true },
  { id: 'c3', from: 'Pier 9 Cold Store', subject: 'Temperature log for March', preview: 'All readings in range. Signed copy to follow.', time: 'Yesterday', unread: false },
  { id: 'c4', from: 'Kestrel Parts', subject: 'Change of delivery address', preview: 'Please send future orders to our Eastgate unit.', time: 'Mon', unread: false },
];

function DefaultDemo({ globals }: { globals: Record<string, unknown> }) {
  const [list, detail] = useInbox();
  return (
    <SplitPane style={frame(globals, '26rem')} fill label="Conversations" defaultSize={38} primary={list}>
      {detail}
    </SplitPane>
  );
}

function EditorAndPreviewDemo({ globals }: { globals: Record<string, unknown> }) {
  const [text, setText] = useState(draft);
  const [title, ...paragraphs] = text.split(/\n\s*\n/);
  return (
    <SplitPane style={frame(globals, '24rem')} fill label="Release note source" defaultSize={50}
      primary={
        <TextArea label="Release note" value={text} onChange={setText} minRows={8} style={{ paddingInlineStart: 'var(--able-space-xxs)' }} />
      }>
      <Stack gap="related" aria-label="Preview" role="region" style={{ paddingInlineEnd: 'var(--able-space-sm)' }}>
        <Text role="overline" tone="secondary">Preview</Text>
        <Heading level={2} role="title2">{title}</Heading>
        {paragraphs.map((p, i) => <Text key={i}>{p}</Text>)}
      </Stack>
    </SplitPane>
  );
}

function MapAndResultsDemo({ globals }: { globals: Record<string, unknown> }) {
  const [selected, setSelected] = useState('eastgate');
  return (
    <SplitPane style={frame(globals, '30rem')} orientation="vertical" label="Map" defaultSize={55}
      primary={<Map selected={selected} />}>
      <List aria-label="Depots near Harbour Street" selectionMode="single" selectionBehavior="replace" disallowEmptySelection
        selectedKeys={[selected]} onSelectionChange={(keys) => keys !== 'all' && keys.size && setSelected(String([...keys][0]))}>
        {depots.map((d, i) => (
          <ListItem key={d.id} id={d.id} textValue={d.name}>
            <Inline gap="sm" wrap={false} style={{ minInlineSize: 0 }}>
              <Badge tone={d.id === selected ? 'accent' : 'neutral'} aria-hidden="true">{i + 1}</Badge>
              <Stack gap="xxs" style={{ minInlineSize: 0, flex: 1 }}>
                <Text role="headline">{d.name}</Text>
                <Text role="footnote" tone="secondary">{d.distance} · {d.status}</Text>
              </Stack>
            </Inline>
          </ListItem>
        ))}
      </List>
    </SplitPane>
  );
}

function CollapsedDemo({ globals }: { globals: Record<string, unknown> }) {
  const [hidden, setHidden] = useState(true);
  const [list, detail] = useInbox();
  return (
    <Stack gap="group" style={{ inlineSize: '100%' }}>
      <Inline>
        <Button variant="outline" iconStart={<Icon name="inbox" />} onPress={() => setHidden(!hidden)} aria-pressed={!hidden}>
          Conversations
        </Button>
      </Inline>
      <SplitPane style={frame(globals, '26rem')} fill label="Conversations" collapsed={hidden} onCollapsedChange={setHidden} primary={list}>
        {detail}
      </SplitPane>
    </Stack>
  );
}

/** The list and the open conversation, for either side of a split. */
function useInbox(): [list: ReactNode, detail: ReactNode] {
  const [open, setOpen] = useState('c1');
  const c = conversations.find((x) => x.id === open)!;
  return [
      <List
        aria-label="Conversations"
        selectionMode="single"
        selectionBehavior="replace"
        disallowEmptySelection
        selectedKeys={[open]}
        onSelectionChange={(keys) => keys !== 'all' && keys.size && setOpen(String([...keys][0]))}
      >
        {conversations.map((x) => (
          <ListItem key={x.id} id={x.id} textValue={x.from + ', ' + x.subject}>
            <Stack gap="xxs" style={{ minInlineSize: 0, flex: 1 }}>
              <Inline justify="between" wrap={false}>
                <Text role="headline">{x.from}</Text>
                <Text role="footnote" tone="secondary">{x.time}</Text>
              </Inline>
              <Text role="callout">{x.subject}</Text>
            </Stack>
          </ListItem>
        ))}
      </List>,
      <Stack gap="group" style={{ paddingInline: 'var(--able-space-sm)' }}>
        <Stack gap="related">
          <Inline gap="sm">
            <Heading level={2} role="title3">{c.subject}</Heading>
            {c.unread && <Badge tone="accent">New</Badge>}
          </Inline>
          <Text role="footnote" tone="secondary">{c.from} · {c.time}</Text>
        </Stack>
        <Text>{c.preview}</Text>
        <Inline>
          <Button variant="solid">Reply</Button>
          <Button variant="outline">Assign</Button>
        </Inline>
      </Stack>,
  ];
}

/** List and detail: the list stays in view while a conversation is read beside it. */
export const Default: Story = {
  render: (_args: unknown, { globals }: Globals) => <DefaultDemo globals={globals} />,
};

const draft = `Release 4.2

Drivers can now confirm a pickup from the lock screen.

Depot managers see late arrivals on the overview, with the reason the driver gave.`;

/** Editor and preview: both fill a fixed height and scroll on their own. */
export const EditorAndPreview: Story = {
  render: (_args: unknown, { globals }: Globals) => <EditorAndPreviewDemo globals={globals} />,
};

const depots = [
  { id: 'eastgate', name: 'Eastgate depot', distance: '2.4 km', status: 'Open until 18:00', x: 140, y: 32 },
  { id: 'quay', name: 'Quayside hub', distance: '3.1 km', status: 'Open 24 hours', x: 62, y: 58 },
  { id: 'rail', name: 'Rail Park lockers', distance: '4.8 km', status: 'Collection only', x: 104, y: 80 },
];

function Map({ selected }: { selected: string }) {
  return (
    <svg viewBox="0 0 200 100" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Map of depots near Harbour Street"
      style={{ display: 'block', overflow: 'clip', inlineSize: '100%', blockSize: '100%', background: 'var(--able-color-group-background)' }}>
      <g stroke="var(--able-color-separator)" strokeWidth="2.5" fill="none" strokeLinecap="round">
        <path d="M-50 40 C 60 30, 130 48, 250 38" />
        <path d="M60 -5 L 75 105" />
        <path d="M130 -5 C 124 40, 140 70, 132 105" />
        <path d="M-50 75 L 250 88" />
      </g>
      {depots.map((d, i) => (
        <g key={d.id} transform={`translate(${d.x} ${d.y})`}>
          <circle r={d.id === selected ? 4.5 : 3.5} fill={d.id === selected ? 'var(--able-color-accent-indicator)' : 'var(--able-color-control-background)'}
            stroke="var(--able-color-accent-indicator)" strokeWidth="1" />
          <text textAnchor="middle" dy="1.3" fontSize="3.6" fontWeight="600"
            fill={d.id === selected ? 'var(--able-color-on-accent-indicator)' : 'var(--able-color-label)'}>{i + 1}</text>
        </g>
      ))}
    </svg>
  );
}

/** Map and results, stacked: drag the separator down to see more of the map. */
export const MapAndResults: Story = {
  render: (_args: unknown, { globals }: Globals) => <MapAndResultsDemo globals={globals} />,
};

/** A hidden leading pane leaves its grip, which shows it again. The state is the app's to keep. */
export const Collapsed: Story = {
  render: (_args: unknown, { globals }: Globals) => <CollapsedDemo globals={globals} />,
};

/** Arrow keys move the separator, Home and End go to the limits, Enter hides and shows the list. */
export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    // Stacked below 45rem: there is no separator to move.
    const separator = canvas.queryByRole('separator', { name: 'Conversations' });
    if (!separator) return;
    separator.focus();
    await expect(separator).toHaveFocus();
    await userEvent.keyboard('{End}{ArrowLeft}');
    await expect(separator).toHaveAttribute('aria-valuenow', '78');
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}');
    await expect(separator).toHaveAttribute('aria-valuenow', '68');
    await userEvent.keyboard('{Enter}');
    await expect(separator).toHaveAttribute('aria-valuetext', 'Hidden');
    await expect(canvas.queryByRole('grid', { name: 'Conversations' })).toBeNull();
    await userEvent.keyboard('{Enter}');
    await expect(separator).toHaveAttribute('aria-valuenow', '68');
    await expect(canvas.getByRole('grid', { name: 'Conversations' })).toBeVisible();
  },
};

/**
 * The grip at the top of the separator (`handleAlign="start"`), level with the
 * panes' headings, and presets of your own with a line that says what each is for.
 */
function HandleAtTopDemo({ globals }: { globals: Record<string, unknown> }) {
  const [list, detail] = useInbox();
  return (
    <SplitPane style={frame(globals, '26rem')} fill label="Conversations" defaultSize={38} handleAlign="start" primary={list}
      presets={[
        { size: 25, label: 'Quarter', description: 'Most room to read' },
        { size: 100 / 3, label: 'One third', description: 'Read and scan together' },
        { size: 50, label: 'Half', description: 'Triage a long queue' },
      ]}>
      {detail}
    </SplitPane>
  );
}
export const HandleAtTop: Story = {
  render: (_args: unknown, { globals }: Globals) => <HandleAtTopDemo globals={globals} />,
};

/** Without dragging: the grip opens a menu of sizes, each with a picture of the split. Wider and narrower are the arrow keys' job. */
export const GripMenu: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    // Stacked below 45rem: there is no separator to move.
    const separator = canvas.queryByRole('separator', { name: 'Conversations' });
    if (!separator) return;
    await userEvent.click(canvas.getByRole('button', { name: 'Resize Conversations' }));
    const body = within(canvasElement.ownerDocument.body);
    const half = await body.findByRole('menuitemradio', { name: 'Half' });
    await expect(body.getByRole('menuitemradio', { name: 'One third' })).toBeInTheDocument();
    await expect(body.getByRole('menuitemradio', { name: 'Two thirds' })).toBeInTheDocument();
    await expect(body.queryByRole('menuitem', { name: /wider|narrower/ })).toBeNull();
    await userEvent.click(half);
    await expect(separator).toHaveAttribute('aria-valuenow', '50');
    // The size in use is ticked next time.
    await userEvent.click(canvas.getByRole('button', { name: 'Resize Conversations' }));
    await expect(await body.findByRole('menuitemradio', { name: 'Half' })).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(body.getByRole('menuitemradio', { name: 'Two thirds' }));
    await expect(separator).toHaveAttribute('aria-valuenow', '67');
    await userEvent.click(canvas.getByRole('button', { name: 'Resize Conversations' }));
    await userEvent.click(await body.findByRole('menuitem', { name: 'Hide Conversations' }));
    await expect(separator).toHaveAttribute('aria-valuetext', 'Hidden');
    await userEvent.click(canvas.getByRole('button', { name: 'Show Conversations' }));
    await waitFor(() => expect(separator).toHaveAttribute('aria-valuenow', '67'));
  },
};
