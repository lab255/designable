'use client';

import { useEffect, useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Stack, TextField, useKit } from '../../react';
import { AgentProvider, useAgent } from '../core/AgentProvider';
import { createAgentStore } from '../core/store';
import { createScriptedAgent } from '../core/script';
import type { AgentChange, AgentProposal } from '../core/types';
import { AgentTarget } from '../target/AgentTarget';
import { AgentPane } from '../pane/AgentPane';
import { ProposalCard } from './ProposalCard';

export default { title: 'Agent/ProposalCard', component: ProposalCard };

type Example = 'applying' | 'pane' | 'single' | 'batch' | 'individual' | 'partial' | 'consequential' | 'irreversible' | 'stale' | 'failed' | 'offline' | 'large';

function orders(example: Example): AgentProposal {
  const changes: AgentChange[] = Array.from({ length: example === 'large' ? 24 : ['batch', 'individual', 'partial'].includes(example) ? 3 : 1 }, (_, i) => {
    const id = 'MP-' + (58214 + i);
    const send = example === 'consequential';
    const remove = example === 'irreversible';
    return {
      id, label: (remove ? 'Delete order' : send ? 'Delivery email' : 'Promised date') + ' · ' + id,
      target: 'orders/' + id + '/promised', action: 'update',
      before: { value: remove ? 'Draft' : send ? 'Not sent' : '16 Nov' },
      after: { value: remove ? 'Deleted' : send ? 'Delivery on 14 Nov' : i % 2 ? '13 Nov' : '14 Nov' },
    };
  });
  return { id: 'dates', changes, risk: 'reversible',
    finding: example === 'consequential' ? 'Email the customer a revised delivery date.' :
      example === 'irreversible' ? 'Remove the duplicate draft order.' :
      changes.length === 1 ? 'This order can arrive two days earlier.' : 'The next sailing has space for ' + changes.length + ' orders.',
    reason: example === 'irreversible' ? 'The purchase order already has a confirmed shipment.' :
      example === 'consequential' ? 'The carrier confirmed the new delivery slot.' :
      'The carrier released more space on the 11 Nov sailing from Rotterdam.',
  };
}

function Preview({ example, proposal }: { example: Example; proposal: AgentProposal }) {
  const { store } = useAgent();
  const first = proposal.changes[0]!;
  return <Stack gap="lg" style={{ inlineSize: '27rem', maxInlineSize: '100%' }}>
    {example === 'pane'
      ? <div style={{ blockSize: '38rem' }}><AgentPane placement="dock" defaultOpen shortcut /></div>
      : <ProposalCard proposal={proposal} groupBy={c => Number(c.id.slice(3)) < 58226 ? 'Rotterdam' : 'Gdańsk'} />}
    {(example === 'single' || example === 'pane') && <AgentTarget id={first.target} label={first.label} marker="none">
      <TextField label={first.label} isReadOnly value={String(store.scopes.get('orders')!.read(first.target).value)} />
    </AgentTarget>}
  </Stack>;
}

function Sample({ example }: { example: Example }) {
  const { purpose } = useKit();
  const [story] = useState(() => {
    const proposal = orders(example);
    const adapter = createScriptedAgent([{ type: 'propose', proposal }]);
    const store = createAgentStore({ purpose: 'product', adapter, now: adapter.now, actions: {
      update: example === 'consequential' ? { risk: example, consequence: 'Sends to customer' } :
        example === 'irreversible' ? example : 'reversible',
    } });
    const values = new Map(proposal.changes.map(c => [c.target, c.before]));
    const first = proposal.changes[0]!;
    if (example === 'stale') values.set(first.target, { value: '15 Nov' });
    let fail = example === 'failed';
    store.scopes.set('orders', {
      read: id => values.get(id)!,
      apply: async c => {
        if (example === 'applying') await new Promise(() => {});
        if (fail) { fail = false; throw new Error('The carrier did not respond. Try again.'); }
        values.set(c.target, c.after);
      },
      undo: async c => { values.set(c.target, c.before); },
      applyBatch: example === 'individual' ? undefined : async (changes, direction) => {
        for (const c of changes) values.set(c.target, direction === 'apply' ? c.after : c.before);
      },
    });
    store.registry.scopes.set('orders', { reveal: () => {
      const node = store.registry.nodes.get(first.target);
      return node ? { status: 'shown', node } : { status: 'gone', reason: 'Open Orders to view this record.' };
    } });
    // Seed a product history, then switch to the active kit before the first eligibility read.
    const ready = store.send('Check the late orders.').then(async () => {
      if (example === 'applying') void store.accept(first.id);
      if (example === 'failed' || example === 'partial') await store.accept(first.id);
      if (example === 'partial') store.reject(proposal.changes[1]!.id);
      if (example === 'offline') store.setOffline(true);
      store.options.purpose = purpose;
    });
    return { store, proposal, ready };
  });
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { void story.ready.then(() => setLoaded(true)); }, [story]);
  return loaded && <AgentProvider store={story.store}><Preview proposal={story.proposal} example={example} /></AgentProvider>;
}

type Play = NonNullable<StoryObj['play']>;
const rowPlay: Play = async ({ canvasElement, globals }) => {
  if (globals.kits === 'all') return;
  const canvas = within(canvasElement);
  const row = (await canvas.findAllByRole('row'))[0]!;
  row.focus();
  await userEvent.tab();
  await expect(within(row).getByRole('button', { name: 'Show' })).toHaveFocus();
};
export const Single: StoryObj = {
  render: () => <Sample example="single" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const row = await canvas.findByRole('row', { name: /Promised date/ });
    row.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('textbox', { name: /Promised date/ })).toHaveFocus());
  },
};
export const Batch: StoryObj = {
  render: () => <Sample example="batch" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const rows = await canvas.findAllByRole('row');
    rows[0]!.focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(rows[2]).toHaveFocus();
    if (globals.purpose === 'machine') return;
    await userEvent.keyboard(' ');
    await expect(rows[2]).toHaveAttribute('aria-selected', 'false');
    await userEvent.tab();
    await userEvent.tab();
    await expect(within(rows[2]!).getByRole('button', { name: 'Reject' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(rows[0]).toHaveFocus());
    const accept = canvas.getByRole('button', { name: 'Accept 2 changes' });
    accept.focus();
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByText('2 applied · 1 rejected', { selector: '.able-Text' })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: /next sailing/ })).toHaveFocus();
  },
};
export const OneAtATime: StoryObj = {
  render: () => <Sample example="individual" />,
  play: async context => {
    const { canvasElement, globals } = context;
    if (globals.kits === 'all') return;
    if (globals.purpose === 'machine') return rowPlay(context);
    const canvas = within(canvasElement);
    const rows = await canvas.findAllByRole('row');
    await expect(canvas.getByText('These changes cannot be applied together.')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Accept 3 changes' })).toBeDisabled();
    rows[0]!.focus();
    await userEvent.tab();
    await userEvent.tab();
    await expect(within(rows[0]!).getByRole('button', { name: 'Accept' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(rows[1]).toHaveFocus());
    await expect(await canvas.findByRole('button', { name: 'Accept 2 changes' })).toBeDisabled();
    await expect(canvas.getAllByRole('button', { name: 'Accept' })).toHaveLength(2);
  },
};
export const PartlyDecided: StoryObj = { render: () => <Sample example="partial" />, play: rowPlay };
export const Stale: StoryObj = { render: () => <Sample example="stale" />, play: rowPlay };
export const Failed: StoryObj = { render: () => <Sample example="failed" />, play: rowPlay };
export const Applying: StoryObj = { render: () => <Sample example="applying" />, play: rowPlay };
export const Offline: StoryObj = { render: () => <Sample example="offline" />, play: rowPlay };
export const Irreversible: StoryObj = { render: () => <Sample example="irreversible" />, play: rowPlay };
export const Consequential: StoryObj = {
  render: () => <Sample example="consequential" />,
  play: async context => {
    const { canvasElement, globals } = context;
    if (globals.kits === 'all') return;
    if (globals.purpose !== 'product') {
      await rowPlay(context);
      await expect(within(canvasElement).queryByRole('button', { name: /Accept/ })).toBeNull();
      return;
    }
    const accept = await within(canvasElement).findByRole('button', { name: 'Accept 1 change' });
    accept.focus();
    await userEvent.keyboard('{Enter}');
    const dialog = await within(document.body).findByRole('alertdialog', { name: 'Sends to customer' });
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
  },
};
export const ReviewSheet: StoryObj = {
  render: () => <Sample example="large" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const review = await within(canvasElement).findByRole('button', { name: 'Review 24 changes' });
    review.focus();
    await userEvent.keyboard('{Enter}');
    const sheet = await within(document.body).findByRole('dialog', { name: 'Review 24 changes' });
    const grid = within(sheet);
    await expect(grid.getAllByRole('row')).toHaveLength(24);
    if (globals.purpose !== 'machine') {
      grid.getByRole('checkbox', { name: /Rotterdam/ }).focus();
      await userEvent.keyboard(' ');
      grid.getAllByRole('row')[0]!.focus();
      await userEvent.keyboard(' {Shift>}{ArrowDown}{/Shift}');
      await expect(grid.getByRole('button', { name: 'Accept 14 changes' })).toBeEnabled();
    }
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(review).toHaveFocus());
  },
};
export const InPane: StoryObj = {
  render: () => <Sample example="pane" />,
  play: async context => {
    await Single.play!(context);
    if (context.globals.kits === 'all' || context.globals.purpose === 'machine') return;
    await userEvent.keyboard('{Control>}.{/Control}');
    await waitFor(() => expect(within(context.canvasElement).getByRole('row')).toHaveFocus());
  },
};
