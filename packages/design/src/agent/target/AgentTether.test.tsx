// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { enMessages } from '../../react/messages/catalogue';
import { AgentProvider } from '../core/AgentProvider';
import { createScriptedAgent } from '../core/script';
import { createAgentStore } from '../core/store';
import type { AgentCallRecord } from '../core/types';
import { AgentTether } from './AgentTether';
import { targetDescription } from './description';

afterEach(cleanup);

it('formats evidence numbers and offscreen counts in the reader’s locale', () => {
  const strings = enMessages.agentTarget;
  const evidence = targetDescription({ state: 'evidence', number: 1234 }, 'Postcode', false, 'Assistant', 'de-DE', strings);
  expect(evidence.summary).toContain('1.234');
  expect(strings.offscreen(1, 'above', 'en-GB')).toBe('1 item to review above');
  expect(strings.offscreen(1234, 'below', 'en-GB')).toBe('1,234 items to review below');
  expect(strings.shortcut('.', false)).toBe('Press Control+period to review.');
  expect(strings.shortcut('.', true)).toBe('Press ⌘ period to review.');
  expect(strings.shortcut('K', false)).toBe('Press Control+K to review.');
});

const remote: AgentCallRecord = {
  id: 'rates', sessionId: 's', turnId: 't', tool: 'rates', executes: 'remote', input: {},
  source: { kind: 'mcp', server: 'Carrier rates' }, status: 'awaiting', risk: 'reversible',
  changes: [], startedAt: 0,
};

function tether(call: AgentCallRecord) {
  const describe = vi.fn(() => 'Local rates');
  const view = render(<AgentProvider tools={[{
    name: 'rates', title: 'Rates', description: 'Local rates', input: {},
    effect: 'write', risk: 'reversible', describe,
  }]}>
    <AgentTether record={{ call, state: call.status === 'done' ? 'evidence' : 'proposed' }} close={() => {}} />
  </AgentProvider>);
  expect(describe).not.toHaveBeenCalled();
  expect(view.getByText('Carrier rates')).toBeTruthy();
  return view;
}

it.each([undefined, 'done-elsewhere'] as const)('has no action on a remote mark with hold %s', hold => {
  const view = tether({ ...remote, hold });
  expect(view.getByText('Done elsewhere')).toBeTruthy();
  expect(view.queryByRole('button')).toBeNull();
});

it('shows a decision for a held call', () => {
  const view = tether({ ...remote, hold: 'held' });
  const approve = view.getByRole('button', { name: 'Approve' });
  expect(approve.dataset.variant).toBe('solid');
  expect(approve.dataset.tone).toBe('accent');
  expect(view.getByRole('button', { name: 'Skip' })).toBeTruthy();
});

it('keeps a completed held call visible without offering undo', () => {
  const view = tether({ ...remote, hold: 'held', confirmed: true, status: 'done' });
  expect(view.getByText('Done elsewhere')).toBeTruthy();
  expect(view.queryByRole('button')).toBeNull();
});

function dialogEnvironment() {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  globalThis.CSS ??= { escape: (value: string) => value } as typeof CSS;
}

it.each(['reversible', 'consequential'] as const)('applies an adjusted %s option and shows the child write', async risk => {
  dialogEnvironment();
  const target = 'order/quantity';
  const adapter = createScriptedAgent([
    { type: 'call.start', id: 'options', tool: 'present_options', executes: 'app' },
    { type: 'call.ready', id: 'options', input: { title: 'Shipment', recommended: 'rail', options: [
      { id: 'rail', label: 'Rail', calls: [{ tool: 'book', input: 2 }] },
      { id: 'sea', label: 'Sea', calls: [{ tool: 'book', input: 3 }] },
    ] } },
    { type: 'turn.end', reason: 'tool_use' },
  ]);
  let quantity = 1;
  const store = createAgentStore({ purpose: 'product', adapter, tools: [{
    name: 'book', title: 'Book', description: 'Reserve containers', effect: 'write', risk,
    input: { type: 'number' }, preview: input => [
      { id: 'quantity', target, label: 'Quantity', before: { value: quantity }, after: { value: Number(input) } },
    ],
    run: async (_, { changes }) => { for (const c of changes) quantity = Number(c.after.value); },
    undo: async (_, { changes }) => { for (const c of changes) quantity = Number(c.before.value); },
  }] });
  store.registry.scopes.set('order', { read: () => ({ value: quantity }) });
  const task = store.send('Compare routes');
  await vi.waitFor(() => expect(store.getSnapshot().status).toBe('waiting'));
  expect(await store.previewOption('options', 'rail', 4)).toBe(true);
  expect(quantity).toBe(1);
  const close = vi.fn();
  const commit = vi.spyOn(store, 'applyOption');
  const preflight = vi.spyOn(store, 'canApplyOption');
  const preview = render(<AgentProvider store={store}>
    <AgentTether record={store.target(target)!} close={close} />
  </AgentProvider>);
  const apply = preview.getByRole('button', { name: 'Apply' }) as HTMLButtonElement;
  expect(apply.disabled).toBe(false);
  if (risk === 'consequential') {
    expect(preview.getByText(store.strings.consequential)).toBeTruthy();
    fireEvent.click(apply);
    await preview.findByRole('alertdialog');
    expect(commit).not.toHaveBeenCalled();
    expect(preflight).not.toHaveBeenCalledWith('options', 'rail', { confirmed: true });
    expect(quantity).toBe(1);
  }
  await act(async () => {
    fireEvent.click(risk === 'consequential'
      ? within(preview.getByRole('alertdialog')).getByRole('button', { name: 'Apply' }) : apply);
    await task;
  });
  expect(preflight).toHaveBeenCalledWith('options', 'rail', { confirmed: risk === 'consequential' });
  expect(commit).toHaveBeenCalledExactlyOnceWith('options', 'rail', undefined, { confirmed: risk === 'consequential' });
  expect(close).toHaveBeenCalledWith(true);
  preview.unmount();
  const mark = store.target(target)!;
  expect(mark.call?.parentId).toBe('options');
  const view = render(<AgentProvider store={store}><AgentTether record={mark} close={() => {}} /></AgentProvider>);
  expect(view.getByText('Shipment · Rail')).toBeTruthy();
  expect(view.getByText('4', { selector: 'ins' })).toBeTruthy();
  expect(view.getByRole('button', { name: 'Undo' })).toBeTruthy();
});

it('asks before confirming a backend hold with undeclared risk', async () => {
  const onConfirm = vi.fn();
  dialogEnvironment();
  const store = createAgentStore({ purpose: 'product', adapter: createScriptedAgent([
    { type: 'call.start', id: 'ship', tool: 'dispatch', executes: 'remote', hold: 'held', source: { kind: 'backend', name: 'Dispatch' } },
    { type: 'call.ready', id: 'ship', input: {} },
    { type: 'turn.end', reason: 'tool_use' },
    { type: 'call.result', id: 'ship', output: 'Dispatched' },
  ], { onConfirm }) });
  const task = store.send('Dispatch shipment');
  await vi.waitFor(() => expect(store.canApprove('ship')).toBe(true));
  const view = render(<AgentProvider store={store}>
    <AgentTether record={{ state: 'proposed', call: store.call('ship') }} close={() => {}} />
  </AgentProvider>);
  fireEvent.click(view.getByRole('button', { name: 'Approve' }));
  const dialog = await view.findByRole('alertdialog', { name: 'Approve · Dispatch' });
  expect(onConfirm).not.toHaveBeenCalled();
  await act(async () => {
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await task;
  });
  expect(onConfirm).toHaveBeenCalledExactlyOnceWith('ship', 'allow', undefined);
});

it('displays preflight and commit refusals for an option without dismissing the tether', async () => {
  const store = createAgentStore({ purpose: 'product' });
  const change = { id: 'route', target: 'order/route', label: 'Route', before: { value: 'Rail' }, after: { value: 'Sea' } };
  const call: AgentCallRecord = {
    ...remote, sessionId: store.getSnapshot().session.id, executes: 'app', source: { kind: 'app' },
    tool: 'present_options', input: { title: 'Route', options: [{ id: 'sea', label: 'Sea', calls: [{ tool: 'ship', input: {} }] }] },
    changes: [change], options: [{ id: 'sea', changes: [change] }], optionId: 'sea',
  };
  vi.spyOn(store, 'call').mockReturnValue(call);
  const approval = vi.spyOn(store, 'canApprove');
  const check = vi.spyOn(store, 'canApplyOption').mockReturnValue('Dispatch has closed.');
  const apply = vi.spyOn(store, 'applyOption').mockResolvedValue(false);
  const close = vi.fn();
  const tether = () => <AgentProvider store={store} tools={[{
    name: 'ship', title: 'Ship', description: 'Reserve sailing', effect: 'write', risk: 'reversible', input: {},
  }]}>
    <AgentTether record={{ call, state: 'preview', change }} close={close} />
  </AgentProvider>;
  const view = render(tether());
  view.rerender(tether());
  const button = view.getByRole('button', { name: 'Apply' }) as HTMLButtonElement;
  expect(button.disabled).toBe(true);
  expect(view.getByText('Dispatch has closed.')).toBeTruthy();
  expect(check).toHaveBeenCalledWith(call.id, 'sea', { confirmed: false });
  for (const refusal of [store.strings.editing, store.strings.unavailable]) {
    check.mockReturnValue(refusal);
    view.rerender(tether());
    expect(button.disabled).toBe(true);
    expect(view.getByText(refusal)).toBeTruthy();
  }
  check.mockReturnValue(true);
  view.rerender(tether());
  await act(async () => { fireEvent.click(button); });
  expect(apply).toHaveBeenCalledOnce();
  expect(view.getByRole('alert').textContent).toBe(store.strings.refused);
  check.mockReturnValue('Booking deadline passed.');
  view.rerender(tether());
  expect(view.getByRole('alert').textContent).toBe('Booking deadline passed.');
  expect(button.disabled).toBe(true);
  expect(close).not.toHaveBeenCalled();
  expect(approval).not.toHaveBeenCalled();
});
