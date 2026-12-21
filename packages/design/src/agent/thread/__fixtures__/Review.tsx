'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { Button, useKit } from '../../../react';
import {
  AgentPane, AgentProvider, createAgentStore, createScriptedAgent,
  type AgentTimeline, type AgentTool, type AskUserInput, type PresentOptionsInput,
} from '../../index';

export const choice: AskUserInput = {
  kind: 'choice', question: 'Is the postcode BS1 4DJ?', context: 'The last letter is smudged on the scan.',
  target: 'orders/postcode', options: ['J', 'U'].map(id => ({ id, label: 'BS1 4D' + id,
    preview: { tool: 'move', input: { order: 'postcode', value: 'BS1 4D' + id } } })),
};
export const move = (i: number, value = 'Gdańsk') => ({ tool: 'move', input: { order: 'MP-' + (58214 + i), value } });
export const options = (n = 2): PresentOptionsInput => ({
  title: 'Where should MP-58214 ship from?', recommended: '2',
  options: ['Gdańsk', 'Bristol', 'Dover', 'Aarhus', 'Antwerp'].slice(0, n).map((label, i) => ({
    id: String(i + 1), label, calls: [move(0, label)], summary: 'Arrives ' + (14 - i) + ' Nov',
  })),
});
export const group = (length: number) => Array.from({ length }, (_, i) => move(i, i % 2 ? 'Dover' : 'Gdańsk'));

type Request = { tool: string; input: unknown };
export function timeline(batch: Request[]): AgentTimeline {
  return [
    { type: 'text', delta: 'The next sailing from Rotterdam is full.' },
    ...batch.flatMap(({ tool, input }, i): AgentTimeline => [
      { type: 'call.start', id: 'call-' + i, tool, executes: 'app' },
      { type: 'call.ready', id: 'call-' + i, input },
    ]), { type: 'turn.end', reason: 'tool_use' },
  ];
}

interface Props {
  children?: ReactNode;
  batch?: Request[];
  question?: AskUserInput;
  compare?: PresentOptionsInput;
  script?: AgentTimeline;
  after?: 'skip' | 'offline' | 'conflict' | 'stale' | 'dismiss' | 'apply' | 'pause' | 'stop';
  auto?: boolean;
  fail?: boolean;
  holdWrite?: boolean;
  clock?: boolean;
  closedWarehouse?: string;
  frame?: number;
  wide?: boolean;
  external?: 'connected' | 'paused' | 'waiting' | 'expired' | 'disconnected' | 'second';
}
export function Review({ children, batch = group(1), question, compare, script, after, auto, fail, frame = 2, wide, external, closedWarehouse, holdWrite, clock }: Props) {
  const { purpose } = useKit();
  const counter = useRef<HTMLOutputElement>(null);
  const [{ store, values, adapter, release }] = useState(() => {
    let release!: () => void;
    const hold = new Promise<void>(resolve => { release = resolve; });
    const values = new Map<string, string>();
    const adapter = createScriptedAgent(script ?? timeline(question ? [{ tool: 'ask_user', input: question }] :
      compare ? [{ tool: 'present_options', input: compare }] : batch));
    const tools: AgentTool[] = [{
      name: 'move', title: 'Move order', description: 'Change the dispatch warehouse.', risk: 'reversible', effect: 'write',
      input: { type: 'object', required: ['order', 'value'], properties: {
        order: { type: 'string', title: 'Order' }, value: { type: 'string', title: 'Warehouse' },
      } },
      describe: v => 'Move ' + (v as { order: string }).order,
      check: v => closedWarehouse && (v as { value: string }).value === closedWarehouse ?
        closedWarehouse + ' is closed for stocktaking.' : undefined,
      preview: v => {
        const { order, value } = v as { order: string; value: string };
        const target = 'orders/' + order;
        return [{ id: order, target, label: 'Warehouse', before: { value: values.get(target) ?? 'Rotterdam' }, after: { value } }];
      },
      run: async (_, { changes }) => {
        if (holdWrite) await hold;
        if (counter.current) counter.current.value = String(Number(counter.current.value) + 1);
        if (fail) throw Error('The warehouse is closed for stocktaking.');
        for (const ch of changes) values.set(ch.target, String(ch.after.value));
        return 'Moved ' + changes[0]?.id + ' to ' + changes[0]?.after.value;
      },
      undo: async (_, { changes }) => { for (const ch of changes) values.set(ch.target, String(ch.before.value)); },
    }, {
      name: 'email', title: 'Email customers', description: 'Send revised dates.', risk: 'consequential', effect: 'write',
      input: { type: 'string' }, describe: v => 'Email ' + v, consequence: () => 'They will receive the revised delivery date.',
      preview: () => [], run: async () => 'Email sent.',
    }, {
      name: 'delete', title: 'Delete order', description: 'Open order deletion.', risk: 'irreversible', effect: 'write',
      input: { type: 'string' }, handoff: () => {},
    }];
    const store = createAgentStore({ purpose, adapter, tools, policy: { auto: { scopes: ['orders'] } } });
    store.registry.scopes.set('orders', { read: id => ({ value: values.get(id) ?? 'Rotterdam' }) });
    return { store, values, adapter, release };
  });
  const started = useRef(false);
  useEffect(() => {
    if (frame === 1) { store.newConversation(); started.current = false; return; }
    if (frame === 3) { store.dismiss('call-0'); return; }
    if (started.current) return;
    started.current = true;
    if (auto) store.setMode('auto');
    if (external) {
      const session = store.openSession({ caller: { name: 'Claude Desktop', via: 'mcp' } });
      if (external === 'paused') session.pause();
      if (external !== 'connected' && external !== 'paused') {
        const controller = new AbortController();
        const item = question ? { tool: 'ask_user', input: question } : batch[0]!;
        void session.call(item.tool, item.input, { signal: controller.signal }).catch(() => {});
        if (external === 'expired') {
          controller.abort();
          store.open(store.getSnapshot().calls.at(-1)?.id);
        }
        if (external === 'disconnected') session.close();
      }
      if (external !== 'second') return;
    }
    void store.send('Check the next sailing.');
    let done = false;
    const off = store.subscribe(() => {
      const { status } = store.getSnapshot();
      if (done || (status !== 'waiting' && !(status === 'working' && (after === 'pause' || after === 'stop')))) return;
      done = true;
      if (after === 'offline') store.setOffline(true);
      if (after === 'skip') store.skip('call-1');
      function changeWarehouse() { values.set('orders/MP-58214', 'Leeds'); store.refresh(); }
      if (after === 'conflict') changeWarehouse();
      if (after === 'stale') requestAnimationFrame(changeWarehouse);
      if (after === 'dismiss') store.dismiss('call-0');
      if (after === 'apply') void store.applyOption('call-0', '2');
      if (after === 'pause') store.pause();
      if (after === 'stop') store.stop();
    });
    return off;
  }, [frame, store]);
  return <AgentProvider store={store}>
    {holdWrite && <Button onPress={release}>Finish dispatch</Button>}
    {clock && <Button onPress={() => adapter.advance(1000)}>Finish run</Button>}
    <div style={{ blockSize: '42rem', inlineSize: wide ? '38rem' : '26rem', maxInlineSize: '100%' }}>
      {children ?? <AgentPane placement="dock" defaultOpen composer={{ input: 'text' }} />}
      <output ref={counter} hidden data-writes="">0</output>
    </div>
  </AgentProvider>;
}

export async function press(root: HTMLElement, name: string | RegExp) {
  const button = await within(root).findByRole('button', { name });
  button.focus();
  await expect(button).toHaveFocus();
  await userEvent.keyboard('{Enter}');
}
