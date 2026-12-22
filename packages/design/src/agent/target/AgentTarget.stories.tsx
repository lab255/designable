'use client';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, DataGrid, SearchField, type DataColumn, InlineEdit, PropertyList, Stack, Surface, Switch, TextField, useKit } from '../../react';
import { EquipmentTile, SetpointEditor } from '../../machine';
import { AgentProvider, useAgent, useAgentPane } from '../core/AgentProvider';
import { createAgentStore } from '../core/store';
import { createScriptedAgent } from '../core/script';
import type { AgentTool, AgentChange, AgentEvent, TargetState } from '../core/types';
import { AgentTarget } from './AgentTarget';
import { AgentScope } from './AgentScope';

export default { title: 'Agent/AgentTarget', component: AgentTarget };

const style = { font: 'var(--able-text-body)', color: 'var(--able-color-label)',
  letterSpacing: 'var(--able-text-body-tracking)', inlineSize: 'min(100%, 28rem)' };
const change = (id: string, label: string, before: string | boolean, after: string | boolean): AgentChange => ({
  target: 'order/' + id, id, label, before: { value: before }, after: { value: after },
});
const postcode = change('postcode', 'Postcode', 'BS1 4D', 'BS1 4DJ');
const warehouse = change('warehouse', 'Warehouse', 'Rotterdam', 'Gdańsk');
const states = ['idle', 'looking', 'proposed', 'preview', 'question', 'applying', 'changed', 'conflict', 'failed', 'evidence', 'located', 'idle'] as const;
type Frame = TargetState | 'located';

// Use one store per scenario. Frame changes keep the console and all its
// controls mounted. The matrix keeps its source data fixed across frames.
function Example({ items, children, frame = 'proposed', costly, closed, step }: {
  items: AgentChange[]; children: ReactNode; frame?: Frame; costly?: boolean; closed?: boolean; step?: number;
}) {
  const { purpose } = useKit();
  const hold = useRef<Promise<void>>(undefined);
  const finish = useRef<() => void>(undefined);
  const store = useMemo(() => {
    const values = new Map(items.map(c => [c.target, c.before]));
    const tools: AgentTool[] = items.map(c => ({
      name: c.id, title: c.label, description: c.label, input: { type: 'object' },
      risk: costly ? 'consequential' : 'reversible', effect: 'write',
      describe: () => 'Update ' + c.label + ' on MP-58214',
      consequence: costly ? () => 'The carrier receives a revised delivery address.' : undefined,
      targets: () => [c.target], preview: () => [c],
      run: async (_, { signal, changes }) => {
        if (hold.current) await hold.current;
        if (frame === 'applying') await new Promise(resolve => signal.addEventListener('abort', resolve));
        if (frame === 'failed') throw Error('Dispatch has closed.');
        for (const change of changes) values.set(change.target, change.after);
      },
      undo: async (_, { changes }) => {
        for (const change of changes) values.set(change.target, change.before);
      },
    }));
    const question = frame === 'question';
    const adapter = createScriptedAgent([
      ...items.flatMap<AgentEvent>(c => frame === 'evidence' ? [
        { type: 'source', source: { id: c.id, title: 'Delivery note', kind: 'record', target: c.target } },
      ] as const : [
        { type: 'call.start', id: c.id, tool: question ? 'ask_user' : c.id, executes: 'app' },
        { type: 'call.input', id: c.id, fragment: '{}' },
        { type: 'call.ready', id: c.id, input: question ? {
          target: c.target, question: 'Is the last letter J?', kind: 'choice',
          options: [{ id: 'j', label: 'BS1 4DJ' }, { id: 'u', label: 'BS1 4DU' }],
        } : { } },
      ] as const),
      { wait: frame === 'looking' ? 1000 : 0 },
      { type: 'turn.end', reason: frame === 'evidence' ? 'complete' : 'tool_use' },
    ]);
    const agent = createAgentStore({ purpose, tools, adapter, defaultMode: frame === 'preview' ? 'ask' : 'assist' });
    agent.registry.scopes.set('order', { read: id => values.get(id)! });
    if (frame === 'conflict') for (const c of items) values.set(c.target, { value: 'Bristol' });
    return agent;
  }, [frame, purpose, costly, items]);
  useEffect(() => {
    if (frame === 'idle' || store.getSnapshot().messages.length) return;
    const off = store.subscribe(() => {
      if (store.getSnapshot().status !== 'waiting') return;
      off();
      if (frame === 'located') store.locate(items[0]!.target);
      if (['applying', 'failed', 'changed'].includes(frame)) for (const c of items) void store.approve(c.id);
    });
    void store.send('Check the delivery note.');
  }, [store, frame, items]);
  // Advance the same call without closing its tether, as when the person
  // approves from the pane while the target is in view.
  useEffect(() => {
    if (step === 1) store.locate(items[0]!.target);
    if (step === 2) {
      hold.current = new Promise<void>(resolve => { finish.current = resolve; });
      void store.approve(items[0]!.id);
    }
    if (step === 3) finish.current?.();
  }, [step, store, items]);
  return <AgentProvider store={store}>{!closed && <ConsoleLink />}{children}</AgentProvider>;
}

function ConsoleLink() {
  const ref = useRef<HTMLDivElement>(null);
  useAgentPane({ element: () => ref.current, open: () => ref.current?.focus(), shortcut: true });
  return <div hidden style={{ boxSizing: 'border-box' }} ref={ref} />;
}

function Fields({ items }: { items: AgentChange[] }) {
  const { store, show } = useAgent();
  return <Stack gap="xl" style={style}>
    <Button onPress={() => void show(postcode.target)}>Show postcode</Button>
    {items.map(c => <AgentTarget key={c.id} id={c.target} label={c.label}>
      <TextField label={c.label} value={String(store.registry.scopes.get('order')!.read!(c.target).value)} isReadOnly
        description={c === postcode ? 'Delivery address' : undefined} />
    </AgentTarget>)}
  </Stack>;
}
const fields = [postcode, warehouse];
const press = async (name: string | RegExp, root: HTMLElement = document.body) => {
  const button = await within(root).findByRole('button', { name });
  button.focus();
  await userEvent.keyboard('{Enter}');
};
export const Default: StoryObj = {
  render: () => <Example items={fields}><Fields items={fields} /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Postcode' });
    await waitFor(() => expect(input).toHaveAccessibleDescription(/BS1 4DJ/));
    await press('Show postcode', canvasElement);
    await waitFor(() => expect(input).toHaveFocus());
    if (globals.purpose === 'machine') return;
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Proposal for Postcode' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = await within(document.body).findByRole('dialog', { name: 'Proposal for Postcode' });
    await waitFor(() => expect(dialog).toHaveFocus());
    await press('Approve', dialog);
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveValue('BS1 4DJ');
    await press('Proposal for Warehouse', canvasElement);
    const second = await within(document.body).findByRole('dialog', { name: 'Proposal for Warehouse' });
    await waitFor(() => expect(second).toHaveFocus());
    await press('Skip', second);
    const field = canvas.getByRole('textbox', { name: 'Warehouse' });
    await waitFor(() => expect(field).toHaveFocus());
    await expect(field).toHaveValue('Rotterdam');
  },
};
const one = [postcode];
function track(frame: 'proposed' | 'preview'): StoryObj<{ frame: number }> {
  return {
    args: { frame: 1 },
    parameters: { layoutShift: { agentStates: [1, 2, 3] } },
    render: ({ frame: step }) => <Example items={one} frame={frame} step={step}>
      <div style={style}>
        <PostalCode />
      </div>
    </Example>,
    play: async ({ globals, args }) => {
      if (globals.kits === 'all' || globals.purpose === 'machine' || args.frame !== 1) return;
      const dialog = await within(document.body).findByRole('dialog');
      await waitFor(() => expect(within(dialog).getByRole('button', { name: 'More actions' })).toBeVisible());
      await expect(within(dialog).getByRole('button', { name: frame === 'preview' ? 'Apply' : 'Approve' })).toBeVisible();
    },
  };
}
function PostalCode() {
  const { store } = useAgent();
  return <AgentTarget id={postcode.target} label="Postcode">
    <TextField label="Postcode" isReadOnly value={String(store.registry.scopes.get('order')!.read!(postcode.target).value)} />
  </AgentTarget>;
}
export const ApprovalTrack = track('proposed');
export const PreviewTrack = track('preview');

export const Consequential: StoryObj = {
  globals: { purpose: 'product' },
  render: () => <Example items={one} costly closed><Fields items={one} /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const input = within(canvasElement).getByRole('textbox', { name: 'Postcode' });
    for (const action of ['Approve', 'Undo']) {
      await press(action === 'Approve' ? 'Proposal for Postcode' : 'Changed for Postcode', canvasElement);
      const review = await within(document.body).findByRole('dialog');
      await waitFor(() => expect(review).toHaveFocus());
      await press(action, review);
      const alert = await within(document.body).findByRole('alertdialog');
      await expect(alert).toHaveAccessibleDescription(/carrier receives a revised delivery address/);
      await waitFor(() => expect(within(alert).getByRole('button', { name: 'Cancel' })).toHaveFocus());
      await expect(input).toHaveValue(action === 'Approve' ? 'BS1 4D' : 'BS1 4DJ');
      await press(action, alert);
      await waitFor(() => expect(input).toHaveValue(action === 'Approve' ? 'BS1 4DJ' : 'BS1 4D'));
      await waitFor(() => expect(input).toHaveFocus());
    }
  },
};
export const States: StoryObj = {
  render: () => <div style={{ ...style, display: 'grid', gap: 'var(--able-space-xl)' }}>
    {/* Show the open example first, with room for its tether at 200% zoom. */}
    {(['located', ...states.filter(s => s !== 'located').slice(0, -1)] as const).map((frame, i) => <Example key={frame} frame={frame} items={one}>
      <AgentTarget id={postcode.target} label="Postcode" style={frame === 'located' ?
        { marginBlockEnd: 'calc(4 * var(--able-text-body-line) + var(--able-hit-target))' } : undefined}>
        <TextField label={'Delivery ' + (i + 1)} defaultValue={frame === 'changed' ? 'BS1 4DJ' : 'BS1 4D'} />
      </AgentTarget>
    </Example>)}
  </div>,
};
export const Question: StoryObj = {
  render: () => <Example items={one} frame="question" closed>
    <AgentTarget id={postcode.target} label="Postcode" style={style}>
      <TextField label="Postcode" description="Enter the postcode from the delivery note." />
    </AgentTarget>
  </Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const input = within(canvasElement).getByRole('textbox', { name: 'Postcode' });
    await waitFor(() => expect(input).toHaveAccessibleDescription(/last letter J/));
    input.focus();
    await userEvent.keyboard('BS1 4DJ');
    await userEvent.tab();
    await waitFor(() => expect(input).not.toHaveAccessibleDescription(/last letter J/));
  },
};

const shipments = [{ id: 'MP-58214' }, { id: 'MP-58217' }, { id: 'MP-58218' }];
const columns: DataColumn<(typeof shipments)[number]>[] = [
  { id: 'order', label: 'Order', value: r => r.id },
  { id: 'code', label: 'Postcode', value: r => r.id === 'MP-58214' ? 'BS1 4D' : 'BS1 4DJ',
    render: r => r.id === 'MP-58214' ? <AgentTarget as="span" id={postcode.target} label={postcode.label}>BS1 4D</AgentTarget> : 'BS1 4DJ' },
];
function Grid() {
  const { targetAttributes } = useAgent();
  const [selection, select] = useState(() => new Set(['MP-58217']));
  return <DataGrid label="Shipments" pinned rows={shipments} selectedIds={selection} onSelectionChange={select}
    rowProps={r => ({ ...targetAttributes('order/' + r.id), 'data-agent-container': true })} columns={columns} />;
}
export const GridTargets: StoryObj = {
  render: () => <Example items={one}><Grid /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const target = canvasElement.querySelector<HTMLElement>('[data-agent-target="order/postcode"]')!;
    await waitFor(() => expect(target).toHaveAttribute('data-agent-state', 'proposed'));
    const cell = target.closest<HTMLElement>('[data-grid-column]')!;
    if (globals.purpose === 'machine') return;
    if (!cell.hasAttribute('role')) {
      cell.closest<HTMLElement>('[role=row]')?.focus();
      await new Promise(requestAnimationFrame);
    }
    cell.focus();
    await expect(cell).toHaveAccessibleDescription(/Shift\+F10/);
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    const dialog = await within(document.body).findByRole('dialog', { name: 'Proposal for Postcode' });
    await waitFor(() => expect(dialog).toHaveFocus());
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Approve' })).toBeEnabled());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(cell).toHaveFocus());
  },
};

const matrix = [postcode, warehouse, change('toggle', 'Priority', false, true), ...['field','inline','section','column','tile','band','setpoint','add','remove']
  .map(id => ({ ...change(id, id, 'Standard', 'Express'), kind: id === 'add' || id === 'remove' ? id as 'add' | 'remove' : undefined }))];
export const Transitions: StoryObj<{ agentState: Frame }> = {
  args: { agentState: 'proposed' },
  parameters: { layoutShift: { agentStates: states } },
  render: ({ agentState }) => <Example items={matrix} frame={agentState}>
    <Stack gap="xl" style={{ ...style, inlineSize: 'min(100%, 42rem)' }}>
      <AgentTarget id="order/field" label="Service"><TextField label="Service" defaultValue="Standard" /></AgentTarget>
      <AgentTarget id="order/toggle" label="Priority"><Switch>Priority service</Switch></AgentTarget>
      <AgentTarget id="order/inline" label="Shipping"><InlineEdit label="Shipping" value="Standard" onSave={async () => {}} /></AgentTarget>
      <PropertyList items={[{ label: 'Warehouse', value:
        <AgentTarget as="span" id={warehouse.target} label={warehouse.label}>Rotterdam</AgentTarget> }]} />
      <Grid />
      <AgentTarget as="section" id="order/section" label="Delivery"><Surface>Delivery instructions</Surface></AgentTarget>
      <AgentTarget id="order/column" label="Service column" ghost="none">Service</AgentTarget>
      <AgentTarget id="order/add" label="New shipment" style={{ blockSize: "var(--able-hit-target)" }} />
      <AgentTarget id="order/remove" label="Shipment" ghost="none">MP-58190</AgentTarget>
      <AgentTarget id="order/tile" label="Feed pump" badge="none"><EquipmentTile kind="pump" label="Feed pump" tag="P-104" mode="auto" state="running" /></AgentTarget>
      <AgentTarget id="order/setpoint" label="Outlet setpoint" ghost="none">
        <SetpointEditor label="Outlet setpoint" value={72} initialDraft={66} min={50} max={80} unit="°C" onConfirm={() => {}} />
      </AgentTarget>
      <Surface style={{ position: 'relative', blockSize: '6rem' }}>
        <AgentTarget id="order/band" label="08:17–08:19" region={{ from: .3, to: .8 }} />
      </Surface>
    </Stack>
  </Example>,
};

const addresses = Array.from({ length: 16 }, (_, i) => change('delivery' + i, 'Delivery ' + (i + 1), 'BS1 4D', 'BS1 4DJ'));
function NarrowReview({ remaining }: { remaining: number }) {
  const { store } = useAgent();
  useEffect(() => {
    for (const item of addresses.slice(remaining)) store.skip(item.id);
  }, [remaining, store]);
  return null;
}
export const EdgeCount: StoryObj<{ frame: number }> = {
  args: { frame: 16 },
  parameters: { layoutShift: { agentStates: [16, 4, 3, 2] } },
  render: ({ frame }) => <Example items={addresses}>
    <AgentScope id="order" read={() => postcode.before} style={{ ...style, blockSize: '10rem' }}>
      <NarrowReview remaining={frame} />
      <Stack gap="xl">{addresses.map(c => <AgentTarget key={c.id} id={c.target} label={c.label}>
        <TextField label={c.label} defaultValue="BS1 4D" />
      </AgentTarget>)}</Stack>
    </AgentScope>
  </Example>,
};
export const Offscreen: StoryObj = {
  render: () => <Example items={addresses}><AgentScope id="order" read={() => postcode.before}
    indexOf={id => Number(id.split('delivery')[1])} style={{ ...style, blockSize: '25rem' }}>
    <Stack gap="xl">{addresses.map(c => <AgentTarget key={c.id} id={c.target} label={c.label}>
      <TextField label={c.label} defaultValue="BS1 4D" />
    </AgentTarget>)}</Stack>
  </AgentScope></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    // The hint requires both the scripted proposals and the first intersection sample.
    const hint = await within(canvasElement).findByRole('button', { name: /below/ }, { timeout: 10000 });
    hint.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.activeElement).toHaveRole('textbox'));
  },
};

export const ScrollContainer: StoryObj<{ agentState: Frame }> = {
  args: { agentState: 'proposed' },
  parameters: { layoutShift: { agentStates: states } },
  render: ({ agentState }) => <Example items={one} frame={agentState}>
    <div style={{ ...style, overflow: 'auto', inlineSize: 'min(100%, 200px)' }}>
      <AgentTarget id={postcode.target} label="Postcode">
        <SearchField label="Delivery postcode" defaultValue="BS1 4D" />
      </AgentTarget>
    </div>
  </Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const input = within(canvasElement).getByRole('searchbox');
    const target = input.closest<HTMLElement>('[data-agent-target]')!;
    const port = target.parentElement!;
    await waitFor(() => expect(target).toHaveAttribute('data-agent-state', 'proposed'));
    await expect(port.scrollWidth).toBe(port.clientWidth);
    if (globals.purpose === 'machine') return;
    const badge = within(target).getByRole('button', { name: 'Proposal for Postcode' });
    await expect(badge.getBoundingClientRect().top).toBeGreaterThanOrEqual(port.getBoundingClientRect().top);
    input.focus();
    await userEvent.keyboard('{Escape}');
    await expect(input).toHaveValue('');
    await expect(input).toHaveFocus();
  },
};
