'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLandmark } from 'react-aria/useLandmark';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { DataGrid, MessagesProvider, Stack, Text, Toast, ToastQueue, type DataGridHandle } from '../../react';
import { AgentPane, AgentProvider, AgentScope, AgentTarget, createAgentStore, createScriptedAgent, useAgent, type AgentChange } from '../index';

export default { title: 'Agent/Journeys/Orders' };

const changes: AgentChange[] = [
  ['MP-58214', 'Dispatch', 'Rotterdam · 12 Nov', 'Gdańsk · 14 Nov', 'Gdańsk can cover the whole order.'],
  ['MP-58217', 'Promised', '12 Nov', '13 Nov', 'Space on tomorrow’s sailing.'],
  ['MP-58231', 'Service', 'Standard', 'Express', 'Adds €18.40 to carriage.'],
].map(([id, label, before, after, reason]) => ({
  id: id!, target: 'orders/' + id + '/plan', label: label + ' · ' + id, action: 'dispatch',
  before: { value: before! }, after: { value: after! }, reason,
}));

function Desk({ queue }: { queue: ToastQueue }) {
  const { store, targetAttributes } = useAgent();
  const grid = useRef<DataGridHandle>(null);
  const main = useRef<HTMLElement>(null);
  const { landmarkProps } = useLandmark({ role: 'main', focus: () => main.current?.focus() }, main);
  const rows = changes.map(c => ({ ...c, value: String(store.scopes.get('orders')!.read(c.target).value) }));
  return <div style={{ ...layout, inlineSize: '68rem' }}>
    <main {...landmarkProps} ref={main} tabIndex={-1} style={{ minInlineSize: 0, minBlockSize: '26rem' }}>
      <Stack gap="lg">
        <Text as="h1" role="title1">Late orders</Text>
        <Text as="h2" role="headline">Rotterdam · Dispatch</Text>
        <AgentScope id="orders" hints={false} reveal={target => grid.current!.reveal(target.split('/')[1]!, 'plan')}>
          <DataGrid label="Late orders" gridRef={grid} rows={rows} selectable={false}
            rowProps={r => ({ ...targetAttributes('orders/' + r.id), 'data-agent-state': targetAttributes(r.target)['data-agent-state'] })}
            columns={[
              { id: 'order', label: 'Order', value: r => r.id },
              { id: 'plan', label: 'Dispatch plan', value: r => r.value,
                render: r => <AgentTarget as="span" id={r.target} label={r.label} style={{ inlineSize: '100%' }}>{r.value}</AgentTarget> },
            ]} />
        </AgentScope>
      </Stack>
    </main>
    <div style={{ minInlineSize: 0, blockSize: '44rem' }}><MessagesProvider messages={{ agentStatus: { review: n => n + ' to review' } }}>
      <AgentPane defaultOpen placement="dock" shortcut />
    </MessagesProvider></div>
    <Toast queue={queue} />
  </div>;
}

const layout = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 26rem), 1fr))',
  gap: 'var(--able-space-xl)', maxInlineSize: '100%', alignItems: 'start' };

function Sample() {
  const [sample] = useState(() => {
    const adapter = createScriptedAgent([
      { type: 'step', id: 'read', label: 'Reading orders', status: 'done' },
      { type: 'step', id: 'stock', label: 'Checking stock', status: 'done' },
      { type: 'propose', proposal: { id: 'late', finding: '3 late Rotterdam orders can ship sooner.', changes, risk: 'reversible' } },
    ]);
    const store = createAgentStore({ purpose: 'product', actions: { dispatch: 'reversible' }, adapter, now: adapter.now });
    const queue = new ToastQueue();
    const values = new Map(changes.map(c => [c.target, c.before]));
    const commit = async (batch: readonly AgentChange[], direction: 'apply' | 'undo') => {
      const undo = direction === 'undo';
      if (batch.some(c => values.get(c.target)?.value !== (undo ? c.after : c.before).value)) throw Error('Review the current plan.');
      for (const c of batch) values.set(c.target, undo ? c.before : c.after);
      if (!undo) queue.add({ title: batch.length === 1 ? '1 order updated' : batch.length + ' orders updated',
        action: { label: 'Undo', onPress: () => void store.undo(batch.map(c => c.id)) } });
    };
    store.scopes.set('orders', { read: id => values.get(id)!, check: () => undefined,
      apply: c => commit([c], 'apply'), undo: c => commit([c], 'undo'), applyBatch: commit });
    return { store, queue, ready: store.send('Re-plan the late Rotterdam orders.') };
  });
  const [ready, setReady] = useState(false);
  // The script yields only microtasks. Mount the grid before the first paint.
  useLayoutEffect(() => { void sample.ready.then(() => flushSync(() => setReady(true))); }, [sample]);
  return ready && <AgentProvider store={sample.store}><Desk queue={sample.queue} /></AgentProvider>;
}

export const ReplanLateOrders: StoryObj = {
  render: () => <Sample />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const first = await canvas.findByRole('row', { name: /Dispatch · MP-58214/ });
    const target = canvasElement.querySelector('[data-agent-target="orders/MP-58231/plan"]')!;
    await expect(target).toHaveAttribute('data-agent-state', 'suggested');
    await expect(target.closest('[role=row]')).toHaveAttribute('data-agent-state', 'suggested');
    first.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    const last = canvas.getByRole('row', { name: /Service · MP-58231/ });
    await expect(last).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(target.closest('[data-grid-column]')).toHaveFocus());
    await userEvent.keyboard('{Shift>}{F10}{/Shift}');
    const dialog = await within(document.body).findByRole('dialog', { name: /Review suggestion for Service/ });
    if (globals.purpose === 'machine') {
      await userEvent.keyboard('{Escape}');
      return;
    }
    const reject = within(dialog).getByRole('button', { name: 'Reject' });
    reject.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(target).toHaveAttribute('data-agent-state', 'idle'));
    await userEvent.keyboard('{F6}');
    await waitFor(() => expect(last).toHaveFocus());
    const accept = canvas.getByRole('button', { name: 'Accept 2 changes' });
    accept.focus();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByText('2 applied · 1 rejected', { selector: '.able-Text' })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: /3 late Rotterdam/ })).toHaveFocus();
    await expect(target).toHaveTextContent('Standard');
    const toast = await within(document.body).findByText('2 orders updated');
    await waitFor(() => expect(toast).toBeVisible());
    const close = within(toast.closest<HTMLElement>('.able-Toast')!).getAllByRole('button').at(-1)!;
    close.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(toast).not.toBeInTheDocument());
  },
};
