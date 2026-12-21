// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AgentProvider } from '../core/AgentProvider';
import { createScriptedAgent } from '../core/script';
import { createAgentStore } from '../core/store';
import { AgentScope } from './AgentScope';
import { AgentTarget } from './AgentTarget';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it.each(['none', 'wheel', 'scroll', 'keydown', 'editing'].flatMap(interruption =>
  [false, true].map(nested => ({ interruption, nested }))))('follows only the nearest scrollport (nested $nested, interruption $interruption)', async ({ interruption, nested }) => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  const adapter = createScriptedAgent([
    { wait: 10 },
    { type: 'call.start', id: 'arrival', tool: 'move', executes: 'app' },
    { type: 'call.ready', id: 'arrival', input: {} },
    { type: 'turn.end', reason: 'tool_use' },
  ]);
  let finish!: () => void;
  const store = createAgentStore({ adapter, purpose: 'product', policy: { auto: { scopes: ['order'] } },
    tools: [{ name: 'move', title: 'Reschedule', description: 'Change arrival', input: {},
      risk: 'reversible', effect: 'write',
      preview: () => [{ id: 'd', label: 'Arrival', target: 'order/arrival', before: { value: 12 }, after: { value: 14 } }],
      run: () => new Promise<void>(resolve => { finish = resolve; }), undo: async () => {},
    }],
  });
  store.setMode('auto');
  const view = render(<AgentProvider store={store}>
    <input aria-label="Message" />
    <AgentScope id="order" read={() => ({ value: 12 })} hints={false}>
      <div style={{ overflowY: 'auto' }}>
        <div><AgentTarget id="order/arrival" badge="none" label="Arrival">12</AgentTarget></div>
      </div>
    </AgentScope>
  </AgentProvider>);
  const node = view.container.querySelector<HTMLElement>('[data-agent-target]')!;
  const grid = node.parentElement!.parentElement!;
  const port = grid.parentElement!;
  Object.defineProperties(grid, { clientHeight: { value: 80 }, scrollHeight: { value: nested ? 250 : 80 } });
  Object.defineProperties(port, { clientHeight: { value: 100 }, scrollHeight: { value: 300 } });
  grid.getBoundingClientRect = () => new DOMRect(0, 5, 80, 80);
  node.style.setProperty('--able-expression', '1');
  node.scrollIntoView = vi.fn();
  node.getBoundingClientRect = () => new DOMRect(0, 150, 40, 20);
  port.getBoundingClientRect = () => new DOMRect(0, 0, 80, 100);
  let task!: Promise<void>;
  await act(async () => { task = store.send('Move delivery'); });
  if (interruption === 'editing') view.getByRole('textbox').focus();
  if (interruption === 'wheel') fireEvent.wheel(document);
  if (interruption === 'scroll') fireEvent.scroll(document);
  if (interruption === 'keydown') fireEvent.keyDown(document, { key: 'PageDown' });
  await act(async () => adapter.advance(10));
  expect(store.call('arrival')?.status).toBe('running');
  expect(port.scrollTop).toBe(!nested && interruption === 'none' ? 70 : 0);
  expect(grid.scrollTop).toBe(nested && interruption === 'none' ? 85 : 0);
  expect(node.scrollIntoView).not.toHaveBeenCalled();
  await act(async () => { finish(); await task; });
});

it('does not submit native checkbox and radio values as a text answer', async () => {
  const store = createAgentStore({ purpose: 'product', adapter: createScriptedAgent([
    { type: 'call.start', tool: 'ask_user', id: 'confirm', executes: 'app' },
    { type: 'call.ready', id: 'confirm', input: { target: 'order/terms', kind: 'text', question: 'Which terms?' } },
    { type: 'turn.end', reason: 'tool_use' },
  ]) });
  const answer = vi.spyOn(store, 'answerTarget');
  const view = render(<AgentProvider store={store}>
    <AgentTarget id="order/terms" label="Terms" badge="none">
      <input type="checkbox" /><input type="radio" /><input type="text" />
    </AgentTarget>
  </AgentProvider>);
  await act(async () => { void store.send('Check terms'); });
  fireEvent.click(view.getByRole('checkbox'));
  fireEvent.click(view.getByRole('radio'));
  expect(answer).not.toHaveBeenCalled();
  fireEvent.change(view.getByRole('textbox'), { target: { value: 'Monthly' } });
  expect(answer).toHaveBeenCalledExactlyOnceWith('order/terms', 'Monthly');
});
