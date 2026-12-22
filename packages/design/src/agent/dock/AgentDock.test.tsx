// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createKit } from '../../kit';
import { DesignProvider } from '../../react/provider/DesignProvider';
import { AgentProvider } from '../core/AgentProvider';
import { createScriptedAgent } from '../core/script';
import { createAgentStore } from '../core/store';
import { AgentLauncher } from '../launcher/AgentLauncher';
import { AgentPane } from '../pane/AgentPane';
import { AgentDock } from './AgentDock';
import { NextRequest, RequestHeading } from './RequestHeading';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal('matchMedia', (media: string) => ({ media, matches: false, addEventListener() {}, removeEventListener() {} }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

function status() {
  const regions = document.querySelectorAll('.able-visually-hidden[role="status"]');
  expect(regions).toHaveLength(1);
  return regions[0]?.textContent;
}
const tick = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

it('keeps one announcer when a host replaces the status line', async () => {
  const store = createAgentStore({ purpose: 'product', adapter: createScriptedAgent([{ type: 'text', delta: 'All clear.' }]) });
  render(<AgentProvider store={store}><AgentDock status="Dispatch" /></AgentProvider>);
  await act(async () => { await store.send('Check'); });
  await tick(1505);
  expect(status()).toBe('All clear. Assistant replied.');
});

it('announces Auto pause and failure behind a closed pane with two launchers', async () => {
  const adapter = createScriptedAgent([{ wait: 2000 }, { type: 'turn.end', reason: 'failed', detail: 'Dispatch closed.' }]);
  const store = createAgentStore({ purpose: 'product', adapter });
  render(<AgentProvider store={store}><AgentLauncher /><AgentLauncher iconOnly /><AgentPane isOpen={false} /></AgentProvider>);
  await act(async () => { store.setMode('auto'); void store.send('Check'); });
  await act(async () => { store.pause(); });
  await tick(5);
  expect(status()).toBe('Paused');
  await act(async () => { store.resume(); adapter.advance(2000); });
  await tick(5);
  expect(status()).toBe('Dispatch closed.');
});

it('announces completion with only a machine launcher and no toast', async () => {
  const store = createAgentStore({ purpose: 'machine', adapter: createScriptedAgent([{ type: 'text', delta: 'Zone stable.' }]) });
  render(<DesignProvider kit={createKit({ purpose: 'machine' })}>
    <AgentProvider store={store}><AgentLauncher /></AgentProvider>
  </DesignProvider>);
  await act(async () => { await store.send('Check'); });
  await tick(1505);
  expect(status()).toBe('Zone stable. Assistant replied.');
});

it('keeps queued speech when the pane closes before a paragraph is announced', async () => {
  const store = createAgentStore({ purpose: 'product', adapter: createScriptedAgent([{ type: 'text', delta: 'Ready.' }]) });
  const view = (open: boolean) => <AgentProvider store={store}>
    <AgentLauncher /><AgentPane isOpen={open} placement="dock" />
  </AgentProvider>;
  const { rerender } = render(view(false));
  expect(status()).toBe('');
  rerender(view(true));
  await act(async () => { await store.send('Check'); });
  await tick(50);
  expect(status()).toBe('');
  rerender(view(false));
  await tick(1455);
  expect(status()).toBe('Ready. Assistant replied.');
});

it('cancels the pending start announcement when the active run changes', async () => {
  const store = createAgentStore({ purpose: 'product' });
  let state = store.getSnapshot();
  vi.spyOn(store, 'getSnapshot').mockImplementation(() => state);
  render(<AgentProvider store={store}><AgentDock status="Dispatch" /></AgentProvider>);
  const start = (runId: string) => act(() => {
    state = { ...state, status: 'working', session: { ...state.session, runId } };
    store.locate(runId);
  });
  start('first');
  await tick(600);
  start('second');
  await tick(410);
  expect(status()).toBe('');
  await tick(600);
  expect(status()).toBe('Assistant is working.');
});

async function autoConflict(failUndo = false) {
  const adapter = createScriptedAgent([
    { type: 'call.start', tool: 'move', executes: 'app', id: 'changed' },
    { type: 'call.ready', id: 'changed', input: 'orders/1' },
    { type: 'call.start', tool: 'move', executes: 'app', id: 'skipped' },
    { type: 'call.ready', id: 'skipped', input: 'orders/2' },
    { type: 'turn.end', reason: 'tool_use' },
  ]);
  const values = new Map([['orders/1', '12 Nov'], ['orders/2', '15 Nov']]);
  const store = createAgentStore({
    purpose: 'product', adapter, policy: { auto: { scopes: ['orders'] } },
    tools: [{
      name: 'move', title: 'Move order', description: 'Replan delivery.', risk: 'reversible', effect: 'write',
      input: { type: 'string' },
      preview: id => [{ id: String(id), target: String(id), label: 'Date', before: { value: '12 Nov' }, after: { value: '13 Nov' } }],
      run: async id => { values.set(String(id), '13 Nov'); },
      undo: async id => {
        if (failUndo) throw Error('Could not restore the order.');
        values.set(String(id), '12 Nov');
      },
    }],
  });
  store.registry.scopes.set('orders', { read: id => ({ value: values.get(id)! }) });
  store.setMode('auto');
  await store.send('Replan both orders');
  const view = render(<AgentProvider store={store}><AgentPane placement="dock" isOpen /></AgentProvider>);
  expect(store.call('skipped')?.status).toBe('conflict');
  expect(store.target('orders/2')?.state).toBe('conflict');
  expect(view.getByRole('button', { name: 'Keep mine' })).toBeTruthy();
  return { store, values, view };
}

it.each(['Keep mine', 'Undo all'])('%s closes a finished Auto conflict and retains its history', async action => {
  const { store, values, view } = await autoConflict();
  await act(async () => { view.getByRole('button', { name: action }).click(); });
  expect(view.queryByRole('button', { name: 'Keep mine' })).toBeNull();
  expect(store.target('orders/2')).toBeUndefined();
  expect(store.call('skipped')?.status).toBe('conflict');
  expect(values.get('orders/2')).toBe('15 Nov');
  expect(values.get('orders/1')).toBe(action === 'Undo all' ? '12 Nov' : '13 Nov');
  const summary = view.getByRole('button', { name: /1 skipped/ });
  await act(async () => { summary.click(); });
  expect(view.container.querySelector('.able-AgentThread [data-state="conflict"]')).toBeTruthy();
  act(() => store.locate('orders/2'));
  expect(view.queryByRole('button', { name: 'Use suggestion' })).toBeNull();
});

it('retains the conflict review if Undo all fails', async () => {
  const { store, view } = await autoConflict(true);
  await act(async () => { view.getByRole('button', { name: 'Undo all' }).click(); });
  expect(store.target('orders/2')?.state).toBe('conflict');
  expect(view.getByRole('button', { name: 'Keep mine' })).toBeTruthy();
});

it('also clears a completed review dismissed from the console', async () => {
  const { store, view } = await autoConflict();
  act(() => store.deny('skipped'));
  expect(store.target('orders/2')).toBeUndefined();
  expect(view.queryByRole('button', { name: 'Keep mine' })).toBeNull();
  expect(view.getByRole('button', { name: /1 skipped/ })).toBeTruthy();
});

it('keeps the waiting count out of the heading and group names', () => {
  const view = render(<NextRequest value="1 more after this">
    <div role="group" aria-labelledby="decision">
      <RequestHeading id="decision">Move order</RequestHeading>
    </div>
  </NextRequest>);
  const heading = view.getByRole('heading', { name: 'Move order' });
  expect(view.getByRole('group', { name: 'Move order' })).toBeTruthy();
  expect(heading.parentElement?.lastElementChild).toBe(view.getByText('1 more after this'));
});
