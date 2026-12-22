// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { enMessages } from '../../react/messages/catalogue';
import { AgentProvider } from '../core/AgentProvider';
import { createAgentStore } from '../core/store';
import type { AgentCallRecord } from '../core/types';
import { AgentCall } from './AgentCall';
import { describe, outcome, requests, waiting } from './requests';

afterEach(cleanup);

function record(id: string, props: Partial<AgentCallRecord> = {}): AgentCallRecord {
  return {
    id, sessionId: 'local', runId: 'run', turnId: 'turn', executes: 'app', tool: 'move', source: { kind: 'app' },
    startedAt: 0, status: 'awaiting', risk: 'reversible', effect: 'write', changes: [], ...props,
  };
}

const store = createAgentStore({ purpose: 'product' });

it('only offers a backend decision while a remote call is held and unanswered', () => {
  const remote = record('call', { executes: 'remote' });
  expect(waiting(remote)).toBe(false);
  expect(waiting({ ...remote, hold: 'done-elsewhere' })).toBe(false);
  expect(waiting({ ...remote, hold: 'held' })).toBe(true);
  expect(waiting({ ...remote, hold: 'held', confirmed: true })).toBe(false);
  expect(waiting({ ...remote, hold: 'held', status: 'forming' })).toBe(false);
});

it.each(['ask_user', 'present_options'])('shows a remote %s result without interpreting it as a local tool', tool => {
  const call = record('result', { executes: 'remote', tool, input: {}, status: 'done', output: 'Received',
    hold: 'done-elsewhere', source: { kind: 'mcp', server: 'Shipping' } });
  expect(describe(store, call)).toBe(tool);
  const view = render(<AgentProvider store={store}><AgentCall call={call} /></AgentProvider>);
  expect(view.getByRole('button', { name: /Done elsewhere.*Shipping/ })).toBeTruthy();
  expect(view.queryByRole('button', { name: /Approve|Deny|Undo/ })).toBeNull();
});

it('never batches across sessions, questions or physical reviews', () => {
  const calls = [record('one'), record('two', { sessionId: 'external' }), record('three', { tool: 'ask_user' }),
    record('four', { risk: 'consequential' }), record('five', { status: 'handoff', risk: 'physical' })];
  const state = { ...store.getSnapshot(), calls };
  expect(requests(state).map(group => group.map(c => c.id))).toEqual([['four', 'one'], ['two'], ['three'], ['five']]);
  expect(requests(state, true)).toHaveLength(5);
});

it('defers an Auto conflict to the end of the run', () => {
  const state = store.getSnapshot();
  const conflict = record('conflict', { status: 'conflict', endedAt: 1 });
  const running = { ...state, session: { ...state.session, runId: 'run' }, calls: [conflict] };
  expect(requests({ ...running, status: 'working' })).toEqual([]);
  expect(requests({ ...running, status: 'done' })).toEqual([[conflict]]);
});

it('distinguishes skipped, failed and undone changes in the summary', () => {
  const calls = [record('a', { status: 'done' }), record('b', { status: 'denied', skipped: true }),
    record('c', { status: 'failed' }), record('d', { status: 'done', undone: true })];
  expect(outcome(calls, enMessages.agentCall, 'en')).toBe('1 updated · 1 skipped · 1 not applied · 1 undone');
});

it('removes only the completed review dismissed by the store', () => {
  const conflict = record('conflict', { status: 'conflict', endedAt: 1 });
  const other = record('other', { status: 'conflict', endedAt: 1, runId: 'previous' });
  const pending = record('pending', { status: 'conflict' });
  const state = { ...store.getSnapshot(), calls: [conflict, other, pending], dismissedReviews: new Set([conflict.id]) };
  expect(requests(state)).toEqual([[other], [pending]]);
});

it.each(['line', 'full'] as const)('keeps the %s call glyph separate from the title and result', density => {
  const view = render(<AgentProvider store={store}>
    <AgentCall density={density} call={record('call', { status: 'failed' })} />
  </AgentProvider>);
  const title = view.container.querySelector('.able-AgentCall-title')!;
  expect(title.firstElementChild?.className).toBe('able-AgentCall-symbol');
  expect(title.querySelector('[data-result]')?.textContent).toBe(enMessages.agentCall.failed);
  expect(title.textContent).toContain('move');
  expect(view.getByRole('button', { name: /Details/ })).toBeTruthy();
});
