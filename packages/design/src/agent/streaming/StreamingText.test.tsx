// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AgentProvider } from '../core/AgentProvider';
import { createScriptedAgent } from '../core/script';
import { createAgentStore } from '../core/store';
import { AgentStatus } from '../status/AgentStatus';
import { StreamingText } from './StreamingText';

afterEach(() => { cleanup(); vi.useRealTimers(); });

it('only creates HTTP(S) links and leaves HTML, images and unsafe schemes inert', () => {
  const text = '<script>alert(1)</script> <img src=x> ![img](https://example.org) ' +
    '[unsafe](JaVaScRiPt:alert) [data](data:text/html,bad) [ok](https://example.org)';
  const { container, getAllByRole } = render(<StreamingText text={text} isStreaming={false} />);
  expect(container.querySelector('img,script')).toBeNull();
  expect(container.textContent).toContain('<img src=x>');
  expect(getAllByRole('link')).toHaveLength(1);
  expect(getAllByRole('link')[0]?.getAttribute('rel')).toBe('noopener noreferrer');
});

it('keeps finished blocks mounted and completes once', () => {
  const onComplete = vi.fn();
  const view = (text: string, active: boolean) => <StreamingText text={'**Stock** in *Bristol*\n\n' + text}
    isStreaming={active} onComplete={onComplete} />;
  const { container, rerender } = render(view('1. `A`', true));
  const first = container.querySelector('strong');
  rerender(view('1. `A`\n2. B\n\n```\n<em>\n\n```', false));
  expect(first).toBeTruthy();
  expect(container.querySelector('strong')).toBe(first);
  expect(container.querySelectorAll('li')).toHaveLength(2);
  expect(container.querySelector('pre code')?.textContent).toContain('<em>');
  rerender(view('', false));
  expect(onComplete).toHaveBeenCalledOnce();
});

it.each([true, false])('coalesces completed paragraphs without announcing tokens (readReplies=%s)', async readReplies => {
  vi.useFakeTimers();
  const adapter = createScriptedAgent([
    { type: 'text', delta: 'First.\n\nSec' }, { wait: 100 }, { type: 'text', delta: 'ond.\n\nUn' },
    { wait: 200 }, { type: 'text', delta: 'finished.' },
  ]);
  const store = createAgentStore({ adapter, purpose: 'product', actions: {} });
  const { getAllByRole } = render(<AgentProvider store={store}><AgentStatus readReplies={readReplies} /></AgentProvider>);
  const live = () => getAllByRole('status').map(node => node.textContent).join('');
  await act(async () => { void store.send('Read orders'); });
  await act(async () => { adapter.advance(100); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1499); });
  expect(live()).toBe('Assistant is working.');
  await act(async () => { await vi.advanceTimersByTimeAsync(5); });
  expect(live()).toBe(readReplies ? 'First. Second.' : 'Assistant is working.');
  await act(async () => { adapter.advance(200); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1505); });
  expect(live()).toBe(readReplies ? 'Unfinished. Assistant replied.' : 'Assistant replied.');
});

it('never announces a start for an immediate reply', async () => {
  vi.useFakeTimers();
  const adapter = createScriptedAgent([{ type: 'text', delta: 'All orders are ready.' }]);
  const store = createAgentStore({ adapter, purpose: 'product', actions: {} });
  const { getAllByRole } = render(<AgentProvider store={store}><AgentStatus /></AgentProvider>);
  const live = () => getAllByRole('status').map(node => node.textContent).join('');
  await act(async () => { await store.send('Read orders'); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1001); });
  expect(live()).toBe('');
  await act(async () => { await vi.advanceTimersByTimeAsync(500); });
  expect(live()).toBe('All orders are ready. Assistant replied.');
});

it('flushes completed paragraphs on Stop and leaves partial text in the store', async () => {
  vi.useFakeTimers();
  const text = 'Read **214** orders.\n\nNo delays.\n\nCheck';
  const adapter = createScriptedAgent([{ type: 'text', delta: text }, { wait: 5000 }]);
  const store = createAgentStore({ adapter, purpose: 'product', actions: {} });
  const { getAllByRole } = render(<AgentProvider store={store}><AgentStatus /></AgentProvider>);
  await act(async () => { void store.send('Read orders'); });
  await act(async () => { store.stop(); });
  const live = () => getAllByRole('status').map(node => node.textContent).join('');
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(live()).toBe('Read 214 orders. No delays. Stopped');
  await act(async () => { await vi.advanceTimersByTimeAsync(3000); });
  expect(live()).toBe('Read 214 orders. No delays. Stopped');
  expect(store.getSnapshot().messages.at(-1)).toMatchObject({ status: 'stopped', text });
});

it('does not repeat earlier paragraphs when the status remounts mid-run, and speaks words, not Markdown', async () => {
  vi.useFakeTimers();
  const adapter = createScriptedAgent([{ type: 'text', delta: 'First **one**.\n\nSecond.\n\n' }, { wait: 5000 }, { type: 'text', delta: 'Third.' }]);
  const store = createAgentStore({ adapter, purpose: 'product', actions: {} });
  const view = (key: string) => <AgentProvider store={store}><AgentStatus key={key} /></AgentProvider>;
  const { rerender } = render(view('dock'));
  const spoken = () => Array.from(document.querySelectorAll('.able-AgentStatus [role=status]')).map(n => n.textContent).join('');
  await act(async () => { void store.send('Go'); await vi.advanceTimersByTimeAsync(2000); });
  expect(spoken()).toBe('First one. Second.');
  rerender(view('peek'));
  await act(async () => { await vi.advanceTimersByTimeAsync(2000); });
  expect(spoken()).toBe('');
  await act(async () => { adapter.advance(5000); await vi.advanceTimersByTimeAsync(2000); });
  expect(spoken()).toBe('Third. Assistant replied.');
});

it('keeps snake_case and spaced asterisks literal', () => {
  const { container } = render(<StreamingText text="PO_2291_A costs 2 * 3 * 4, _yes_ *yes*" isStreaming={false} />);
  expect(container.querySelectorAll('em')).toHaveLength(2);
  expect(container.textContent).toContain('PO_2291_A costs 2 * 3 * 4');
});

it('animates only arriving text and rejoins it to the plain paragraph', () => {
  const history = 'Stock '.repeat(8000);
  const view = (suffix: string) => <StreamingText text={history + suffix} isStreaming />;
  const { container, rerender } = render(view(''));
  const paragraph = container.querySelector('p')!;
  expect(paragraph.childElementCount).toBe(0);
  rerender(view('checked in'));
  expect(paragraph.firstChild?.textContent).toBe(history);
  expect(paragraph.childElementCount).toBe(1);
  expect(paragraph.lastElementChild?.textContent).toBe('checked in');
  rerender(view('checked in Rotterdam.'));
  expect(paragraph.childElementCount).toBe(1);
  expect(paragraph.lastElementChild?.textContent).toBe(' Rotterdam.');
  fireEvent.animationEnd(paragraph.lastElementChild!);
  expect(paragraph.childElementCount).toBe(0);
  expect(paragraph.textContent).toBe(history + 'checked in Rotterdam.');
});
