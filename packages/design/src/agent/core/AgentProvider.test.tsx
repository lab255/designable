// @vitest-environment jsdom
import { memo, useCallback } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DesignProvider } from '../../react/provider/DesignProvider';
import { createKit } from '../../kit';
import { AgentProvider, useAgent, useAgentPane } from './AgentProvider';
import { createScriptedAgent } from './script';
import { createAgentStore } from './store';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('updates memoized marks and locations without invalidating rows on streamed text', async () => {
  const store = createAgentStore({ purpose: 'product', actions: { move: 'reversible' },
    adapter: createScriptedAgent([{ type: 'text', delta: 'Checking' }, { type: 'text', delta: ' orders' }]) });
  const id = 'orders/42';
  const renderRow = vi.fn();
  const Row = memo(function Row({ rowProps }: { rowProps: ReturnType<typeof useAgent>['targetAttributes'] }) {
    renderRow();
    return <div {...rowProps(id)}>Order 42</div>;
  });
  function Grid() {
    const { targetAttributes } = useAgent();
    const rowProps = useCallback((target: string) => targetAttributes(target), [targetAttributes]);
    return <Row rowProps={rowProps} />;
  }
  const view = render(<AgentProvider store={store}><Grid /></AgentProvider>);
  const row = view.getByText('Order 42');
  const renders = renderRow.mock.calls.length;
  await act(async () => store.send('Review orders'));
  expect(renderRow).toHaveBeenCalledTimes(renders);
  await act(async () => store.act({ id: 'priority', target: id, label: 'Priority', action: 'move',
    before: { value: 'Standard' }, after: { value: 'Express' } }));
  expect(row.dataset.agentState).toBe('suggested');
  expect(row.getAttribute('aria-description')).toContain('Express');
  act(() => store.locate(id));
  expect(row.dataset.agentLocated).toBe('true');
  act(() => { store.locate(); store.reject('priority'); });
  expect(row.dataset.agentLocated).toBeUndefined();
  expect(row.dataset.agentState).toBe('idle');
  expect(row.hasAttribute('aria-description')).toBe(false);
});

it('coalesces changes into a polite outcome and leaves focus alone', async () => {
  vi.useFakeTimers();
  const store = createAgentStore({ purpose: 'product', actions: { change: 'draft' } });
  const { getByRole } = render(<AgentProvider store={store}><input aria-label="Message" /></AgentProvider>);
  const input = getByRole('textbox');
  input.focus();
  const region = getByRole('status');
  await act(async () => {
    await store.propose({ id: 'batch', risk: 'draft', finding: 'Two changes', changes: ['a', 'b'].map(id => ({
      id, target: 'orders/' + id, action: 'change', label: id, before: { value: 1 }, after: { value: 2 },
    })) });
    vi.advanceTimersByTime(149);
  });
  expect(region.textContent).toBe('');
  act(() => vi.advanceTimersByTime(1));
  expect(region.textContent).toBe('2 suggestions to review.');
  act(() => {
    store.reject('a');
    vi.advanceTimersByTime(100);
    store.reject('b');
    vi.advanceTimersByTime(100);
  });
  expect(region.textContent).toBe('2 suggestions to review.');
  act(() => vi.advanceTimersByTime(50));
  expect(region.textContent).toBe('Suggestion rejected.');
  expect(document.activeElement).toBe(input);
});

it.each(['product', 'machine'] as const)('gates shortcut by the actual %s kit', purpose => {
  const open = vi.fn();
  function Pane() {
    useAgentPane({ element: () => null, open, shortcut: true });
    return null;
  }
  render(<DesignProvider kit={createKit({ purpose })}><AgentProvider><Pane /></AgentProvider></DesignProvider>);
  document.dispatchEvent(new KeyboardEvent('keydown', { key: '.', ctrlKey: true }));
  expect(open).toHaveBeenCalledTimes(purpose === 'product' ? 1 : 0);
});
