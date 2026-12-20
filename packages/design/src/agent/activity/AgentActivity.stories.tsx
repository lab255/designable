'use client';

import { useEffect, useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { AgentProvider } from '../core/AgentProvider';
import { createAgentStore } from '../core/store';
import { createScriptedAgent } from '../core/script';
import { AgentActivity } from './AgentActivity';

export default { title: 'Agent/AgentActivity', component: AgentActivity };

function Log() {
  const [sample] = useState(() => {
    const changes = ['MP-58214', 'MP-58217', 'MP-58231'].map(id => ({
      id, target: 'orders/' + id, action: 'move', label: 'Warehouse · ' + id,
      before: { value: 'Rotterdam' }, after: { value: 'Gdańsk' },
    }));
    const adapter = createScriptedAgent([
      { type: 'act', change: { id: 'filter', action: 'filter', label: 'Orders', target: 'orders/filter',
        before: { value: 'All' }, after: { value: 'Late' } } },
      { type: 'propose', proposal: { id: 'move', risk: 'reversible', finding: 'Ship from Gdańsk', changes } },
    ]);
    const store = createAgentStore({ purpose: 'product', adapter, now: adapter.now, actions: { move: 'reversible', filter: 'view' } });
    const values = new Map(changes.map(c => [c.target, c.before.value]));
    values.set('orders/filter', 'All');
    store.scopes.set('orders', {
      read: id => ({ value: values.get(id)! }),
      apply: async c => { values.set(c.target, String(c.after.value)); },
      undo: async c => { values.set(c.target, String(c.before.value)); },
      applyBatch: async (batch, direction) => {
        for (const c of batch) values.set(c.target, String((direction === 'apply' ? c.after : c.before).value));
      },
    });
    const ready = store.send('Move late orders to Gdańsk.').then(async () => {
      adapter.advance(120000);
      await store.accept(changes.map(c => c.id));
      values.set(changes[0]!.target, 'Antwerp');
      store.refresh();
    });
    return { store, ready };
  });
  const [ready, setReady] = useState(false);
  useEffect(() => { void sample.ready.then(() => setReady(true)); }, [sample]);
  return ready && <AgentProvider store={sample.store}><AgentActivity style={{ inlineSize: '23rem' }} /></AgentProvider>;
}

export const Applied: StoryObj = {
  render: () => <Log />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const canvas = within(canvasElement);
    const undo = await canvas.findByRole('button', { name: /Undo all/ });
    await expect(canvas.getByText('You changed this after the assistant did.')).toBeVisible();
    await userEvent.tab();
    await userEvent.tab();
    await expect(undo).toHaveFocus();
  },
};
export const UndoAll: StoryObj = {
  render: () => <Log />,
  play: async context => {
    if (context.globals.kits === 'all' || context.globals.purpose === 'machine') return;
    await Applied.play!(context);
    await userEvent.keyboard('{Enter}');
    await expect(await within(context.canvasElement).findAllByText('Undone')).toHaveLength(2);
  },
};
