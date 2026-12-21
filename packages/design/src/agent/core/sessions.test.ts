import { expect, it, vi } from 'vitest';
import { createAgentStore } from './store';
import type { AgentTool } from './types';

const caller = { name: 'Desktop', via: 'mcp' } as const;
const target = 'orders/1';
const request = { tool: 'move', caller: caller.name };
function setup(overrides: Partial<AgentTool> = {}) {
  let value = 1;
  const run = vi.fn(overrides.run ?? (async () => ++value));
  const store = createAgentStore({ purpose: 'product', policy: { auto: { scopes: ['orders'] } }, tools: [{
    name: 'move', title: 'Move', description: 'Move order', effect: 'write', risk: 'reversible',
    input: { type: 'number' },
    preview: () => [{ id: target, target, label: 'Order', before: { value }, after: { value: value + 1 } }],
    undo: async () => { value--; }, ...overrides, run,
  }] });
  store.registry.scopes.set('orders', { read: () => ({ value }) });
  store.setMode('auto');
  const session = store.openSession({ caller });
  const latest = () => store.getSnapshot().calls.at(-1)!;
  const wait = () => vi.waitFor(() => expect(latest().status).toBe('awaiting'), { interval: 1 });
  return { store, session, run, latest, wait };
}

it('binds grants to the connection, even with duplicate display names, and retains Undo after disconnect', async () => {
  const { store, session, run, latest, wait } = setup();
  expect(session.mode).toBe('assist');
  const a = session.call('move', 1);
  await wait();
  expect(session.status).toBe('waiting');
  const first = latest();
  expect(first.caller).toEqual(caller);
  expect(store.target(target)?.call?.sessionId).toBe(session.id);
  expect(store.getSnapshot().messages.at(-1)?.sessionId).toBe(session.id);
  expect(store.grant({ ...request, duration: 'always' })).toBeUndefined();
  expect(await store.approve(first.id, { grant: request })).toBe(true);
  expect(await a).toBe(2);
  expect(await session.call('move', 2)).toBe(3);
  const applied = latest();
  expect(applied.decidedBy).toBe('grant');
  const other = store.openSession({ caller });
  const b = other.call('move', 3);
  await wait();
  store.newConversation();
  expect(latest().status).toBe('awaiting');
  expect(store.getSnapshot().grants).toHaveLength(1);
  store.deny(latest().id, 'Keep it here');
  await expect(b).rejects.toThrow('Keep it here');
  expect(run).toHaveBeenCalledTimes(2);
  session.close();
  expect(store.getSnapshot().grants).toEqual([]);
  expect(store.getSnapshot().sessions.map(s => s.id)).toEqual(['assistant', other.id]);
  expect(store.target(target)).toBeUndefined();
  expect(await store.undo(applied.id)).toBe(true);
  await expect(session.call('move', 3)).rejects.toThrow('disconnected');
});

it('withdraws pending work and prevents a late decision after close', async () => {
  const { store, session, wait, latest, run } = setup();
  const result = session.call('move', 1);
  await wait();
  store.closeSession(session.id);
  await expect(result).rejects.toThrow('disconnected');
  expect(latest().status).toBe('denied');
  expect(await store.approve(latest().id)).toBe(false);
  expect(run).not.toHaveBeenCalled();
  expect(store.target(target)).toBeUndefined();
});
it('expires only the request whose caller stopped waiting, independently of the local conversation', async () => {
  const { store, session, latest, wait } = setup();
  const controller = new AbortController();
  const first = session.call('ask_user', { kind: 'text', question: 'Where?', target }, { signal: controller.signal });
  await wait();
  const id = latest().id;
  const second = session.call('ask_user', { kind: 'text', question: 'When?' });
  await wait();
  store.stop();
  await store.send('New conversation');
  expect(store.call(id)?.status).toBe('awaiting');
  controller.abort();
  await expect(first).rejects.toThrow('Desktop stopped waiting');
  expect(store.call(id)?.status).toBe('expired');
  expect(store.target(target)).toBeUndefined();
  expect(store.answer(latest().id, 'Tomorrow')).toBe(true);
  expect(await second).toBe('Tomorrow');
  expect(session.status).toBe('idle');
});
it('holds requests while paused and refuses invalid or offline requests', async () => {
  const { store, session, run, latest } = setup({ risk: 'draft' });
  store.pauseSession(session.id);
  const result = session.call('move', 1);
  await Promise.resolve();
  expect(session.status).toBe('paused');
  expect(run).not.toHaveBeenCalled();
  store.resumeSession(session.id);
  expect(await result).toBe(2);
  await expect(session.call('move', {})).rejects.toThrow(store.strings.invalid);
  expect(latest().status).toBe('denied');
  store.setOffline(true);
  await expect(session.call('move', 1)).rejects.toThrow(store.strings.offline);
  expect(run).toHaveBeenCalledOnce();
});
it('settles even if the caller withdraws during an asynchronous dry run', async () => {
  let release!: () => void;
  const preview = vi.fn(() => new Promise<[]>(resolve => { release = () => resolve([]); }));
  const { session, latest, run } = setup({ risk: 'draft', preview });
  const controller = new AbortController();
  const result = session.call('move', 1, { signal: controller.signal });
  await vi.waitFor(() => expect(preview).toHaveBeenCalledOnce());
  controller.abort();
  await expect(result).rejects.toThrow('stopped waiting');
  release();
  await Promise.resolve();
  expect(latest().status).toBe('expired');
  expect(run).not.toHaveBeenCalled();
});
it('cancels a running read without interrupting the local assistant', async () => {
  const { session, run, latest } = setup({ risk: 'view', effect: 'read', run: () => new Promise(() => {}) });
  const result = session.call('move', 1);
  await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
  session.close();
  await expect(result).rejects.toThrow('disconnected');
  expect(run.mock.calls[0]![1].signal.aborted).toBe(true);
  expect(latest().status).toBe('denied');
});

it('warns in development when external Auto is configured and stays in Assist', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const store = createAgentStore({ purpose: 'product', policy: { external: { maxMode: 'auto' } } });
    expect(store.openSession({ caller }).mode).toBe('assist');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('capped at Assist'));
  } finally { warn.mockRestore(); }
});

it.each(['close', 'expiry'] as const)('resolves an operator hand-off even after external %s', async action => {
  const { session, store, latest, run } = setup({ risk: 'physical', check: () => undefined, handoff: vi.fn() });
  store.configure({ ...store.options, purpose: 'machine' });
  const signal = new AbortController();
  const result = session.call('move', 2, { signal: signal.signal });
  await vi.waitFor(() => expect(latest().status).toBe('handoff'));
  expect(store.handoff(latest().id)).toBe(true);
  if (action === 'close') session.close();
  else signal.abort();
  expect(latest().inReview).toBe(true);
  expect(store.completeHandoff(latest().id, 'done')).toBe(true);
  expect(await result).toBe('done');
  expect(run).not.toHaveBeenCalled();
});

it('never restores or persists a connection or conversation grant across reloads', async () => {
  const { store, session } = setup();
  const onGrantsChange = vi.fn();
  store.configure({ ...store.options, onGrantsChange });
  const saved = store.grant({ tool: 'move', duration: 'always' })!;
  store.grant({ ...request, sessionId: session.id });
  store.grant({ tool: 'move', scope: 'orders' });
  for (const [grants] of onGrantsChange.mock.calls) expect(grants).toEqual([saved]);
  const restored = createAgentStore({ ...store.options, grants: store.getSnapshot().grants });
  restored.registry.scopes.set('orders', { read: () => ({ value: 1 }) });
  const next = restored.openSession({ caller });
  expect(next.id).not.toBe(session.id);
  expect(restored.getSnapshot().grants).toEqual([saved]);
  const result = next.call('move', 1);
  await vi.waitFor(() => expect(next.status).toBe('waiting'));
  restored.deny(restored.getSnapshot().calls[0]!.id);
  await expect(result).rejects.toThrow(restored.strings.denied);
});

it('defaults to no unattended work and permits only explicitly enabled reads without a decision', async () => {
  const { store, run } = setup();
  const find = vi.fn(async () => 3);
  store.configure({ ...store.options, tools: [...store.getTools(), { name: 'find', description: 'Find', title: 'Find',
    effect: 'read', risk: 'view', input: {}, run: find }] });
  const session = store.openSession({ caller, unattended: true });
  await expect(session.call('find', {})).rejects.toThrow(store.sessionStrings.unattended);
  store.configure({ ...store.options, policy: { external: { unattended: 'read' } } });
  expect(await session.call('find', {})).toBe(3);
  await expect(session.call('move', 1)).rejects.toThrow(store.sessionStrings.unattended);
  await expect(session.call('ask_user', { kind: 'text', question: 'When?' })).rejects.toThrow(store.sessionStrings.unattended);
  store.configure({ ...store.options, policy: { external: { unattended: 'read' }, restrict: () => 'ask' } });
  await expect(session.call('find', {})).rejects.toThrow(store.sessionStrings.unattended);
  expect(find).toHaveBeenCalledOnce();
  expect(run).not.toHaveBeenCalled();
});
it('blocks retries after an external failure has reached the caller', async () => {
  const { session, store, run, latest } = setup({ risk: 'draft', run: async () => { throw Error('Unavailable'); } });
  await expect(session.call('move', 2)).rejects.toThrow('Unavailable');
  expect(store.canApprove(latest().id)).not.toBe(true);
  expect(await store.approve(latest().id)).toBe(false);
  expect(run).toHaveBeenCalledOnce();
});

it('refuses a consequential read before preview or execution in an unattended session', async () => {
  const preview = vi.fn(() => []);
  const { store, run } = setup({ effect: 'read', risk: 'consequential', preview });
  store.configure({ ...store.options, policy: { external: { unattended: 'read' } } });
  const unattended = store.openSession({ caller, unattended: true });
  await expect(unattended.call('move', 1)).rejects.toThrow(store.sessionStrings.unattended);
  expect(preview).not.toHaveBeenCalled();
  expect(run).not.toHaveBeenCalled();
});
