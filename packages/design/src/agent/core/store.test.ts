// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { createAgentStore } from './store';
import { createScriptedAgent, createScriptedSession, type AgentTimeline } from './script';
import type { AgentChange, AgentEvent, AgentOptions, AgentTool, AgentValue } from './types';

const start = (id: string, tool = 'move'): AgentEvent => ({ type: 'call.start', id, tool, executes: 'app' });
const ready = (id: string, input: unknown = { id }): AgentEvent => ({ type: 'call.ready', id, input });
const end = { type: 'turn.end', reason: 'tool_use' } as const;
const group = (...ids: string[]) => [...ids.flatMap(id => [start(id), ready(id)]), end];
const before = { value: 12 };
const after = { value: 14 };
const change = (id: string): AgentChange => ({ id, target: 'orders/' + id, label: 'Promised', before, after });
function setup(script: AgentTimeline = group('a'), patch: Partial<AgentTool> = {}, options: Partial<AgentOptions> = {}) {
  const values = new Map<string, AgentValue>();
  const read = (id: string) => values.get(id) ?? before;
  const tool: AgentTool<{ id: string }> = {
    name: 'move', title: 'Move', description: 'Move the promised date', effect: 'write', risk: 'reversible',
    input: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    targets: ({ id }) => id ? ['orders/' + id] : [],
    preview: ({ id }) => [change(id)],
    run: async ({ id }) => { values.set('orders/' + id, after); return id; },
    undo: async ({ id }) => { values.set('orders/' + id, before); },
  };
  const run = vi.fn(patch.run ?? tool.run!);
  const undo = vi.fn(tool.undo!);
  const onRespond = vi.fn(), onConfirm = vi.fn();
  const adapter = createScriptedAgent(script, { onRespond, onConfirm });
  const store = createAgentStore({ adapter, purpose: 'product', tools: [{ ...tool, undo, ...patch, run }],
    now: adapter.now, policy: { auto: { scopes: ['orders'] } }, ...options });
  store.registry.scopes.set('orders', { read });
  const wait = (status = 'waiting') => vi.waitFor(() => expect(store.getSnapshot().status).toBe(status), { interval: 1 });
  return { store, adapter, run, undo, onRespond, onConfirm, values, wait };
}
describe('turn boundaries', () => {
  it('keeps partial input paint-only, then returns all results in order including edited input and denials', async () => {
    const { store, run, adapter, onRespond, wait } = setup([
      start('a'), { type: 'call.input', id: 'a', fragment: '{"id":"a",' }, { wait: 100 },
      ready('a'), start('b'), ready('b'), start('c'), ready('c'), end, { type: 'text', delta: 'Done.' },
    ]);
    const task = store.send('Move orders');
    await vi.waitFor(() => expect(store.target('orders/a')?.state).toBe('looking'));
    expect(await store.approve('a')).toBe(false);
    expect(run).not.toHaveBeenCalled();
    adapter.advance(100);
    await wait();
    expect(store.target('orders/a')?.state).toBe('proposed');
    expect(await store.approve('a', { input: { id: 'other' } })).toBe(true);
    store.skip('b');
    store.restore('b');
    store.deny('b', 'Keep mine');
    expect(onRespond).not.toHaveBeenCalled();
    await store.approve('c');
    await task;
    expect(onRespond).toHaveBeenCalledExactlyOnceWith([
      expect.objectContaining({ id: 'a', input: { id: 'other' }, output: 'other' }),
      expect.objectContaining({ id: 'b', error: 'Keep mine', denial: 'Keep mine' }),
      expect.objectContaining({ id: 'c', output: 'c' }),
    ]);
    expect(store.getSnapshot().messages.at(-1)?.text).toBe('Done.');
    expect(store.getSnapshot().retained.get('orders')).toEqual(['other', 'c']);
    expect(await store.undo(['a', 'c'])).toBe(true);
    expect(store.target('orders/c')).toBeUndefined();
  });
  it.each(['cut_off', 'declined', 'failed', 'complete'] as const)('runs no calls at %s', async reason => {
    const { store, run } = setup([start('a'), ready('a'), start('b'), { type: 'turn.end', reason }], { risk: 'draft' });
    await store.send('Move orders');
    expect(run).not.toHaveBeenCalled();
    expect(store.getSnapshot().calls.map(c => c.status)).toEqual(['cancelled', 'cancelled']);
    expect(await store.approve('a')).toBe(false);
  });
  it('rejects unknown, invalid and truncated calls with an error per call', async () => {
    const { store, onRespond, run } = setup([start('a', 'constructor'), ready('a'), start('b'), ready('b', {}),
      start('c'), { type: 'call.input', id: 'c', fragment: '{"id":"c"}' }, end]);
    await store.send('Move orders');
    expect(onRespond.mock.calls[0]![0]).toEqual(['a', 'b', 'c'].map(id => expect.objectContaining({ id, error: expect.any(String) })));
    expect(run).not.toHaveBeenCalled();
  });
  it('resumes the same turn, including a call spanning the pause', async () => {
    const { store, run } = setup([start('a'), { type: 'turn.end', reason: 'paused' }, ready('a'), end], { risk: 'draft' });
    await store.send('Move orders');
    expect(run).toHaveBeenCalledOnce();
  });
  it('never approves or undoes an after-the-fact remote result', async () => {
    const { store, run } = setup([{ type: 'call.start', id: 'r', executes: 'remote', tool: 'rates',
      source: { kind: 'mcp', server: 'Sailings' } }, { type: 'call.result', id: 'r', output: 42 }]);
    await store.send('Rates');
    expect(store.call('r')).toMatchObject({ status: 'done', output: 42 });
    expect(store.canApprove('r')).not.toBe(true);
    expect(store.canUndo('r')).not.toBe(true);
    expect(run).not.toHaveBeenCalled();
  });
  it('confirms a held remote call then accepts its remote result', async () => {
    const { store, wait, onConfirm, run } = setup([{ ...start('a'), executes: 'remote' } as AgentEvent, ready('a'),
      { type: 'call.decision', id: 'a', decision: 'ask' }, end, { type: 'call.result', id: 'a', output: 5 }]);
    const task = store.send('Go');
    await wait();
    expect(store.call('a')?.risk).toBe('irreversible');
    expect(store.requiresConfirmation('a')).toBe(true);
    expect(await store.approve('a')).toBe(false);
    expect(onConfirm).not.toHaveBeenCalled();
    expect(await store.approve('a', { confirmed: true })).toBe(true);
    await task;
    expect(onConfirm).toHaveBeenCalledWith('a', 'allow', undefined);
    expect(store.call('a')).toMatchObject({ status: 'done', output: 5 });
    expect(run).not.toHaveBeenCalled();
  });
  it('uses the stricter backend, mode or policy decision', async () => {
    const { store, wait, run } = setup([start('a'), ready('a'), { type: 'call.decision', id: 'a', decision: 'ask' },
      start('b'), ready('b'), { type: 'call.decision', id: 'b', decision: 'deny', reason: 'No access' },
      start('c'), ready('c'), { type: 'call.decision', id: 'c', decision: 'allow' }, end], { risk: 'draft' },
      { policy: { restrict: c => c.id === 'c' ? 'ask' : undefined } });
    const task = store.send('Go');
    await wait();
    expect(store.getSnapshot().calls.map(c => c.status)).toEqual(['awaiting', 'denied', 'awaiting']);
    expect(await store.approve('b')).toBe(false);
    store.deny(['a', 'c']);
    await task;
    expect(run).not.toHaveBeenCalled();
  });
});

describe('commit checks', () => {
  it('holds a claimed draft, catches a second change and withdraws undo after a later edit', async () => {
    const { store, run, values, undo, wait } = setup(undefined, { risk: 'draft' });
    const release = store.claim('orders/a');
    const task = store.send('Move');
    await wait();
    expect(await store.approve('a')).toBe(false);
    expect(run).not.toHaveBeenCalled();
    release();
    values.set('orders/a', { value: 13 });
    expect(await store.approve('a')).toBe(false);
    expect(store.call('a')?.status).toBe('conflict');
    values.set('orders/a', { value: 15 });
    expect(await store.approve('a', { useSuggestion: true })).toBe(false);
    expect(await store.approve('a', { useSuggestion: true })).toBe(true);
    await task;
    expect(store.call('a')?.changes[0]?.before.value).toBe(15);
    values.set('orders/a', { value: 16 });
    expect(await store.undo('a')).toBe(false);
    expect(undo).not.toHaveBeenCalled();
    expect(store.target('orders/a')).toBeUndefined();
  });
  it('requires confirmation in both directions for consequential tools even with backend allow', async () => {
    const { store, wait } = setup([start('a'), ready('a'), { type: 'call.decision', id: 'a', decision: 'allow' }, end],
      { risk: 'consequential', consequence: () => 'Sends an email.' });
    const task = store.send('Go');
    await wait();
    expect(store.consequence('a')).toBe('Sends an email.');
    expect(await store.approve('a')).toBe(false);
    await store.approve('a', { confirmed: true });
    await task;
    expect(await store.undo('a')).toBe(false);
    expect(await store.undo('a', { confirmed: true })).toBe(true);
  });
  it('requires review for irreversible app calls and keeps the hand-off even with confirmation', async () => {
    const { store, wait, run } = setup(undefined, { risk: 'irreversible', handoff: vi.fn() });
    const task = store.send('Publish');
    await wait();
    expect(store.requiresConfirmation('a')).toBe(true);
    expect(await store.approve('a')).toBe(false);
    expect(await store.approve('a', { confirmed: true })).toBe(false);
    expect(store.call('a')?.status).toBe('handoff');
    store.dismiss('a');
    await task;
    expect(run).not.toHaveBeenCalled();
  });
  it('rechecks a hand-off and never dispatches a physical tool', async () => {
    let issue: string | undefined;
    const handoff = vi.fn();
    const { store, wait, run } = setup(undefined, { risk: 'physical', handoff, check: () => issue }, { purpose: 'machine' });
    const task = store.send('Go');
    await wait();
    expect(store.call('a')?.status).toBe('handoff');
    expect(await store.approve('a', { confirmed: true })).toBe(false);
    expect(store.completeHandoff('a', 'done')).toBe(false);
    issue = 'Manual mode';
    store.refresh();
    expect(store.call('a')).toMatchObject({ status: 'handoff', error: issue });
    expect(store.handoff('a')).toBe(false);
    expect(handoff).not.toHaveBeenCalled();
    issue = undefined;
    store.refresh();
    expect(store.handoff('a')).toBe(true);
    issue = 'Manual mode';
    store.refresh();
    expect(store.call('a')).toMatchObject({ status: 'handoff', inReview: true, error: issue });
    expect(store.completeHandoff('a', { outOfDate: issue })).toBe(true);
    await task;
    expect(store.call('a')?.outOfDate).toBe(issue);
    expect(store.completeHandoff('a', 'done')).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });
  it('preserves a paused group, revokes mid-run and expires conversation grants', async () => {
    const { store, run, wait } = setup(group('a', 'b'));
    const grant = store.grant({ tool: 'move' })!;
    store.subscribe(() => { if (store.call('a')?.status === 'running') store.revoke(grant.id); });
    const task = store.send('Go');
    await wait();
    expect(run).toHaveBeenCalledOnce();
    expect(store.call('b')?.status).toBe('awaiting');
    store.deny('b');
    await task;
    store.grant({ tool: 'move' });
    store.newConversation();
    expect(store.getSnapshot().grants).toHaveLength(0);
  });
  it('persists only opted-in always grants', () => {
    const onGrantsChange = vi.fn();
    const { store } = setup(undefined, {}, { onGrantsChange });
    const grant = store.grant({ tool: 'move', duration: 'always' });
    store.newConversation();
    expect(store.getSnapshot().grants).toEqual([grant]);
    expect(onGrantsChange).toHaveBeenCalledWith([grant]);
  });
  it('continues Auto after conflict and pauses before exceeding the cap', async () => {
    const { store, run, values, wait } = setup(group('a', 'b', 'c'), {}, { policy: { auto: { scopes: ['orders'], maxCalls: 1 } } });
    values.set('orders/a', { value: 15 });
    store.setMode('auto');
    const task = store.send('Go');
    await wait('paused');
    expect(store.call('a')?.status).toBe('conflict');
    expect(run).toHaveBeenCalledOnce();
    store.resume();
    await task;
    expect(run).toHaveBeenCalledTimes(2);
  });
  it('stops before the next call but never aborts a write in flight', async () => {
    let release!: () => void;
    const { store, run } = setup(group('a', 'b'), { run: async (_, { signal }) => {
      await new Promise<void>(resolve => { release = resolve; });
      expect(signal.aborted).toBe(false);
    } });
    store.setMode('auto');
    const task = store.send('Go');
    await vi.waitFor(() => expect(release).toBeDefined());
    store.stop();
    release();
    await task;
    expect(run).toHaveBeenCalledOnce();
    expect(store.getSnapshot().calls.map(c => c.status)).toEqual(['done', 'cancelled']);
    expect(store.getSnapshot().status).toBe('stopped');
  });
});

describe('built-ins and interruptions', () => {
  it('shows Ask writes as previews and waits for an explicit Apply', async () => {
    const { store, run, onRespond } = setup();
    store.setMode('ask');
    await store.send('Try this');
    expect(store.target('orders/a')?.state).toBe('preview');
    expect(onRespond.mock.calls[0]![0][0].output).toBe(store.strings.previewed);
    expect(run).not.toHaveBeenCalled();
    expect(await store.approve('a')).toBe(true);
    expect(run).toHaveBeenCalledOnce();
  });
  it.each([true, false])('compares alternatives without writing until Apply (%s)', async apply => {
    const input = { title: 'Compare', recommended: 'fast', options: [
      { id: 'fast', label: 'Fast', calls: [{ tool: 'move', input: { id: 'a' } }] },
      { id: 'cheap', label: 'Cheap', calls: [{ tool: 'move', input: { id: 'b' } }] },
    ] };
    const { store, run, wait } = setup([start('p', 'present_options'), ready('p', input), end]);
    store.setMode('ask');
    const task = store.send('Compare');
    await wait();
    expect(store.target('orders/a')?.state).toBe('preview');
    store.selectOption('p');
    expect(store.target('orders/a')).toBeUndefined();
    store.selectOption('p', 'cheap');
    expect(store.target('orders/b')?.state).toBe('preview');
    expect(run).not.toHaveBeenCalled();
    if (apply) expect(await store.applyOption('p', 'cheap')).toBe(true);
    else store.dismiss('p');
    await task;
    expect(run).toHaveBeenCalledTimes(+apply);
  });
  it('returns a composer answer and points to evidence', async () => {
    const { store, onRespond, wait } = setup([start('s', 'show_target'), ready('s', { target: 'orders/a' }),
      start('q', 'ask_user'), ready('q', { kind: 'text', question: 'Where?', target: 'orders/b' }), end]);
    const task = store.send('Go');
    await wait();
    expect(store.target('orders/a')?.state).toBe('evidence');
    expect(store.target('orders/b')?.state).toBe('question');
    await store.send('Bristol');
    await task;
    expect(onRespond.mock.calls[0]![0][1].output).toBe('Bristol');
    expect(store.target('orders/b')).toBeUndefined();
  });
  it('keeps waiting calls offline, allows denial, and queues or cancels messages', async () => {
    const { store, wait, onRespond } = setup();
    const task = store.send('Go');
    await wait();
    store.setOffline(true);
    expect(store.canApprove('a')).toBe(store.strings.offline);
    store.deny('a', 'Changed plans');
    await store.send('Later');
    store.cancel(store.getSnapshot().messages.at(-1)!.id);
    expect(onRespond).not.toHaveBeenCalled();
    store.setOffline(false);
    await task;
    expect(onRespond.mock.calls[0]![0][0].denial).toBe('Changed plans');
  });
  it('cancels an uncooperative stream, keeping text and dropping marks', async () => {
    const { store, adapter } = setup();
    adapter.send = async function* () {
      yield { type: 'text', delta: 'One' };
      yield start('a');
      await new Promise(() => {});
    };
    const task = store.send('Go');
    await vi.waitFor(() => expect(store.call('a')).toBeDefined());
    store.stop();
    await task;
    expect(store.getSnapshot().messages.some(m => m.text === 'One')).toBe(true);
    expect(store.call('a')?.status).toBe('cancelled');
  });
  it('advances an external script against the session call contract', async () => {
    const script = createScriptedSession([{ wait: 40 }, { tool: 'find', input: 4 }]);
    const call = vi.fn(async () => 3);
    const result = script.play({ call });
    expect(call).not.toHaveBeenCalled();
    script.advance(40);
    expect(await result).toEqual([3]);
    expect(call).toHaveBeenCalledWith('find', 4, expect.objectContaining({ signal: expect.anything() }));
  });
});

it('pauses before the next call, then respects a stricter mode on resume', async () => {
  const { store, wait, run } = setup(group('a', 'b'));
  store.setMode('auto');
  const off = store.subscribe(() => {
    if (store.call('a')?.status === 'running') { off(); store.pause(); }
  });
  const task = store.send('Go');
  await wait('paused');
  expect(run).toHaveBeenCalledOnce();
  store.setMode('assist');
  store.resume();
  await wait();
  expect(store.call('b')?.status).toBe('awaiting');
  store.deny('b');
  await task;
});

it('applies the default cap of 50 in a single run', async () => {
  const { store, wait, run } = setup(group(...Array.from({ length: 51 }, (_, i) => String(i))));
  store.setMode('auto');
  const task = store.send('Go');
  await wait('paused');
  expect(run).toHaveBeenCalledTimes(50);
  store.stop();
  await task;
  expect(store.call('50')?.status).toBe('cancelled');
});
it('blocks a write when policy tightens mid-review', async () => {
  const { store, wait, run } = setup();
  const task = store.send('Check');
  await wait();
  store.configure({ ...store.options, policy: { blocked: 'Alarm' } });
  expect(store.getSnapshot().mode).toBe('ask');
  expect(store.canApprove('a')).toBe('Alarm');
  expect(await store.approve('a')).toBe(false);
  expect(run).not.toHaveBeenCalled();
  store.deny('a');
  await task;
});
it('a failed transaction does not discard the other results and can be retried', async () => {
  const { store, run, onRespond } = setup(group('a', 'b'));
  run.mockRejectedValueOnce(Error('Carrier unavailable'));
  store.setMode('auto');
  await store.send('Go');
  expect(onRespond.mock.calls[0]![0]).toMatchObject([{ error: 'Carrier unavailable' }, { output: 'b' }]);
  expect(await store.approve('a')).toBe(true);
  expect(store.call('a')?.error).toBeUndefined();
});
it('does not expose Undo on a dismissed preview or run a pure preview', async () => {
  const ask = setup();
  ask.store.setMode('ask');
  await ask.store.send('Preview');
  ask.store.dismiss('a');
  expect(await ask.store.undo('a')).toBe(false);
  const pure = setup(undefined, { effect: 'preview' });
  await pure.store.send('Preview');
  expect(await pure.store.approve('a')).toBe(false);
  expect(pure.run).not.toHaveBeenCalled();
});
it('uses the last edit for previews even when an earlier preview resolves later', async () => {
  let resolve!: (items: AgentChange[]) => void;
  const { store, wait } = setup(undefined, {
    preview: input => (input as { id: string }).id === 'slow' ? new Promise(r => { resolve = r; }) : [change('a')],
  });
  const task = store.send('Preview');
  await wait();
  const slow = store.previewInput('a', { id: 'slow' });
  await store.previewInput('a', { id: 'fast' });
  resolve([change('slow')]);
  expect(await slow).toBe(false);
  expect(store.call('a')?.input).toEqual({ id: 'fast' });
  store.deny('a');
  await task;
});

it('redirects awaiting calls with one message and one grouped response', async () => {
  const { store, wait, onRespond, adapter } = setup(group('a', 'b'));
  const send = vi.spyOn(adapter, 'send');
  const task = store.send('Check orders');
  await wait();
  await store.send('Keep both dates.');
  await task;
  expect(send).toHaveBeenCalledOnce();
  expect(onRespond.mock.calls[0]![0]).toMatchObject([{ denial: 'Keep both dates.' }, { denial: 'Keep both dates.' }]);
  expect(store.getSnapshot().messages.at(-1)?.text).toBe('Keep both dates.');
});

it('never escalates to Auto when a mode is withdrawn', () => {
  const { store } = setup();
  store.configure({ ...store.options, modes: ['ask', 'auto'] });
  expect(store.getSnapshot().mode).toBe('ask');
});
it('keeps conversation grants when the app resupplies its saved grants', () => {
  const { store } = setup(undefined, {}, { grants: [] });
  const grant = store.grant({ tool: 'move' });
  const saved = { id: 'saved', tool: 'find', duration: 'always' as const };
  store.configure({ ...store.options, grants: [saved] });
  expect(store.getSnapshot().grants).toEqual([saved, grant]);
  store.configure({ ...store.options, grants: [] });
  expect(store.getSnapshot().grants).toEqual([grant]);
  store.newConversation();
  expect(store.getSnapshot().grants).toEqual([]);
});
it('hands consequential marketing calls to the page without running them', async () => {
  const handoff = vi.fn();
  const { store, run, wait } = setup(undefined, { risk: 'consequential', handoff }, { purpose: 'marketing' });
  const task = store.send('Publish');
  await wait();
  expect(store.call('a')?.status).toBe('handoff');
  expect(store.handoff('a')).toBe(true);
  expect(handoff).toHaveBeenCalledOnce();
  store.completeHandoff('a', 'done');
  await task;
  expect(run).not.toHaveBeenCalled();
});

it.each(['reading', 'offline'] as const)('leaves a guarded review open after a change to %s', async cause => {
  const { store, wait, values, onRespond } = setup(undefined, {
    risk: 'physical', handoff: vi.fn(), check: () => undefined,
  }, { purpose: 'machine' });
  const task = store.send('Go');
  await wait();
  expect(store.handoff('a')).toBe(true);
  if (cause === 'reading') {
    values.set('orders/a', after);
    store.refresh('orders/a');
  } else store.setOffline(true);
  expect(store.call('a')).toMatchObject({ status: 'handoff', inReview: true,
    error: cause === 'reading' ? store.strings.changed : store.strings.offline });
  expect(store.call('a')?.endedAt).toBeUndefined();
  expect(onRespond).not.toHaveBeenCalled();
  if (cause === 'offline') {
    store.setOffline(false);
    expect(store.call('a')?.error).toBeUndefined();
  }
  expect(store.completeHandoff('a', 'done')).toBe(true);
  await task;
  expect(store.call('a')).toMatchObject({ status: 'done', inReview: false, error: undefined });
  expect(onRespond.mock.calls[0]![0][0]).toMatchObject({ id: 'a', output: 'done', error: undefined });
});

describe('completed conflict reviews', () => {
  it.each(['dismiss', 'deny'] as const)('keeps the recorded result and clears only the selected mark with %s', async action => {
    const { store, values, onRespond, run } = setup(group('a', 'b'));
    values.set('orders/a', { value: 15 });
    values.set('orders/b', { value: 16 });
    store.setMode('auto');
    await store.send('Move orders');
    const previous = store.getSnapshot();
    const call = store.call('a');
    expect(call).toMatchObject({ status: 'conflict', endedAt: 0 });
    expect(previous.marks.get('orders/a')?.state).toBe('conflict');
    expect(store.canApprove('a', { useSuggestion: true })).toBe(true);
    store[action]('a');
    const state = store.getSnapshot();
    expect(state.dismissedReviews.has('a')).toBe(true);
    expect(previous.dismissedReviews.has('a')).toBe(false);
    expect(state.calls).toBe(previous.calls);
    expect(store.call('a')).toBe(call);
    expect(store.target('orders/a')).toBeUndefined();
    expect(store.target('orders/b')?.state).toBe('conflict');
    expect(store.canApprove('a', { useSuggestion: true })).toBe(store.strings.dismissed);
    store.dismiss('a');
    expect(store.getSnapshot()).toBe(state);
    expect(await store.approve('a', { useSuggestion: true })).toBe(false);
    expect(values.get('orders/a')).toEqual({ value: 15 });
    expect(run).not.toHaveBeenCalled();
    expect(onRespond).toHaveBeenCalledOnce();
    const adapter = createScriptedAgent([]);
    const send = vi.spyOn(adapter, 'send');
    store.configure({ ...store.options, adapter });
    await store.send('Next');
    expect(send.mock.calls[0]![1]).toMatchObject({ pendingResults: [], notices: [] });
    expect(store.target('orders/a')).toBeUndefined();
  });

  it('keeps a successful write and later edit intact when its review is dismissed', async () => {
    const { store, values, run, undo } = setup();
    store.setMode('auto');
    await store.send('Move');
    values.set('orders/a', { value: 16 });
    store.refresh('orders/a');
    const edited = store.call('a');
    expect(edited).toMatchObject({ status: 'done', output: 'a', undoUnavailable: store.strings.later });
    store.dismiss('a');
    expect(store.getSnapshot().dismissedReviews.has('a')).toBe(true);
    expect(store.call('a')).toBe(edited);
    expect(store.target('orders/a')).toBeUndefined();
    expect(values.get('orders/a')).toEqual({ value: 16 });
    expect(run).toHaveBeenCalledOnce();
    expect(undo).not.toHaveBeenCalled();
  });

  it('closes completed conflicts only after all reversible writes in their run were restored', async () => {
    const { store, values, undo } = setup(group('a', 'b', 'c'));
    values.set('orders/a', { value: 19 });
    store.setMode('auto');
    await store.send('Move');
    const conflict = store.call('a');
    store.configure({ ...store.options, adapter: createScriptedAgent(group('other')) });
    values.set('orders/other', { value: 18 });
    await store.send('A different run');
    expect(await store.undo('b')).toBe(true);
    expect(store.target('orders/a')?.state).toBe('conflict');
    undo.mockRejectedValueOnce(Error('Could not restore'));
    expect(await store.undo('c')).toBe(false);
    expect(store.getSnapshot().dismissedReviews.has('a')).toBe(false);
    expect(store.target('orders/a')?.state).toBe('conflict');
    expect(await store.undo('c')).toBe(true);
    expect(store.getSnapshot().dismissedReviews.has('a')).toBe(true);
    expect(store.target('orders/a')).toBeUndefined();
    expect(store.call('a')).toBe(conflict);
    expect(store.target('orders/other')?.state).toBe('conflict');
    expect(store.getSnapshot().dismissedReviews.has('other')).toBe(false);
    const adapter = createScriptedAgent([]);
    const send = vi.spyOn(adapter, 'send');
    store.configure({ ...store.options, adapter });
    await store.send('Next');
    const context = send.mock.calls[0]![1];
    expect(context.pendingResults).toEqual([]);
    expect(context.notices?.some(n => n.id === 'a')).toBe(false);
  });

  it('keeps the pending denial path and allows a new conversation to reuse the id', async () => {
    const { store, values, wait, onRespond } = setup();
    store.setMode('auto');
    values.set('orders/a', { value: 15 });
    await store.send('Move');
    store.dismiss('a');
    store.newConversation();
    expect(store.getSnapshot().dismissedReviews.size).toBe(0);
    store.setMode('assist');
    const task = store.send('Move again');
    await wait();
    expect(store.target('orders/a')?.state).toBe('conflict');
    store.dismiss('a');
    await task;
    expect(store.call('a')?.status).toBe('denied');
    expect(onRespond.mock.calls[1]![0][0].denial).toBe(store.strings.dismissed);
    expect(store.getSnapshot().dismissedReviews.size).toBe(0);
  });
});
