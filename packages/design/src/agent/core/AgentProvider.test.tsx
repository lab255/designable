// @vitest-environment jsdom
import { memo, useCallback } from 'react';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DesignProvider } from '../../react/provider/DesignProvider';
import { createKit } from '../../kit';
import { AgentProvider, useAgent, useAgentPane, useAgentTools } from './AgentProvider';
import { createScriptedAgent } from './script';
import { createAgentStore } from './store';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('updates memoized marks and locations without invalidating rows on streamed text', async () => {
  const store = createAgentStore({ purpose: 'product',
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
  store.configure({ ...store.options, tools: [{ name: 'move', title: 'Move', risk: 'reversible', description: '',
    input: {}, effect: 'write', preview: () => [{ id: 'priority', target: id, label: 'Priority',
      before: { value: 'Standard' }, after: { value: 'Express' } }] }],
    adapter: createScriptedAgent([{ type: 'call.start', id: 'priority', executes: 'app', tool: 'move' },
      { type: 'call.ready', id: 'priority', input: {} }, { type: 'turn.end', reason: 'tool_use' }]) });
  await act(async () => { void store.send('Check priority'); });
  expect(row.dataset.agentState).toBe('proposed');
  expect(row.getAttribute('aria-description')).toContain('Express');
  act(() => store.locate(id));
  expect(row.dataset.agentLocated).toBe('true');
  await act(async () => { store.locate(); store.deny('priority'); });
  expect(row.dataset.agentLocated).toBeUndefined();
  expect(row.dataset.agentState).toBe('idle');
  expect(row.hasAttribute('aria-description')).toBe(false);
});

it('lends page tools while mounted, without moving focus, and applies the kit ceiling', async () => {
  const store = createAgentStore({ purpose: 'product' });
  function Page() {
    useAgentTools([{ name: 'find', description: 'Find', title: 'Find', effect: 'read', risk: 'view', input: {} }]);
    return null;
  }
  const page = (show: boolean) => <DesignProvider kit={createKit({ purpose: 'machine' })}>
    <AgentProvider store={store} announce="end"><input aria-label="Message" />{show && <Page />}</AgentProvider>
  </DesignProvider>;
  const { getByRole, rerender } = render(page(true));
  const field = getByRole('textbox');
  field.focus();
  expect(store.tool('find')).toBeDefined();
  expect(store.getSnapshot().modes).toEqual(['ask', 'assist']);
  expect(store.getSnapshot().announce).toBe('end');
  rerender(page(false));
  expect(store.tool('find')).toBeUndefined();
  expect(document.activeElement).toBe(field);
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

it('exposes the stable option check through useAgent', () => {
  const store = createAgentStore({ purpose: 'product' });
  function Check() {
    const { canApplyOption } = useAgent();
    expect(canApplyOption).toBe(store.canApplyOption);
    return <span>{canApplyOption('missing', 'first')}</span>;
  }
  const view = render(<AgentProvider store={store}><Check /></AgentProvider>);
  expect(view.getByText(store.strings.unavailable)).toBeTruthy();
});
