'use client';

import { useEffect, useRef, useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Badge, Button, DataGrid, Stack, type DataColumn, type DataGridHandle } from '../../react';
import { AgentProvider, useAgent } from '../core/AgentProvider';
import { createScriptedAgent } from '../core/script';
import type { RevealResult } from '../core/types';
import { AgentScope } from './AgentScope';
import { AgentTarget } from './AgentTarget';

export default { title: 'Agent/VirtualGrid' };
const rows = Array.from({ length: 2000 }, (_, i) => ({ id: String(i + 1), status: i % 2 ? 'Late' : 'Ready' }));
function Promised({ id }: { id: string }) {
  const { store } = useAgent();
  const key = 'orders/' + id + '/promised';
  return <AgentTarget as="span" label={'Promised · MP-' + id} id={key}>
    {store.target(key)?.state === 'changed' ? '14 Nov' : '12 Nov'}
  </AgentTarget>;
}
const columns: DataColumn<(typeof rows)[number]>[] = [
  { id: 'order', label: 'Order', value: r => 'MP-' + r.id },
  { id: 'status', label: 'Status', value: r => r.status },
  { id: 'promised', label: 'Promised', value: () => '12 Nov',
    render: r => <Promised id={r.id} /> },
];
const target = 'orders/1640/promised';
const ids = ['orders/1/promised', target, 'orders/1999/promised', 'orders/1640'];
const script = () => createScriptedAgent([...ids.flatMap(id => [
  { type: 'call.start', id, tool: 'reschedule', executes: 'app' },
  { type: 'call.ready', id, input: id },
] as const), { type: 'turn.end', reason: 'tool_use' }]);
function Orders({ hidden, values }: { hidden?: 'filter' | 'column'; values: Map<string, string> }) {
  const grid = useRef<DataGridHandle>(null);
  const agent = useAgent();
  const [result, setResult] = useState<RevealResult>();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void agent.send('Review dispatch dates.');
  }, [agent.send]);
  return <Stack gap="lg" style={{ font: 'var(--able-text-body)', color: 'var(--able-color-label)', letterSpacing: 'var(--able-text-body-tracking)', inlineSize: 'min(100%, 52rem)' }}>
    <Button onPress={async () => setResult(await agent.show(target))}>Show MP-1640</Button>
    {result?.status === 'hidden' && <Button onPress={async () => {
      result.unhide();
      await new Promise(requestAnimationFrame);
      setResult(await agent.show(target));
    }}>{result.reason} · Show anyway</Button>}
    {result?.status === 'gone' && <span>{result.reason}</span>}
    <AgentScope id="orders" read={id => ({ value: values.get(id) ?? '12 Nov' })} indexOf={id => Number(id.split('/')[1])}
      reveal={id => grid.current!.reveal(id.split('/')[1]!, id.split('/')[2])}>
      <DataGrid gridRef={grid} label="Orders" selectable={false} rows={rows} pagination pageSizeOptions={[1000]}
        rowProps={row => ({ ...agent.targetAttributes('orders/' + row.id), style: { fontVariantNumeric: 'tabular-nums' } })}
        defaultViewState={{ filters: hidden === 'filter' ? { status: 'Ready' } : {}, hiddenColumns: hidden === 'column' ? ['promised'] : [] }}
        columns={columns} />
    </AgentScope>
  </Stack>;
}
function Example({ hidden }: { hidden?: 'filter' | 'column' }) {
  const [adapter] = useState(script);
  const [values] = useState(() => new Map([['orders/1640', 'Standard']]));
  return <AgentProvider tools={[{
    name: 'reschedule', title: 'Reschedule', description: 'Reschedule delivery', effect: 'write', risk: 'reversible',
    input: { type: 'string' }, preview: input => [input === 'orders/1640'
      ? { id: input, target: input, label: 'Priority', before: { value: 'Standard' }, after: { value: 'Express' } }
      : { id: String(input), target: String(input), label: 'Promised', before: { value: '12 Nov' }, after: { value: '14 Nov' } }],
    run: async (_, { changes }) => {
      for (const c of changes) values.set(c.target, String(c.after.value));
    },
    undo: async (_, { changes }) => {
      for (const c of changes) values.set(c.target, String(c.before.value));
    },
  }]} adapter={adapter}><Orders values={values} hidden={hidden} /></AgentProvider>;
}
const example = (hidden?: 'filter' | 'column'): StoryObj => ({
  render: () => <Example hidden={hidden} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const show = canvas.getByRole('button', { name: 'Show MP-1640' });
    show.focus();
    await userEvent.keyboard('{Enter}');
    if (hidden) {
      const unhide = await canvas.findByRole('button', { name: /Show anyway/ });
      unhide.focus();
      await userEvent.keyboard('{Enter}');
    }
    await waitFor(() => {
      const cell = canvasElement.querySelector('[data-agent-target="' + target + '"]')?.closest('[data-grid-column]');
      expect(cell).toHaveFocus();
      expect(cell).toHaveAccessibleDescription(/14 Nov/);
    }, { timeout: 2500 });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    await expect(document.activeElement).toHaveAttribute('data-grid-column', 'promised');
    const row = document.activeElement?.closest('[role=row]');
    await expect(row).toHaveAttribute('data-key', '1640');
    await expect((row as HTMLElement).style.fontVariantNumeric).toBe('tabular-nums');
    await expect(row).toHaveAttribute('data-agent-state', 'proposed');
    await expect(row).toHaveAccessibleDescription(/Priority.*Standard.*Express/);
  },
});
export const Reveal = example();
export const Filtered = example('filter');
export const HiddenColumn = example('column');

// Retention ends as soon as the person chooses another filter.
function LateOrders() {
  const [late, showLate] = useState(true);
  const [status, setStatus] = useState('Late');
  const [adapter] = useState(() => createScriptedAgent([
    { type: 'call.start', id: 'move', tool: 'move', executes: 'app' },
    { type: 'call.ready', id: 'move', input: {} },
    { type: 'turn.end', reason: 'tool_use' },
  ]));
  const orders = [{ id: '1640', status }, { id: '1642', status: 'Late' }, { id: '1643', status: 'Ready' }];
  return <AgentProvider adapter={adapter} tools={[{
    name: 'move', title: 'Reschedule MP-1640', description: 'Reserve the next sailing.', effect: 'write',
    risk: 'reversible', input: { type: 'object' },
    preview: () => [{ id: 'status', target: 'orders/1640/status', label: 'Status', before: { value: 'Late' }, after: { value: 'Ready' } }],
    run: async (_, { changes }) => {
      for (const c of changes) setStatus(String(c.after.value));
    },
    undo: async (_, { changes }) => {
      for (const c of changes) setStatus(String(c.before.value));
    },
  }]}>
    <AgentScope id="orders" read={() => ({ value: status })} style={{ inlineSize: 'min(100%, 44rem)' }}>
      {({ retained, release }) => <Stack gap="lg">
        <Actions toggle={() => { release(); showLate(!late); }} late={late} />
        <DataGrid label="Dispatch" selectable={false}
          rows={orders} retainedRows={retained}
          viewState={{ filters: late ? { status: 'Late' } : {}, sort: { column: 'status', direction: 'descending' } }}
          columns={[{ ...columns[0]!, render: r => <><span>MP-{r.id}</span>
            {late && r.status !== 'Late' && <> <Badge>No longer matches Late</Badge></>}</> },
            { id: 'status', label: 'Status', value: r => r.status,
            render: r => r.id !== '1640' ? r.status :
              <AgentTarget as="span" label="Status" id="orders/1640/status">{r.status}</AgentTarget> }]} />
      </Stack>}
    </AgentScope>
  </AgentProvider>;
}
function Actions({ late, toggle }: { late: boolean; toggle(): void }) {
  const { send, calls } = useAgent();
  return <>
    <Button variant="outline" onPress={toggle}>{late ? 'Show all orders' : 'Show late orders'}</Button>
    <Button isDisabled={!!calls.length} onPress={() => void send('Find a sailing for MP-1640.')}>Reschedule MP-1640</Button>
  </>;
}
export const Retained: StoryObj = {
  render: () => <LateOrders />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'Show all orders' });
    canvas.getByRole('button', { name: 'Reschedule MP-1640' }).focus();
    await userEvent.keyboard('{Enter}');
    const target = canvasElement.querySelector<HTMLElement>('[data-agent-target="orders/1640/status"]')!;
    await waitFor(() => expect(target).toHaveAttribute('data-agent-state', 'proposed'));
    const cell = target.closest<HTMLElement>('[data-grid-column]')!;
    cell.focus();
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    const dialog = await within(document.body).findByRole('dialog');
    await waitFor(() => expect(dialog).toHaveFocus());
    within(dialog).getByRole('button', { name: 'Approve' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvasElement.querySelector('[data-agent-target="orders/1640/status"]')).toHaveAttribute('data-agent-state', 'changed'));
    await waitFor(() => expect(canvasElement.querySelector('[data-agent-target="orders/1640/status"]')?.closest('[data-grid-column]')).toHaveFocus());
    await expect(canvas.getByText('MP-1640')).toBeVisible();
    await expect(canvas.getByText('No longer matches Late')).toBeVisible();
    toggle.focus();
    await userEvent.keyboard('{Enter}');
    const filter = await canvas.findByRole('button', { name: 'Show late orders' });
    filter.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.queryByText('MP-1640')).toBeNull());
  },
};
