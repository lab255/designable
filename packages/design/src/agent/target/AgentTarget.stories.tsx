'use client';

import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useLandmark } from 'react-aria/useLandmark';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, DataGrid, type DataColumn, InlineEdit, PropertyList, Stack, Surface, TextField, useKit } from '../../react';
import { SetpointEditor } from '../../machine';
import {
  AgentDiff, AgentMarker, AgentProvider, AgentScope, AgentTarget, createAgentStore, createScriptedAgent,
  useAgent, useAgentActions, useAgentPane, useAgentTarget, type AgentChange, type AgentValue,
} from '../index';

export default { title: 'Agent/AgentTarget', component: AgentTarget };

const change = (key: string, label: string, before: AgentValue, after: AgentValue): AgentChange => ({
  id: key, action: 'update', target: 'order/' + key, label, before, after,
});
const postcode = { ...change('postcode', 'Postcode', { value: 'BS1 4D' }, { value: 'BS1 4DJ' }),
  reason: 'The final letter is legible on the delivery note.' };
const warehouse = change('warehouse', 'Warehouse', { value: 'Rotterdam' }, { value: 'Gdańsk' });
const setpoint = change('temperature', 'Outlet setpoint', { value: 72, unit: '°C' }, { value: 66, unit: '°C' });
const states = [
  postcode, change('applying', 'Service', { value: 'Standard' }, { value: 'Express' }),
  warehouse, change('conflict', 'Promised date', { value: '12 Nov' }, { value: '14 Nov' }),
  change('failed', 'Reference', { value: 'PO-229' }, { value: 'PO-2291' }),
  change('stale', 'Dispatch time', { value: '14:30' }, { value: '15:00' }),
  change('rejected', 'Carrier', { value: 'Rail' }, { value: 'Road' }),
];

function Example({ items, children, simulate = false }: { items: AgentChange[]; children: ReactNode; simulate?: boolean }) {
  const { purpose } = useKit();
  const [store] = useState(() => {
    const adapter = createScriptedAgent(items.map(c => ({ type: 'propose', proposal: {
      id: c.id, finding: c.label, changes: [c], risk: 'draft',
    } })));
    const store = createAgentStore({ purpose, actions: {
      update: 'draft',
      dispatch: { risk: 'consequential', consequence: 'The carrier receives a revised delivery address.' },
    }, adapter, now: adapter.now });
    const values = new Map(items.map(c => [c.target, c.before]));
    store.scopes.set('order', {
      read: id => values.get(id)!,
      check: c => c.id === 'stale' ? 'Dispatch has closed.' : undefined,
      apply: async c => {
        if (c.id === 'applying') await new Promise(() => {});
        if (c.id === 'failed') throw new Error('Reference already in use.');
        values.set(c.target, c.after);
      },
      undo: async c => { values.set(c.target, c.before); },
    });
    if (values.has('order/conflict')) values.set('order/conflict', { value: '13 Nov' });
    return store;
  });
  useEffect(() => {
    if (store.getSnapshot().runs.length) return;
    void store.send('Check delivery details.').then(() => {
      if (!simulate) return;
      const apply = purpose === 'machine' ? store.confirmOnScreen : store.accept;
      void apply('warehouse');
      void apply('applying');
      void apply('failed');
      if (purpose !== 'machine') void apply('stale');
      store.reject('rejected');
    });
  }, [store, simulate, purpose]);
  return <AgentProvider store={store}>{children}</AgentProvider>;
}
function Fields() {
  const { store, changes } = useAgent();
  return <Stack gap="xl" style={{ font: 'var(--able-text-body)', color: 'var(--able-color-label)', letterSpacing: 'var(--able-text-body-tracking)', inlineSize: '24rem' }}>
    {states.map(c => <AgentTarget key={c.id} id={c.target} label={c.label}>
      <TextField label={c.label} value={String(store.scopes.get('order')!.read(c.target).value)} isReadOnly
        description={changes.get(c.id)?.error} />
    </AgentTarget>)}
  </Stack>;
}
export const States: StoryObj = {
  render: () => <Example items={states} simulate><Fields /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const marker = await canvas.findByRole('button', { name: /Review suggestion for Postcode/ });
    const input = canvas.getByRole('textbox', { name: 'Postcode' });
    input.focus();
    await userEvent.tab();
    await expect(marker).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(input).toHaveFocus();
    input.blur();
  },
};

function Link() {
  const { show, changes } = useAgent();
  const [value, setValue] = useState('BS1 4D');
  const record = changes.get(postcode.id);
  useAgentActions('order', {
    read: () => ({ value }),
    apply: async c => setValue(String(c.after.value)),
    undo: async c => setValue(String(c.before.value)),
    check: () => undefined,
  });
  const pane = useRef<HTMLElement>(null);
  const main = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const aside = useLandmark({ role: 'complementary', 'aria-label': 'Assistant', focus: () => button.current?.focus() }, pane);
  const workspace = useLandmark({ role: 'main', focus: () => main.current?.querySelector('input')?.focus() }, main);
  useAgentPane({ element: () => pane.current, open: () => button.current?.focus(), shortcut: true });
  return <Stack gap="xl" style={{ font: 'var(--able-text-body)', color: 'var(--able-color-label)', letterSpacing: 'var(--able-text-body-tracking)', inlineSize: '25rem' }}>
    <aside style={{ boxSizing: 'border-box' }} {...aside.landmarkProps} ref={pane}>
      <Button ref={button} onPress={() => void show(postcode.target)}>Show postcode</Button>
    </aside>
    <main style={{ boxSizing: 'border-box' }} {...workspace.landmarkProps} ref={main}>
      <AgentTarget id={postcode.target} label={postcode.label}>
        <TextField label="Postcode" value={value} onChange={setValue} description={
          record && !record.reviewed && record.status !== 'rejected' ?
            <AgentDiff before={record.current ?? postcode.before} after={postcode.after} applied={record.status === 'applied'} /> :
            'Delivery address'
        } />
      </AgentTarget>
    </main>
  </Stack>;
}
export const Default: StoryObj = {
  render: () => <Example items={[postcode]}><Link /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Show postcode' });
    const input = canvas.getByRole('textbox', { name: 'Postcode' });
    await canvas.findByRole('button', { name: /Review suggestion for Postcode/ });
    button.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(input).toHaveFocus());
    await expect(input).toHaveAccessibleDescription(/BS1 4DJ/);
    await userEvent.keyboard('{F6}');
    await waitFor(() => expect(button).toHaveFocus());
  },
};
function Address() {
  const { store } = useAgent();
  return <AgentTarget id={postcode.target} label={postcode.label}>
    <TextField label={postcode.label} isReadOnly value={String(store.scopes.get('order')!.read(postcode.target).value)} />
  </AgentTarget>;
}
export const Consequential: StoryObj = {
  globals: { purpose: 'product' },
  render: () => <Example items={[{ ...postcode, action: 'dispatch' }]}><Address /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Postcode' });
    const press = async (name: string | RegExp, root = document.body) => {
      const button = await within(root).findByRole('button', { name });
      button.focus();
      await userEvent.keyboard('{Enter}');
    };
    for (const action of ['Accept', 'Undo']) {
      await press(/Review suggestion for Postcode/, canvasElement);
      const popover = await within(document.body).findByRole('dialog');
      await press(action, popover);
      const alert = await within(document.body).findByRole('alertdialog', { name: action + ' · Postcode' });
      await expect(alert).toHaveAccessibleDescription(/carrier receives a revised delivery address/);
      await waitFor(() => expect(within(alert).getByRole('button', { name: 'Cancel' })).toHaveFocus());
      await expect(input).toHaveValue(action === 'Accept' ? 'BS1 4D' : 'BS1 4DJ');
      await press(action, alert);
      await waitFor(() => expect(input).toHaveValue(action === 'Accept' ? 'BS1 4DJ' : 'BS1 4D'));
      await waitFor(() => expect(input).toHaveFocus());
    }
  },
};

function Details() {
  const row = useAgentTarget(warehouse.target, { label: warehouse.label });
  const { store, accept, claim, changes } = useAgent();
  const [value, setValue] = useState('BS1 4D');
  const [draft, setDraft] = useState<string>();
  const release = useRef<() => void>(undefined);
  const inline = changes.get(postcode.id);
  useAgentActions('address', {
    read: () => ({ value }),
    apply: async c => setValue(String(c.after.value)),
    undo: async c => setValue(String(c.before.value)),
    edit: c => setDraft(String(c.after.value)),
    check: () => undefined,
  });
  return <Stack gap="xl" style={{ font: 'var(--able-text-body)', color: 'var(--able-color-label)', letterSpacing: 'var(--able-text-body-tracking)', inlineSize: '32rem' }}>
    <PropertyList items={[
      { label: 'Order', value: 'MP-58214' },
      { label: 'Warehouse', rowProps: row.props, value: row.change
        ? <AgentDiff before={row.change.before} after={row.change.after} applied={row.state === 'applied'} />
        : String(store.scopes.get('order')!.read(warehouse.target).value), action: <AgentMarker id={warehouse.target} /> },
    ]} />
    <AgentTarget id="address/postcode" label={postcode.label}>
      <InlineEdit key={draft} label="Postcode" value={value} initialDraft={draft}
        onEditingChange={editing => {
          if (editing) release.current = claim('address/postcode');
          else { release.current?.(); setDraft(undefined); }
        }}
        onSave={async next => {
          if (draft != null) await accept(postcode.id, { edited: { value: next } });
          else setValue(next);
        }} />
      {inline?.status === 'suggested' && <AgentDiff before={inline.change.before} after={inline.change.after} />}
    </AgentTarget>
    <AgentTarget as="section" id={setpoint.target} label="Outlet setpoint">
      <Surface><SetpointEditor label="Outlet setpoint" value={72} initialDraft={66} min={50} max={80} unit="°C" onConfirm={() => {}} /></Surface>
      <AgentDiff before={setpoint.before} after={setpoint.after} delta limits={{ low: 50, high: 80, unit: '°C' }} />
    </AgentTarget>
  </Stack>;
}
export const DetailsAndSetpoint: StoryObj = {
  render: () => <Example items={[{ ...postcode, target: 'address/postcode' }, warehouse, setpoint]}><Details /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const marker = await canvas.findByRole('button', { name: /Review suggestion for Warehouse/ });
    marker.focus();
    await userEvent.keyboard('{Enter}');
    await within(document.body).findByRole('dialog', { name: /Review suggestion for Warehouse/ });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(marker).toHaveFocus());
    const input = canvas.getByRole('spinbutton', { name: /Outlet setpoint/ });
    input.focus();
    await userEvent.keyboard('{Escape}');
    await expect(input).toHaveValue('72');
  },
};
const shipments = [
  { id: 'MP-58214', target: 'order/dispatch' },
  { id: 'MP-58217', target: 'order/conflict' },
  { id: 'MP-58218', target: warehouse.target },
];
// Memoize the grid and the row factory to exercise changes on already mounted rows.
const shipmentColumns: DataColumn<(typeof shipments)[number]>[] = [
  { id: 'order', label: 'Order', value: r => r.id },
  { id: 'code', label: 'Postcode', value: r => r.id === 'MP-58214' ? 'BS1 4D' : 'BS1 4DJ',
    render: r => r.id === 'MP-58214' ? <AgentTarget as="span" id={postcode.target} label={postcode.label}>BS1 4D</AgentTarget> : 'BS1 4DJ' },
];
const ShipmentGrid = memo(DataGrid<(typeof shipments)[number]>);
function Grid() {
  const { targetAttributes } = useAgent();
  const [selection, select] = useState(() => new Set(['MP-58217', 'MP-58218']));
  const rowProps = useCallback((row: (typeof shipments)[number]) => ({
    className: 'shipment-row', ...targetAttributes(row.target),
  }), [targetAttributes]);
  return <ShipmentGrid label="Shipments" pinned rows={shipments} selectedIds={selection} onSelectionChange={select}
    rowProps={rowProps} columns={shipmentColumns} />;
}
export const GridTargets: StoryObj = {
  render: () => <Example items={[postcode, warehouse, states[3]!]}><Grid /></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await waitFor(() => expect(canvasElement.querySelector('[data-agent-target="order/postcode"]')).toHaveAttribute('data-agent-state', 'suggested'));
    await new Promise(requestAnimationFrame);
    const row = canvasElement.querySelector<HTMLElement>('[data-agent-target="order/conflict"]')!;
    await waitFor(() => expect(row).toHaveAttribute('data-agent-state', 'conflict'));
    await expect(row).toHaveClass('shipment-row', row.closest('.able-DataGrid-table') ? 'react-aria-Row' : 'able-ListItem');
    await expect(row).toHaveAttribute('data-selected');
    await expect(row).toHaveAccessibleDescription(/Promised date.*13 Nov.*14 Nov/);
    const checkbox = row.querySelector('[data-selection-cell]');
    await expect(getComputedStyle(checkbox ?? row, '::before').borderLeftStyle).toBe('dashed');
    await expect(getComputedStyle(row, '::after').borderLeftStyle).toBe('solid');
    if (row.matches('tr')) {
      const code = row.querySelector('[data-grid-column="code"]')!;
      await expect(code.getBoundingClientRect().width).toBeGreaterThan(0);
      await expect(code.getBoundingClientRect().left).toBe(canvasElement.querySelector('[data-grid-column="code"]')!.getBoundingClientRect().left);
    }
    const target = canvasElement.querySelector<HTMLElement>('[data-agent-target="order/postcode"]')!;
    const cell = target.closest<HTMLElement>('[data-grid-column]')!;
    if (!cell.hasAttribute('role')) {
      cell.closest<HTMLElement>('[role=row]')?.focus();
      await new Promise(requestAnimationFrame);
    }
    cell.focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    const dialog = await within(document.body).findByRole('dialog', { name: /Review suggestion for Postcode/ });
    if (globals.purpose !== 'machine') await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Accept' })).toBeEnabled());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(cell).toHaveFocus());
  },
};

const addresses = Array.from({ length: 7 }, (_, i) => ({ ...postcode, id: String(i), target: 'order/' + i, label: 'Delivery ' + (i + 1) }));
export const Offscreen: StoryObj = {
  render: () => <Example items={addresses}><AgentScope id="order" indexOf={id => Number(id.split('/')[1])}
    style={{ blockSize: '28rem', inlineSize: '24rem', overflow: 'auto', padding: 'var(--able-space-md)' }}>
    <Stack gap="xl">{addresses.map(c => <AgentTarget key={c.id} id={c.target} label={c.label}>
      <TextField label={c.label} defaultValue="BS1 4D" />
    </AgentTarget>)}</Stack>
  </AgentScope></Example>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const hint = await within(canvasElement).findByRole('button', { name: /below/ });
    hint.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(document.activeElement).toHaveRole('textbox'));
  },
};
