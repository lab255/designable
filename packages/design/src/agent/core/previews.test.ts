import { expect, it, vi } from 'vitest';
import { createAgentStore } from './store';
import { createScriptedAgent } from './script';
import type { AgentChange, AgentTool, AskUserInput } from './types';

const change = (target: string, n: number): AgentChange =>
  ({ id: target, target, label: target, before: { value: 1 }, after: { value: n } });
const request = { tool: 'fill', input: 2 };
const comparison = { title: 'Choose', recommended: 'first', options: [
  { id: 'first', label: 'Two', calls: [request] }, { id: 'next', label: 'Three', calls: [{ ...request, input: 3 }] },
] };
const choice: AskUserInput = { kind: 'choice', question: 'How many?', target: 'order/count', allowOther: false,
  options: [{ id: 'two', label: 'Two', preview: request }, { id: 'other', label: 'Three' }] };
function setup(tool = 'present_options', input: unknown = comparison, overrides: Partial<AgentTool> = {}) {
  const values = new Map<string, number>();
  const onRespond = vi.fn();
  const adapter = createScriptedAgent([
    { type: 'call.start', id: 'a', tool, executes: 'app' },
    { type: 'call.ready', id: 'a', input },
    { type: 'turn.end', reason: 'tool_use' },
  ], { onRespond });
  const run = vi.fn<NonNullable<AgentTool['run']>>(async (_, { changes }) => {
    for (const ch of changes) values.set(ch.target, Number(ch.after.value));
  });
  const store = createAgentStore({ adapter, purpose: overrides.risk === 'physical' ? 'machine' : 'product', tools: [{
    name: 'fill', title: 'Fill', description: 'Fill quantities', input: { type: 'number' },
    risk: 'reversible', effect: 'write', run, preview: n => [change('order/a', Number(n)), change('order/b', Number(n))],
    ...overrides,
  }] });
  store.registry.scopes.set('order', { read: key => ({ value: values.get(key) ?? 1 }) });
  const wait = () => vi.waitFor(() => expect(store.getSnapshot().status).toBe('waiting'), { interval: 1 });
  return { store, values, onRespond, run, wait };
}
it('previews a choice on another field and answers by field label without writing', async () => {
  const { store, wait, run, onRespond } = setup('ask_user', choice);
  const task = store.send('Count');
  await wait();
  store.selectOption('a', 'two');
  expect(store.target('order/count')?.state).toBe('question');
  expect(store.target('order/a')?.state).toBe('preview');
  expect(store.canApplyOption('a', 'two')).toBe(store.strings.unavailable);
  expect(await store.applyOption('a', 'two')).toBe(false);
  store.selectOption('a');
  expect(store.target('order/a')).toBeUndefined();
  store.selectOption('a', 'two');
  expect(store.answerTarget('order/count', 'One')).toBe(false);
  expect(store.answerTarget('order/count', 'Two')).toBe(true);
  await task;
  expect(store.target('order/a')).toBeUndefined();
  expect(onRespond.mock.calls[0]![0][0].output).toBe('two');
  expect(run).not.toHaveBeenCalled();
});
it('validates every field of a form, including valid false and zero values', async () => {
  const { store, wait, onRespond } = setup('ask_user', {
    kind: 'form', question: 'Delivery details',
    fields: ['text', 'number', 'date', 'select', 'switch'].map(type => ({ type, id: type, label: type,
      required: true, ...(type === 'select' && { options: ['North', 'South'] }) })),
  });
  const task = store.send('Go');
  await wait();
  const answer = { text: 'Bay A', number: 0, date: '2028-02-29', select: 'South', switch: false };
  const invalid: Record<string, string | number | boolean>[] = [{ extra: true }, { text: '  ' }, { number: Infinity }, { date: '2029-02-29' },
    { select: 'West' }, { switch: 1 }, { number: '1' }];
  for (const patch of invalid) expect(store.answer('a', { ...answer, ...patch })).toBe(false);
  expect(store.answer('a', answer)).toBe(true);
  await task;
  expect(onRespond.mock.calls[0]![0][0].output).toEqual(answer);
});
it('drops an edited field across alternatives, including after adjusting the chosen input', async () => {
  const { store, wait, values, run, onRespond } = setup();
  const task = store.send('Go');
  await wait();
  values.set('order/a', 7);
  store.refresh('order/a');
  store.selectOption('a', 'next');
  expect(await store.previewOption('a', 'next', 4)).toBe(true);
  expect(store.target('order/a')).toBeUndefined();
  expect(store.target('order/b')?.change?.after.value).toBe(4);
  expect(run).not.toHaveBeenCalled();
  expect(await store.applyOption('a', 'next')).toBe(true);
  await task;
  expect(values.get('order/a')).toBe(7);
  expect(values.get('order/b')).toBe(4);
  expect(onRespond.mock.calls[0]![0][0].output).toEqual({ optionId: 'next', inputs: [4] });
});
it('does not apply a comparison after all targets have been edited', async () => {
  const { store, wait, values, run } = setup();
  const task = store.send('Go');
  await wait();
  values.set('order/a', 7);
  values.set('order/b', 8);
  expect(await store.applyOption('a', 'first')).toBe(false);
  expect(store.target('order/a')).toBeUndefined();
  expect(run).not.toHaveBeenCalled();
  store.dismiss('a');
  await task;
});
it('publishes only the last adjustment and waits for explicit confirmation', async () => {
  let unblock!: () => void;
  const { store, wait, run } = setup(undefined, undefined, { risk: 'consequential', preview: async n => {
    if (n === 5) await new Promise<void>(resolve => { unblock = resolve; });
    return [change('order/a', Number(n))];
  } });
  const task = store.send('Go');
  await wait();
  const old = store.previewOption('a', 'first', 5);
  expect(store.canApplyOption('a', 'first', { confirmed: true })).toBe(store.strings.editing);
  expect(await store.applyOption('a', 'first', undefined, { confirmed: true })).toBe(false);
  expect(await store.previewOption('a', 'first', 6)).toBe(true);
  unblock();
  expect(await old).toBe(false);
  expect(store.canApplyOption('a', 'first')).toBe(store.strings.consequential);
  expect(store.canApplyOption('a', 'first', { confirmed: true })).toBe(true);
  expect(await store.applyOption('a', 'first')).toBe(false);
  expect(run).not.toHaveBeenCalled();
  expect(await store.applyOption('a', 'first', undefined, { confirmed: true })).toBe(true);
  await task;
  expect(run.mock.calls[0]![0]).toBe(6);
});
it.each([true, false])('delegates a physical option only to the guarded control (still current %s)', async current => {
  let blocked: string | undefined = 'Local only';
  const handoff = vi.fn();
  const { store, wait, run, onRespond } = setup(undefined, undefined, { risk: 'physical', check: () => blocked, handoff });
  const task = store.send('Go');
  await wait();
  expect(await store.applyOption('a', 'first')).toBe(false);
  expect(store.canApplyOption('a', 'first')).toBe('Local only');
  blocked = undefined;
  expect(store.canApplyOption('a', 'first')).toBe(true);
  expect(handoff).not.toHaveBeenCalled();
  expect(await store.applyOption('a', 'first', 5)).toBe(true);
  const id = handoff.mock.calls[0]![1].callId;
  expect(store.call(id)?.inReview).toBe(true);
  expect(await store.approve(id)).toBe(false);
  expect(onRespond).not.toHaveBeenCalled();
  if (!current) {
    blocked = 'Manual';
    store.refresh();
    expect(store.call(id)).toMatchObject({ status: 'handoff', inReview: true, error: blocked });
    expect(store.completeHandoff(id, { outOfDate: blocked })).toBe(true);
  }
  expect(store.completeHandoff(id, 'done')).toBe(current);
  await task;
  expect(store.call('a')?.status).toBe(current ? 'done' : 'failed');
  expect(run).not.toHaveBeenCalled();
  if (current) expect(onRespond.mock.calls[0]![0][0].output).toEqual({ optionId: 'first', inputs: [5] });
  else expect(onRespond.mock.calls[0]![0][0].error).toBe('Manual');
});
it('fills only available draft fields, leaving one claimed field proposed', async () => {
  const { store, wait, values, run, onRespond } = setup('fill', 2, { risk: 'draft' });
  const release = store.claim('order/a');
  const task = store.send('Fill');
  await wait();
  expect(values.has('order/a')).toBe(false);
  expect(values.get('order/b')).toBe(2);
  expect(store.target('order/a')?.state).toBe('proposed');
  expect(store.target('order/b')?.state).toBe('changed');
  expect(await store.approve('a')).toBe(false);
  values.set('order/a', 3);
  release();
  expect(store.target('order/a')?.state).toBe('conflict');
  store.deny('a');
  await task;
  expect(run).toHaveBeenCalledOnce();
  expect(onRespond.mock.calls[0]![0]).toHaveLength(1);
  expect(values.get('order/a')).toBe(3);
});

it('includes the successful draft child and its targets in a parent denial', async () => {
  const { store, wait, onRespond } = setup('fill', 2, { risk: 'draft' });
  const release = store.claim('order/a');
  const task = store.send('Fill');
  await wait();
  store.deny('a', 'Keep mine');
  release();
  await task;
  const results = onRespond.mock.calls[0]![0];
  expect(results).toHaveLength(1);
  expect(results[0]).toMatchObject({ id: 'a', denial: 'Keep mine', children: [
    { id: 'a', tool: 'fill', status: 'done', changes: [{ target: 'order/b', after: { value: 2 } }] },
  ] });
});

it('reports a failed option, its successful retry and Undo under the parent wire id', async () => {
  const { store, wait, run, onRespond } = setup(undefined, undefined, { undo: async () => {} });
  run.mockRejectedValueOnce(Error('Try later'));
  const task = store.send('Fill');
  await wait();
  expect(await store.applyOption('a', 'first')).toBe(false);
  await task;
  const child = store.getSnapshot().calls.find(c => c.parentId === 'a')!;
  expect(onRespond.mock.calls[0]![0][0].children).toMatchObject([
    { id: 'a', childId: child.id, status: 'failed', error: 'Try later' },
  ]);
  expect(await store.approve(child.id)).toBe(true);
  expect(await store.undo(child.id)).toBe(true);
  const adapter = createScriptedAgent([]);
  const send = vi.spyOn(adapter, 'send');
  store.configure({ ...store.options, adapter });
  await store.send('Report');
  const context = send.mock.calls[0]![1];
  expect(context.pendingResults).toEqual([]);
  expect(context.notices).toMatchObject([
    { id: 'a', childId: child.id, status: 'done', changes: [{ target: 'order/a' }, { target: 'order/b' }] },
    { id: 'a', childId: child.id, status: 'done', undone: true },
  ]);
  await store.send('Again');
  expect(send.mock.calls[1]![1].notices).toEqual([]);
});

it('keeps both an in-review option and its parent open on Stop', async () => {
  const handoff = vi.fn();
  const { store, wait } = setup(undefined, undefined, { risk: 'physical', check: () => undefined, handoff });
  const task = store.send('Go');
  await wait();
  expect(await store.applyOption('a', 'first')).toBe(true);
  const id = handoff.mock.calls[0]![1].callId;
  store.stop();
  await task;
  expect(store.call('a')).toMatchObject({ status: 'running', inReview: true });
  expect(store.call(id)).toMatchObject({ status: 'handoff', inReview: true });
  expect(store.completeHandoff(id, 'done')).toBe(true);
  const adapter = createScriptedAgent([]);
  const send = vi.spyOn(adapter, 'send');
  store.configure({ ...store.options, adapter });
  await store.send('Report');
  expect(send.mock.calls[0]![1].pendingResults).toMatchObject([
    { id: 'a', output: { optionId: 'first' }, children: [{ childId: id, status: 'done' }] },
  ]);
});

it('reports an interrupted draft while its unclaimed child is still writing', async () => {
  let settle!: () => void;
  const { store } = setup('fill', 2, { risk: 'draft', run: () => new Promise<void>(resolve => { settle = resolve; }) });
  const release = store.claim('order/a');
  const task = store.send('Fill');
  await vi.waitFor(() => expect(settle).toBeDefined());
  store.stop();
  await task;
  release();
  const adapter = createScriptedAgent([]);
  const send = vi.spyOn(adapter, 'send');
  store.configure({ ...store.options, adapter });
  await store.send('Report');
  expect(send.mock.calls[0]![1].pendingResults).toMatchObject([{
    id: 'a', error: store.sessionStrings.interrupted, children: [{ status: 'running' }],
  }]);
  settle();
  await vi.waitFor(() => expect(store.getSnapshot().calls.at(-1)?.status).toBe('done'));
  await store.send('Update');
  expect(send.mock.calls[1]![1].notices).toMatchObject([{ id: 'a', status: 'done' }]);
});

it('checks a comparison without selecting it, dropping marks or writing during render', async () => {
  const { store, wait, run, values } = setup();
  const task = store.send('Compare');
  await wait();
  const snapshot = store.getSnapshot();
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  expect(store.canApplyOption('a', 'missing')).toBe(store.strings.unavailable);
  expect(store.canApplyOption('a', 'next')).toBe(true);
  values.set('order/a', 8);
  expect(store.canApplyOption('a', 'next')).toBe(true);
  values.set('order/b', 9);
  expect(store.canApplyOption('a', 'next')).toBe(store.strings.stale);
  expect(store.getSnapshot()).toBe(snapshot);
  expect(listener).not.toHaveBeenCalled();
  expect(run).not.toHaveBeenCalled();
  unsubscribe();
  expect(await store.applyOption('a', 'next')).toBe(false);
  expect(store.canApplyOption('a', 'first')).toBe(store.strings.stale);
  store.dismiss('a');
  await task;
  expect(store.canApplyOption('a', 'first')).toBe(store.strings.unavailable);
});
it('checks adjusted input and rechecks the host reason when Apply is pressed', async () => {
  let closed = false;
  const { store, run, wait } = setup(undefined, undefined, {
    check: n => closed ? 'Dispatch closed.' : n === 4 ? 'Only three left.' : undefined,
  });
  const task = store.send('Compare');
  await wait();
  expect(await store.previewOption('a', 'first', 4)).toBe(true);
  expect(store.canApplyOption('a', 'first')).toBe('Only three left.');
  expect(store.canApplyOption('a', 'next')).toBe(true);
  const release = store.claim('order/a');
  expect(store.canApplyOption('a', 'next')).toBe(store.strings.editing);
  expect(await store.applyOption('a', 'next')).toBe(false);
  release();
  store.setOffline(true);
  expect(store.canApplyOption('a', 'next')).toBe(store.strings.offline);
  expect(await store.applyOption('a', 'next')).toBe(false);
  store.setOffline(false);
  expect(store.canApplyOption('a', 'next')).toBe(true);
  closed = true;
  expect(await store.applyOption('a', 'next')).toBe(false);
  expect(store.canApplyOption('a', 'next')).toBe('Dispatch closed.');
  expect(run).not.toHaveBeenCalled();
  closed = false;
  expect(await store.applyOption('a', 'next')).toBe(true);
  await task;
  expect(run).toHaveBeenCalledOnce();
});
it('refuses a preview-only option without executing its tool', async () => {
  const { store, wait, run } = setup(undefined, undefined, { effect: 'preview', risk: 'view' });
  const task = store.send('Compare');
  await wait();
  expect(store.canApplyOption('a', 'first')).toBe(store.strings.previewed);
  expect(await store.applyOption('a', 'first')).toBe(false);
  expect(run).not.toHaveBeenCalled();
  store.dismiss('a');
  await task;
});
it('reports a blocker on a later request without starting the first write', async () => {
  const input = { title: 'Batch', options: [{ id: 'both', label: 'Both',
    calls: [request, { ...request, input: 3 }] }] };
  const { store, wait, run } = setup(undefined, input, { check: n => n === 3 ? 'Unavailable quantity.' : undefined });
  const task = store.send('Compare');
  await wait();
  expect(store.canApplyOption('a', 'both')).toBe('Unavailable quantity.');
  expect(await store.applyOption('a', 'both')).toBe(false);
  expect(run).not.toHaveBeenCalled();
  store.dismiss('a');
  await task;
});
