'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Button, useKit } from '../../../react';
import { AgentProvider, createAgentStore, createScriptedAgent } from '../../index';

export const prompts = ['Which orders are late?', 'When is the next collection?'];
export const context = [{ id: 'port', label: 'Rotterdam' }, { id: 'late', label: 'Late orders' }];
export const answer = 'Three orders missed the **14:00** collection.\n\n- Two can leave from Gdańsk.\n- MP-58231 needs express delivery.';
export const record = { id: '1', kind: 'record', target: 'orders/58231', title: 'Order MP-58231', detail: 'Rotterdam · Standard' } as const;

export function Conversation({ children, initial, offline, clock, width = '26rem' }: {
  children: ReactNode; initial?: 'reply' | 'working' | 'failed' | 'queued'; offline?: boolean; clock?: boolean; width?: string;
}) {
  const { purpose } = useKit();
  const [{ store, adapter }] = useState(() => {
    const adapter = createScriptedAgent(({ text }) => initial === 'failed' ? [
      { type: 'error', message: 'The order service didn’t respond.' },
    ] : text === 'Next?' ? [{ type: 'text', delta: 'The next collection is at 16:30.' }] : [
      { type: 'step', id: 'read', label: 'Reading orders', status: 'done', detail: '214 orders read' },
      { type: 'step', id: 'stock', label: 'Checking stock', status: 'running' },
      { type: 'text', delta: answer },
      { type: 'source', source: record },
      { wait: initial === 'reply' && text === prompts[0] ? 0 : 500 },
      { type: 'step', id: 'stock', label: 'Checked stock', status: 'done' },
      { type: 'text', delta: '\n\nAll three are in stock.' },
    ]);
    return { store: createAgentStore({ adapter, purpose, actions: {}, now: () => 37440000 + adapter.now(), offline }), adapter };
  });
  useEffect(() => {
    if (initial && !store.getSnapshot().messages.length) {
      void store.send(prompts[0]!);
      if (initial === 'queued') void store.send('Next?');
    }
  }, [initial, store]);
  return <AgentProvider store={store}>
    <div style={{ inlineSize: width, maxInlineSize: '100%' }}>
      {children}
      {clock && <Button onPress={() => adapter.advance(500)}>Finish reading</Button>}
    </div>
  </AgentProvider>;
}
