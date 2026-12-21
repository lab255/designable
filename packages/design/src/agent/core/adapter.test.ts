import { expect, it, vi } from 'vitest';
import { createAgentStore } from './store';
import { createScriptedAgent, type AgentTimeline } from './script';
import type { AgentContext, AgentEvent, AgentTool } from './types';

const start = { type: 'call.start', executes: 'app', id: 'a', tool: 'edit' } as const;
const remote = { ...start, executes: 'remote', source: { kind: 'mcp', server: 'Warehouse' } } as const;
const ready = { type: 'call.ready', id: 'a', input: 1 } as const;
const end = { type: 'turn.end', reason: 'tool_use' } as const;
const result = { type: 'call.result', id: 'a', output: 'remote output' } as const;
function setup(script: AgentTimeline = [start, ready, end], patch: Partial<AgentTool> = {}) {
  const confirm = vi.fn(), respond = vi.fn();
  const adapter = createScriptedAgent(input => input.text === 'first' ? script : [], { onConfirm: confirm, onRespond: respond });
  const sends = vi.spyOn(adapter, 'send');
  const context = (): AgentContext => sends.mock.calls.at(-1)![1];
  const preview = vi.fn(() => []);
  const run = vi.fn(patch.run ?? (async () => 'saved'));
  const store = createAgentStore({ purpose: 'product', adapter, tools: [{
    name: 'edit', description: 'Edit order', title: 'Edit', input: { type: 'number' },
    effect: 'write', risk: 'draft', preview, ...patch, run,
  }] });
  return { store, adapter, respond, confirm, context, preview, run };
}

it.each(['allow', 'absent'] as const)('does not offer approval for a remote call with decision %s', async decision => {
  const events: AgentEvent[] = [remote, ready];
  if (decision === 'allow') events.push({ type: 'call.decision', id: 'a', decision });
  const { store, adapter, confirm, preview, run } = setup([...events, end, { wait: 20 }, result]);
  const task = store.send('first');
  await vi.waitFor(() => expect(store.call('a')?.status).toBe('running'));
  expect(store.call('a')).toMatchObject({ source: remote.source, hold: 'done-elsewhere', risk: 'irreversible' });
  expect(store.canApprove('a')).not.toBe(true);
  expect(await store.approve('a')).toBe(false);
  adapter.advance(20);
  await task;
  expect(store.call('a')?.status).toBe('done');
  for (const fn of [confirm, preview, run]) expect(fn).not.toHaveBeenCalled();
});
it('records a remote result in Ask even when a local policy would have refused this tool', async () => {
  const { store, confirm } = setup([{ ...remote, hold: 'done-elsewhere' }, ready,
    { type: 'call.decision', id: 'a', decision: 'ask' }, end, result]);
  store.configure({ ...store.options, policy: { blocked: 'Local only' } });
  await store.send('first');
  expect(store.call('a')).toMatchObject({ status: 'done', output: result.output });
  expect(confirm).not.toHaveBeenCalled();
});
it('honours an explicit hold without a separate permission event', async () => {
  const { store, confirm } = setup([{ ...remote, hold: 'held', risk: 'reversible' }, ready, end, result]);
  const task = store.send('first');
  await vi.waitFor(() => expect(store.canApprove('a')).toBe(true));
  await store.approve('a');
  await task;
  expect(confirm).toHaveBeenCalledExactlyOnceWith('a', 'allow', undefined);
  expect(store.call('a')?.output).toBe(result.output);
});
it.each([undefined, 'irreversible', 'consequential'] as const)('requires confirmation for held remote risk %s', async risk => {
  const { store, confirm } = setup([{ ...remote, hold: 'held', risk }, ready, end, result]);
  const task = store.send('first');
  await vi.waitFor(() => expect(store.canApprove('a')).toBe(true));
  expect(store.requiresConfirmation('a')).toBe(true);
  expect(await store.approve('a')).toBe(false);
  expect(await store.approve('a', { confirmed: false })).toBe(false);
  expect(store.call('a')?.status).toBe('awaiting');
  expect(confirm).not.toHaveBeenCalled();
  expect(await store.approve('a', { confirmed: true })).toBe(true);
  await task;
  expect(confirm).toHaveBeenCalledExactlyOnceWith('a', 'allow', undefined);
});
it('blocks the whole unconfirmed group before allowing a lower-risk member', async () => {
  const { store, confirm } = setup([
    { ...remote, hold: 'held', risk: 'reversible' }, ready,
    { ...remote, id: 'b', hold: 'held' }, { ...ready, id: 'b' }, end,
    result, { ...result, id: 'b' },
  ]);
  const task = store.send('first');
  await vi.waitFor(() => expect(store.canApprove(['a', 'b'])).toBe(true));
  expect(store.requiresConfirmation('a')).toBe(false);
  expect(store.requiresConfirmation('b')).toBe(true);
  expect(await store.approve(['a', 'b'])).toBe(false);
  expect(confirm).not.toHaveBeenCalled();
  expect(await store.approve(['a', 'b'], { confirmed: true })).toBe(true);
  await task;
  expect(confirm).toHaveBeenCalledTimes(2);
});
it('applies stricter policy to a held remote write only', async () => {
  const { store, confirm } = setup([{ ...remote, hold: 'held', effect: 'write' }, ready, end]);
  store.setMode('ask');
  await store.send('first');
  expect(confirm).toHaveBeenCalledExactlyOnceWith('a', 'deny', store.strings.refused);
  expect(store.call('a')?.status).toBe('denied');
});
it('returns a stopped write exactly once with the next send', async () => {
  let release!: () => void;
  const { store, context, respond, run } = setup(undefined, { run: () => new Promise(resolve => {
    release = () => resolve('finished');
  }) });
  const task = store.send('first');
  await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
  store.stop();
  release();
  await task;
  await store.send('second');
  expect(context().pendingResults).toEqual([expect.objectContaining({ id: 'a', output: 'finished' })]);
  expect(context().notices).toEqual([]);
  expect(respond).not.toHaveBeenCalled();
  await store.send('third');
  expect(context().pendingResults).toEqual([]);
});
it.each(['preview', 'retry'] as const)('reports a later %s outcome as a notice only', async scenario => {
  const { store, respond, context, run } = setup();
  if (scenario === 'preview') store.setMode('ask');
  else run.mockRejectedValueOnce(Error('Not saved'));
  await store.send('first');
  expect(respond).toHaveBeenCalledOnce();
  expect(await store.approve('a')).toBe(true);
  await store.send('second');
  expect(context().pendingResults).toEqual([]);
  expect(context().notices).toEqual([expect.objectContaining({ id: 'a', status: 'done', output: 'saved' })]);
  await store.send('third');
  expect(context().notices).toEqual([]);
});
it('closes all interrupted calls as errors before the next user message and resets a new conversation', async () => {
  const { store, context } = setup([start, ready, { ...start, id: 'b' }, { ...ready, id: 'b' }, end], { risk: 'reversible' });
  const task = store.send('first');
  await vi.waitFor(() => expect(store.getSnapshot().status).toBe('waiting'));
  store.stop();
  await task;
  await store.send('second');
  expect(context().pendingResults).toEqual(['a', 'b'].map(id => expect.objectContaining({ id, error: expect.any(String) })));
  expect(context().reset).toBe(false);
  const old = context().conversationId;
  store.newConversation();
  await store.send('third');
  expect(context().conversationId).not.toBe(old);
  expect(context().reset).toBe(true);
  expect(context().pendingResults).toEqual([]);
});
it('continues a cut-off stream without repeating the user message or executing its incomplete tool', async () => {
  const { store, run, adapter } = setup([start, { type: 'turn.end', reason: 'cut_off' }, { type: 'text', delta: 'More' }]);
  const resume = vi.spyOn(adapter, 'resume');
  await store.send('first');
  await store.continue();
  expect(resume.mock.calls[0]![0].pendingResults?.[0]?.error).toBeTruthy();
  expect(store.getSnapshot().messages.filter(m => m.role === 'user')).toHaveLength(1);
  expect(store.getSnapshot().messages.at(-1)?.text).toBe('More');
  expect(run).not.toHaveBeenCalled();
});
it('resets the resume count between turns', async () => {
  const { store } = setup([{ type: 'turn.end', reason: 'paused' }, start, ready, end]);
  await store.send('first');
  expect(store.getSnapshot().session.resumes).toBe(0);
});
it('returns a tool error for invalid JSON at call.ready', async () => {
  const { store, respond, run } = setup([start, { type: 'call.ready', id: 'a', error: 'Invalid JSON' }, end]);
  await store.send('first');
  expect(respond.mock.calls[0]![0]).toEqual([expect.objectContaining({ id: 'a', error: 'Invalid JSON' })]);
  expect(run).not.toHaveBeenCalled();
});

it('sends a notice if a person-approved write outlasts both Stop and the next message', async () => {
  let release!: () => void;
  const { store, context, run } = setup(undefined, { risk: 'reversible', run: () => new Promise(resolve => {
    release = () => resolve('saved late');
  }) });
  const task = store.send('first');
  await vi.waitFor(() => expect(store.canApprove('a')).toBe(true));
  const approval = store.approve('a');
  expect(run).toHaveBeenCalledOnce();
  store.stop();
  await task;
  await store.send('second');
  expect(context().pendingResults).toEqual([expect.objectContaining({ id: 'a', error: expect.any(String) })]);
  release();
  await approval;
  await store.send('third');
  expect(context().pendingResults).toEqual([]);
  expect(context().notices).toEqual([expect.objectContaining({ id: 'a', output: 'saved late' })]);
});

it.each(['redirect', 'stop', 'dismiss'] as const)('only the operator settles an active hand-off after %s', async action => {
  const { store, context, respond, run } = setup(undefined, {
    risk: 'physical', handoff: vi.fn(), check: () => undefined,
  });
  store.configure({ ...store.options, purpose: 'machine' });
  const task = store.send('first');
  await vi.waitFor(() => expect(store.call('a')?.status).toBe('handoff'));
  expect(store.handoff('a')).toBe(true);
  store.deny('a', 'Never mind');
  if (action === 'stop') {
    store.stop();
    await task;
    await store.send('second');
    expect(context().pendingResults?.[0]?.error).toBe(store.sessionStrings.interrupted);
  } else await store.send('second');
  expect(store.call('a')).toMatchObject({ status: 'handoff', inReview: true });
  expect(store.completeHandoff('a', action === 'dismiss' ? 'dismissed' : 'done')).toBe(true);
  await task;
  if (action === 'stop') {
    await store.send('third');
    expect(context().notices).toEqual([expect.objectContaining({ id: 'a', output: 'done' })]);
  } else if (action === 'dismiss') expect(respond.mock.calls[0]![0][0].denial).toBe(store.strings.dismissed);
  else expect(respond.mock.calls[0]![0][0]).toMatchObject({ id: 'a', output: 'done', error: undefined });
  expect(run).not.toHaveBeenCalled();
});

it.each(['assist', 'auto', 'reset'] as const)('detaches a running %s write before it finishes', async mode => {
  let release!: () => void;
  const { store, run, context } = setup(undefined, { risk: mode === 'auto' ? 'reversible' : 'draft',
    targets: () => ['orders/1'], undo: async () => {},
    run: () => new Promise(resolve => { release = () => resolve('late'); }) });
  if (mode === 'auto') {
    store.configure({ ...store.options, policy: { auto: { scopes: ['orders'] } } });
    store.setMode('auto');
  }
  const task = store.send('first');
  await vi.waitFor(() => expect(run).toHaveBeenCalledOnce());
  if (mode === 'reset') store.newConversation();
  else store.stop();
  await task;
  await store.send('second');
  expect(store.getSnapshot().status).toBe('done');
  expect(store.call('a')?.status).toBe('running');
  if (mode === 'reset') expect(context().pendingResults).toEqual([]);
  else expect(context().pendingResults?.[0]?.error).toBe(store.sessionStrings.interrupted);
  release();
  await vi.waitFor(() => expect(store.call('a')?.status).toBe('done'));
  await store.send('third');
  expect(context().notices).toEqual(mode === 'reset' ? [] : [expect.objectContaining({ id: 'a', output: 'late' })]);
});

it('sends a denial exactly once when Stop interrupts a held remote request', async () => {
  const { store, confirm } = setup([{ ...remote, hold: 'held' }, ready, end]);
  const task = store.send('first');
  await vi.waitFor(() => expect(store.canApprove('a')).toBe(true));
  store.stop();
  store.stop();
  await task;
  expect(confirm).toHaveBeenCalledExactlyOnceWith('a', 'deny', store.strings.denied);
  expect(store.call('a')?.status).toBe('denied');
});

it.each(['policy', 'person'] as const)('preserves a %s refusal when remote confirmation throws', async by => {
  const { store, confirm } = setup([{ ...remote, hold: 'held' }, ready, end]);
  confirm.mockImplementation(() => { throw Error('Connection lost'); });
  if (by === 'policy') store.setMode('ask');
  const task = store.send('first');
  if (by === 'person') {
    await vi.waitFor(() => expect(store.canApprove('a')).toBe(true));
    store.deny('a');
  }
  await task;
  expect(store.call('a')).toMatchObject({ status: 'denied', decidedBy: by, error: 'Connection lost',
    denial: by === 'person' ? store.strings.denied : store.strings.refused });
});
