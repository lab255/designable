// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AgentActivity } from '../activity/AgentActivity';
import { AgentProvider } from '../core/AgentProvider';
import { createAgentStore } from '../core/store';
import type { AgentValue, RiskClass } from '../core/types';
import { ProposalCard } from './ProposalCard';
import { decisions } from './decisions';

beforeEach(() => {
  vi.stubGlobal('CSS', { escape: (s: string) => s });
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

async function setup(risk: RiskClass) {
  const apply = vi.fn(async () => {});
  const store = createAgentStore({ purpose: 'product', actions: { a: 'draft', b: risk } });
  store.scopes.set('orders', { read: () => ({ value: 1 }), apply, applyBatch: apply });
  const proposal = { id: 'batch', finding: 'Send revised dates', risk: 'draft' as const,
    changes: ['a', 'b'].map(id => ({ id, label: 'Order ' + id, target: 'orders/' + id, action: id,
      before: { value: 1 }, after: { value: 2 } })) };
  await store.propose(proposal);
  return { store, apply, proposal, records: Array.from(store.getSnapshot().changes.values()) };
}

it('omits unchecked rows and skips completed decisions', async () => {
  const { records, store } = await setup('reversible');
  expect(decisions(records.slice(0, 1), 'accept')).toEqual({ a: 'accept' });
  store.reject('a');
  expect(decisions(Array.from(store.getSnapshot().changes.values()), 'reject')).toEqual({ b: 'reject' });
});

it('keeps the riskiest rung for a subset, even with a lower declared risk', async () => {
  const { store, records, proposal, apply } = await setup('consequential');
  expect(store.requiresConfirmation(records[0]!.change.id)).toBe(true);
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  fireEvent.click(ui.getByRole('button', { name: 'Accept 2 changes' }));
  const dialog = await ui.findByRole('alertdialog');
  expect(dialog.textContent).toContain('Order a');
  expect(document.activeElement?.textContent).toContain('Cancel');
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(ui.getByRole('button', { name: 'Accept 2 changes' }));
  await waitFor(() => expect(apply).toHaveBeenCalledOnce());
});

it('hands an irreversible batch to the app without issuing a decision', async () => {
  const { store, proposal, records, apply } = await setup('irreversible');
  const onOpenAction = vi.fn();
  expect(store.canAccept(records[0]!.change.id)).not.toBe(true);
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} onOpenAction={onOpenAction} /></AgentProvider>);
  expect(ui.queryByRole('button', { name: /Accept/ })).toBeNull();
  fireEvent.click(ui.getByRole('button', { name: 'Open Order b' }));
  await waitFor(() => expect(onOpenAction).toHaveBeenCalledOnce());
  expect(await store.accept('a', { confirmed: true })).toBe(false);
  act(() => { store.resolve('b', 'done-by-person'); });
  expect(ui.getByText('Completed by you', { selector: '.able-AgentChangeList-state' })).toBeTruthy();
  expect(ui.queryByRole('button', { name: 'Undo' })).toBeNull();
  expect(apply).not.toHaveBeenCalled();
});

it('dispatches explicit rejections separately from the remaining selection', async () => {
  const { store, proposal } = await setup('reversible');
  const onDecide = vi.fn((map: Parameters<typeof store.decide>[0]) => { void store.decide(map); });
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} onDecide={onDecide} /></AgentProvider>);
  fireEvent.click(ui.getAllByRole('button', { name: 'Reject' })[0]!);
  expect(onDecide).toHaveBeenCalledWith({ a: 'reject' }, false);
  fireEvent.click(ui.getByRole('button', { name: 'Accept 1 change' }));
  expect(onDecide).toHaveBeenLastCalledWith({ b: 'accept' }, false);
  await waitFor(() => expect(store.getSnapshot().changes.get('b')?.status).toBe('applied'));
});

it('does not renew confirmation when the base value moves under an open dialog', async () => {
  const { store, proposal, apply } = await setup('consequential');
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  fireEvent.click(ui.getByRole('button', { name: 'Accept 2 changes' }));
  await ui.findByRole('alertdialog');
  store.scopes.get('orders')!.read = () => ({ value: 4 });
  act(() => store.refresh());
  const confirm = ui.getByRole('button', { name: 'Accept 2 changes' });
  expect(confirm.hasAttribute('disabled')).toBe(true);
  fireEvent.click(confirm);
  expect(apply).not.toHaveBeenCalled();
});

it('passes the suggestion to the host editor and displays the committed value', async () => {
  const { store, proposal } = await setup('reversible');
  const edit = vi.fn();
  store.scopes.get('orders')!.edit = edit;
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  fireEvent.click(ui.getAllByRole('button', { name: 'Edit' })[0]!);
  await waitFor(() => expect(edit).toHaveBeenCalledWith(proposal.changes[0]));
  await act(async () => { await store.accept('a', { edited: { value: 3 } }); });
  expect(ui.getByRole('row', { name: /Order a Was 1 Now 3/ })).toBeTruthy();
});

it('keeps a filtered target hidden until the person asks to reveal it', async () => {
  const { store, proposal } = await setup('reversible');
  const unhide = vi.fn();
  const node = document.createElement('button');
  document.body.append(node);
  store.registry.scopes.set('orders', { reveal: () => unhide.mock.calls.length ?
    { status: 'shown', node } : { status: 'hidden', reason: 'Hidden by Status', unhide } });
  try {
    const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
    fireEvent.click(ui.getAllByRole('button', { name: 'Show' })[0]!);
    expect(await ui.findByText('Hidden by Status')).toBeTruthy();
    expect(unhide).not.toHaveBeenCalled();
    fireEvent.click(ui.getByRole('button', { name: 'Show anyway' }));
    await waitFor(() => expect(document.activeElement).toBe(node));
  } finally {
    node.remove();
  }
});

it('preserves the old value and disables acceptance offline', async () => {
  const { store, proposal, apply } = await setup('reversible');
  store.setOffline(true);
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  const button = ui.getByRole('button', { name: 'Accept 2 changes' });
  expect(button.hasAttribute('disabled')).toBe(true);
  expect(ui.getByText('You’re offline.')).toBeTruthy();
  expect(apply).not.toHaveBeenCalled();
});

it('passes a successful confirmation to a custom decision handler', async () => {
  const { store, proposal } = await setup('consequential');
  store.options.actions = { a: 'draft', b: { risk: 'consequential', consequence: c => 'Send ' + c.label } };
  const onDecide = vi.fn();
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} onDecide={onDecide} /></AgentProvider>);
  expect(ui.getByText('Send Order b')).toBeTruthy();
  fireEvent.click(ui.getByRole('button', { name: 'Accept 2 changes' }));
  await ui.findByRole('alertdialog', { name: 'Send Order b' });
  expect(onDecide).not.toHaveBeenCalled();
  fireEvent.click(ui.getByRole('button', { name: 'Accept 2 changes' }));
  expect(onDecide).toHaveBeenCalledWith({ a: 'accept', b: 'accept' }, true);
});

it('confirms the final edited value before committing a consequential change', async () => {
  const { store, proposal, apply } = await setup('consequential');
  const ui = render(<AgentProvider store={store}>
    <ProposalCard proposal={proposal} onEdit={async () => ({ value: 42 })} />
  </AgentProvider>);
  fireEvent.click(ui.getAllByRole('button', { name: 'Edit' })[0]!);
  const dialog = await ui.findByRole('alertdialog');
  expect(dialog.textContent).toContain('42');
  expect(apply).not.toHaveBeenCalled();
  fireEvent.click(ui.getByRole('button', { name: 'Accept 1 change' }));
  await waitFor(() => expect(apply).toHaveBeenCalledWith(expect.objectContaining({ after: { value: 42 } })));
});

async function appliedBatch() {
  const { store, proposal } = await setup('consequential');
  store.options.actions = { a: 'draft', b: { risk: 'consequential', consequence: 'Notify the buyer' } };
  const undo = vi.fn(async () => {});
  const scope = store.scopes.get('orders')!;
  scope.undo = undo;
  await store.accept(['a', 'b'], { confirmed: true });
  scope.read = () => ({ value: 2 });
  scope.applyBatch = undo;
  return { store, proposal, undo };
}

it.each(['activity', 'card'])('confirms consequential batch undo from %s', async surface => {
  const { store, proposal, undo } = await appliedBatch();
  const ui = render(<AgentProvider store={store}>
    {surface === 'card' ? <ProposalCard proposal={proposal} /> : <AgentActivity />}
  </AgentProvider>);
  fireEvent.click(ui.getByRole('button', { name: /Undo all/ }));
  const dialog = await ui.findByRole('alertdialog', { name: 'Confirm undo' });
  expect(dialog.textContent).toContain('Notify the buyer');
  expect(document.activeElement?.textContent).toContain('Cancel');
  fireEvent.click(ui.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(ui.queryByRole('alertdialog')).toBeNull());
  expect(undo).not.toHaveBeenCalled();
  fireEvent.click(ui.getByRole('button', { name: /Undo all/ }));
  await ui.findByRole('alertdialog');
  fireEvent.click(ui.getByRole('button', { name: 'Undo all' }));
  await waitFor(() => expect(undo).toHaveBeenCalledWith(expect.arrayContaining(proposal.changes), 'undo'));
  expect(undo).toHaveBeenCalledOnce();
});

it('shows a changed policy in activity and prevents confirming a now refused undo', async () => {
  const { store, undo } = await appliedBatch();
  const ui = render(<AgentProvider store={store}><AgentActivity /></AgentProvider>);
  fireEvent.click(ui.getAllByRole('button', { name: 'Undo' })[0]!);
  await ui.findByRole('alertdialog');
  store.options.policy = { restrict: () => ({ reason: 'Order closed' }) };
  ui.rerender(<AgentProvider store={store}><AgentActivity /></AgentProvider>);
  const confirm = ui.getByRole('button', { name: 'Undo' });
  expect(confirm.hasAttribute('disabled')).toBe(true);
  fireEvent.click(confirm);
  expect(undo).not.toHaveBeenCalled();
  fireEvent.click(ui.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(ui.getAllByText('Order closed')).toHaveLength(2));
});

it('checks the current declaration again for an older suggestion', async () => {
  const { store, proposal, apply } = await setup('reversible');
  store.options.actions = { a: 'draft', b: { risk: 'consequential', consequence: 'Notify the buyer' } };
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  expect(ui.getByText('Notify the buyer')).toBeTruthy();
  fireEvent.click(ui.getByRole('button', { name: 'Accept 2 changes' }));
  await ui.findByRole('alertdialog', { name: 'Notify the buyer' });
  expect(apply).not.toHaveBeenCalled();
});

it('excludes a refused change from acceptance and keeps it rejectable', async () => {
  const { store, proposal } = await setup('reversible');
  store.options.policy = { restrict: c => c.id === 'a' ? { reason: 'Order closed' } : undefined };
  const onDecide = vi.fn();
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} onDecide={onDecide} /></AgentProvider>);
  expect(ui.getByText('Order closed', { selector: 'div' })).toBeTruthy();
  fireEvent.click(ui.getByRole('button', { name: 'Accept 1 change' }));
  expect(onDecide).toHaveBeenCalledWith({ b: 'accept' }, false);
  fireEvent.click(ui.getAllByRole('button', { name: 'Reject' })[0]!);
  expect(onDecide).toHaveBeenLastCalledWith({ a: 'reject' }, false);
});

it('offers individual acceptance and undo when the scope cannot commit a batch', async () => {
  const { store, proposal } = await setup('reversible');
  const values = new Map<string, AgentValue>(proposal.changes.map(c => [c.target, c.before]));
  store.scopes.set('orders', {
    read: target => values.get(target)!,
    apply: async change => { values.set(change.target, change.after); },
    undo: async change => { values.set(change.target, change.before); },
  });
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  const batch = ui.getByRole('button', { name: 'Accept 2 changes' });
  expect(batch.hasAttribute('disabled')).toBe(true);
  expect(ui.getByText(store.strings.atomic)).toBeTruthy();
  fireEvent.click(batch);
  expect(store.getSnapshot().changes.get('a')?.status).toBe('suggested');
  const accept = ui.getAllByRole('button', { name: 'Accept' });
  expect(accept).toHaveLength(2);
  fireEvent.click(accept[0]!);
  await waitFor(() => expect(store.getSnapshot().changes.get('a')?.status).toBe('applied'));
  expect(store.getSnapshot().changes.get('b')?.status).toBe('suggested');
  expect(ui.queryByText(store.strings.atomic)).toBeNull();
  fireEvent.click(ui.getByRole('button', { name: 'Accept 1 change' }));
  await waitFor(() => expect(store.getSnapshot().changes.get('b')?.status).toBe('applied'));
  for (const surface of [<ProposalCard proposal={proposal} />, <AgentActivity />]) {
    ui.rerender(<AgentProvider store={store}>{surface}</AgentProvider>);
    expect(ui.getByText(store.strings.atomic)).toBeTruthy();
    expect(ui.queryByRole('button', { name: /Undo all/ })).toBeNull();
    expect(ui.getAllByRole('button', { name: 'Undo' })).toHaveLength(2);
  }
  fireEvent.click(ui.getAllByRole('button', { name: 'Undo' })[0]!);
  await waitFor(() => expect(store.getSnapshot().changes.get('b')?.status).toBe('undone'));
  expect(store.getSnapshot().changes.get('a')?.status).toBe('applied');
});

it('rechecks the whole selection before confirming a batch', async () => {
  const { store, proposal, apply } = await setup('consequential');
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  fireEvent.click(ui.getByRole('button', { name: 'Accept 2 changes' }));
  await ui.findByRole('alertdialog');
  delete store.scopes.get('orders')!.applyBatch;
  ui.rerender(<AgentProvider store={store}><ProposalCard proposal={proposal} /></AgentProvider>);
  const button = ui.getByRole('button', { name: 'Accept 2 changes' });
  expect(ui.getByRole('alertdialog').textContent).toContain(store.strings.atomic);
  expect(button.hasAttribute('disabled')).toBe(true);
  fireEvent.click(button);
  expect(apply).not.toHaveBeenCalled();
});

it('explains supersession and excludes the replaced row from all decisions', async () => {
  const { store, proposal } = await setup('reversible');
  const onDecide = vi.fn();
  const ui = render(<AgentProvider store={store}><ProposalCard proposal={proposal} onDecide={onDecide} /></AgentProvider>);
  await act(async () => {
    await store.propose({ ...proposal, id: 'new', changes: [{ ...proposal.changes[0]!, id: 'replacement' }] });
  });
  expect(ui.getByText(store.strings.superseded, { selector: 'div' })).toBeTruthy();
  expect(ui.getAllByRole('button', { name: 'Reject' })).toHaveLength(1);
  fireEvent.click(ui.getByRole('button', { name: 'Accept 1 change' }));
  expect(onDecide).toHaveBeenCalledWith({ b: 'accept' }, false);
  fireEvent.click(ui.getByRole('button', { name: 'Reject all' }));
  expect(onDecide).toHaveBeenLastCalledWith({ b: 'reject' }, false);
});
