'use client';

import { useRef, useState } from 'react';
import { useLandmark } from 'react-aria/useLandmark';
import { Button, DataGrid, Inline, MessagesProvider, Stack, Text, type DataGridHandle } from '../../../react';
import { AgentLauncher, AgentPane, AgentProvider, AgentScope, AgentTarget, createScriptedAgent, createScriptedSession,
  useAgent, type AgentTimeline, type AgentTool } from '../../index';
import { call, layout, ledger, pane, turn, useFrame, writes } from './stage';

export type Flow = 'assist' | 'compare' | 'apply' | 'auto' | 'closed' | 'external';
export const prompts = {
  assist: 'Re-plan the late Rotterdam orders',
  compare: 'What are my options for this one?',
  auto: 'Re-plan every late standard order in Rotterdam, then tell the customers.',
};
const labels = { warehouse: 'Warehouse', promised: 'Promised', service: 'Service', carriage: 'Carriage' };
const initial = { warehouse: 'Rotterdam', promised: '12 Nov', service: 'Standard', carriage: '€42.00' };
const keys = Object.keys(initial) as (keyof typeof initial)[];
const gda = { warehouse: 'Gdańsk', promised: '14 Nov' };
const express = { service: 'Express', promised: '13 Nov', carriage: '€60.40' };
const move = 'reschedule_order';
const postpone = "Not yet. I'll send these after the 15:00 sailing is confirmed.";
const plan = (order: string, patch: Partial<typeof initial>) => ({ order, ...patch });

export function setup(flow: Flow, live: boolean) {
  const auto = flow === 'auto' || flow === 'closed';
  const compare = flow === 'compare' || flow === 'apply';
  const external = flow === 'external';
  const ids = (auto || external ? [58153,58130,58121,58151,58160,58190,58162,58172,58173,58174,58175,58176]
    .slice(0, external ? 2 : 12) : [58214,58217,58231]).map(n => 'MP-' + n);
  const prompt = auto ? prompts.auto : compare ? prompts.compare : prompts.assist;
  const rows = ledger();
  const delay = writes(live);
  let runs = 0;
  for (const id of ids) for (const key of keys) rows.values.set('orders/' + id + '/' + key, initial[key]);
  const tool: AgentTool<ReturnType<typeof plan>> = {
    name: move, title: 'Reschedule order', description: 'Change the dispatch plan.', risk: 'reversible', effect: 'write',
    input: { type: 'object', required: ['order'], additionalProperties: false, properties: {
      order: { type: 'string', enum: ids }, warehouse: { type: 'string', enum: ['Rotterdam', 'Gdańsk'] },
      service: { type: 'string', enum: ['Standard', 'Express'] }, promised: { type: 'string' }, carriage: { type: 'string' },
    } },
    targets: input => keys.filter(k => input[k]).map(k => 'orders/' + input.order + '/' + k),
    describe: input => external ? 'Move ' + input.order + ' to ' + [input.warehouse, input.promised].filter(Boolean).join(' · ')
      : 'Reschedule ' + input.order + (input.service === 'Express' ? ' · adds €18.40' : ''),
    preview: input => keys.flatMap(key => {
      const target = 'orders/' + input.order + '/' + key;
      const before = rows.read(target);
      const value = input[key];
      return value && before.value !== value ? [{ target, id: target, label: labels[key], before, after: { value } }] : [];
    }),
    async run({ order }, { changes }) {
      runs++;
      await delay.wait();
      rows.commit(changes);
      return 'Moved ' + order + ' to ' + changes.map(c => c.after.value).join(' · ');
    },
    async undo(_, { changes }) { rows.commit(changes, true); },
  };
  const tools: AgentTool[] = [tool, {
    name: 'find_late_orders', title: 'Finding late orders', description: 'Read late orders.', risk: 'view', effect: 'read',
    input: { type: 'object' }, run: async () => 'Found ' + ids.length + ' late orders',
  }, {
    name: 'notify_customers', title: 'Email customers', description: 'Send the revised dates.', risk: 'consequential', effect: 'write',
    input: { type: 'object', required: ['orders'], properties: { orders: { type: 'array', items: { type: 'string', enum: ids } } } },
    describe: input => 'Email ' + (input as { orders: string[] }).orders.length + ' customers',
    consequence: () => "They'll get an email from Quayside with their new delivery dates.",
    run: async () => 'Customers notified',
  }];
  const options = { title: 'Three ways to ship MP-58231', recommended: 'express', options: [
    { id: 'fri', label: 'Gdańsk · Fri', calls: [{ tool: move, input: plan('MP-58231', gda) }] },
    { id: 'express', label: 'Express · Thu', calls: [{ tool: move, input: plan('MP-58231', express) }] },
  ] };
  const batch = ids.flatMap((id, i) => call(id, move, plan(id, i === 0 ? gda :
    !auto && i === 2 ? { service: 'Express' } : { promised: '13 Nov' }), auto ? 0 : 700));
  const script: AgentTimeline = compare ? [
    { type: 'note', text: 'Checking sailings…' }, { wait: 1300 },
    { type: 'call.start', tool: 'Sailings', id: 'rates', executes: 'remote', hold: 'done-elsewhere',
      effect: 'read', risk: 'view', source: { kind: 'mcp', server: 'Carrier rates' } },
    { type: 'call.result', id: 'rates', output: 'Looked up 3 sailings' }, { wait: 2400 },
    ...call('options', 'present_options', options, 2300), turn,
  ] : auto ? [...batch, turn] : [
    ...call('read', 'find_late_orders', {}, 1200), turn,
    { type: 'text', delta: "Three standard orders missed Tuesday's sailing. " }, { wait: 1100 },
    { type: 'text', delta: 'Gdańsk has stock for one. ' }, { wait: 900 },
    { type: 'text', delta: 'The other two can sail tomorrow, one of them only by Express.' }, { wait: 1100 },
    ...batch, turn,
  ];
  const adapter = createScriptedAgent(script, { realtime: live, onRespond(results) {
    if (results[0]?.id === 'read') return;
    const done = results.filter(r => !r.error && !r.denial);
    if (auto && results[0]?.id !== 'email' && done.length)
      return [...call('email', 'notify_customers', { orders: done.map(r => r.id) }, 1000), turn];
    const delta = auto ? done.length ? 'The customers have been notified.' : 'Understood. No emails were sent.'
      : compare ? results[0]?.children?.some(c => c.status === 'done') ? 'Dispatch updated.' :
        'Nothing changed. MP-58231 is still Standard from Rotterdam, promised 12 Nov.'
      : done.length === 2 && !done.some(r => r.id === ids[2]) ? 'Done. MP-58231 stays on Standard and will arrive a day late.'
      : done.length + ' orders rescheduled.';
    return [{ wait: 650 }, { type: 'text', delta }];
  } });
  const relay = createScriptedSession([
    { wait: 1800 }, { tool: move, input: plan(ids[0]!, gda) },
    { wait: 2000 }, { tool: move, input: plan(ids[1]!, { promised: '13 Nov' }) },
    { wait: 2400 }, { tool: 'ask_user', input: { kind: 'choice', question: 'Email both customers about their new dates?',
      options: [{ id: 'yes', label: 'Yes, email them' }, { id: 'no', label: 'No' }] } },
  ], { realtime: live });
  return { ids, tools, prompt, adapter, relay, rows, delay, auto, compare, external, runs: () => runs,
    advance(ms: number) { adapter.advance(ms); relay.advance(ms); delay.advance(); } };
}

type Sample = ReturnType<typeof setup>;
function Desk({ sample: s, frame, flow }: { sample: Sample; frame: number; flow: Flow }) {
  const a = useAgent();
  const [open, setOpen] = useState(!s.external);
  const main = useRef<HTMLElement>(null);
  const { landmarkProps } = useLandmark({ role: 'main', focus: () => main.current?.focus() }, main);
  const grid = useRef<DataGridHandle>(null);
  const started = useRef(false);
  const edit = () => { s.rows.values.set('orders/MP-58190/promised', '15 Nov'); a.refresh(); };
  const connect = () => {
    if (started.current) return;
    started.current = true;
    const session = a.openSession({ caller: { name: 'Claude Desktop', via: 'mcp' } });
    void s.relay.play(session).catch(() => { /* Denial ends this scripted request. */ });
  };
  const root = useFrame(frame, s.advance, n => {
    const pending = a.calls.find(c => c.status === 'awaiting');
    if (s.external) {
      if (n === 1) connect();
      if (n === 2 || n === 5 || n === 6) s.advance(3000);
      if (n === 3) a.open(pending?.id);
      if (n === 4 && pending) void a.approve(pending.id, { grant: { tool: move, caller: 'Claude Desktop' } });
      if (n === 7 && pending) { a.answer(pending.id, 'no'); a.grants.filter(g => g.sessionId === pending.sessionId).forEach(g => a.revoke(g.id)); a.closeSession(pending.sessionId); }
    } else if (s.auto) {
      if (n === 1) a.setMode('auto');
      if (n === 2) { void a.send(s.prompt); if (flow === 'closed') setOpen(false); }
      if (n === 3) { a.pause(); edit(); }
      if (n === 4) a.resume();
      if (n === 5) setOpen(true);
      if (n === 6) void a.send(postpone);
      if (n === 7) s.advance(1000);
      if (n === 8) void a.undo(a.calls.filter(c => a.canUndo(c.id) === true).map(c => c.id));
    } else if (s.compare) {
      if (n === 2) { void a.send(s.prompt, [{ id: 'order', label: 'MP-58231' }]); s.advance(1800); }
      if (n === 3) s.advance(5000);
      if (n === 4 && flow !== 'apply') a.selectOption('options', 'fri');
      if (n === 5 && flow !== 'apply') a.dismiss('options');
      if (n === 6) void a.applyOption('options', 'express');
    } else {
      if (n === 2) void a.send(s.prompt);
      if (n === 3) s.advance(1200);
      if (n === 4) s.advance(1000);
      if (n === 5) a.skip(s.ids[2]!);
      if (n === 6) void a.approve(s.ids.slice(0, 2));
      if (n === 8) void a.undo(s.ids.slice(0, 2));
    }
  }, n => {
    if (s.external) return n === 4 ? 1 : n === 5 ? 1 : 0;
    if (s.auto) return [0,0,4,1,2,6,0,1][n] ?? 0;
    if (s.compare) return n === 5 && flow !== 'apply' || n === 6 ? 2 : 0;
    return n === 3 ? 5 : n === 7 ? 3 : 0;
  });
  const context = s.compare ? [{ id: 'order', label: 'MP-58231' }] : [];
  const rows = s.ids.map(id => ({ id }));
  return <div data-stage="" data-writes={s.runs()} ref={root} style={layout}>
    <main ref={main} {...landmarkProps} tabIndex={-1} style={{ minInlineSize: 0 }}>
      <Stack gap="lg">
        <Inline justify="between"><Text as="h1" role="title1">{s.external ? 'Orders' : 'Late orders'}</Text>
          <AgentLauncher /></Inline>
        <Text as="h2" role="headline">{s.external ? 'Maas Fisheries · Dispatch' : 'Rotterdam · Dispatch'}</Text>
        <AgentScope id="orders" read={s.rows.read} reveal={id => grid.current!.reveal(id.split('/')[1]!, id.split('/')[2])}>
          {({ retained }) => <DataGrid label="Orders" gridRef={grid} selectable={false} rows={rows} retainedRows={retained}
            rowProps={r => ({ ...a.targetAttributes('orders/' + r.id), 'data-agent-container': true })}
            columns={[{ id: 'order', label: 'Order', minWidth: 106, value: r => r.id }, ...keys.slice(0, s.compare ? 4 : 3).map(key => ({
              id: key, label: labels[key], minWidth: key === 'warehouse' ? 124 : 110, value: (r: { id: string }) => s.rows.read('orders/' + r.id + '/' + key).value,
              render: (r: { id: string }) => {
                const id = 'orders/' + r.id + '/' + key;
                const value = s.rows.read(id).value;
                const outside = !s.external && key === 'promised' && value !== initial.promised;
                // The whole column is the value slot, including when a shorter
                // name replaces a preview. Keep the real value accessible.
                return <AgentTarget as="span" id={id} label={labels[key] + ' · ' + r.id}
                  title={outside ? 'No longer matches Late' : undefined} style={{ inlineSize: '100%' }}>
                  {ghost => <>
                    <span style={{ display: 'block', opacity: ghost == null ? undefined : 0 }}>{value}</span>
                    {ghost != null && <span aria-hidden style={{ position: 'absolute', inset: 0,
                      color: 'var(--able-color-agent-text)', pointerEvents: 'none' }}>{ghost}</span>}
                  </>}
                </AgentTarget>;
              },
            }))]} />}
        </AgentScope>
        {s.auto && <Button onPress={edit}>Move MP-58190 to 15 Nov</Button>}
        {s.external && !frame && !started.current && <Button onPress={connect}>Connect Claude Desktop</Button>}
      </Stack>
    </main>
    <div style={pane}><AgentPane isOpen={open} onOpenChange={setOpen} placement="dock" shortcut
      emptyState="Ask about these orders, or have Assistant change them."
      prompts={[s.prompt]} composer={{ context }} /></div>
  </div>;
}

export function Dispatch({ flow, frame, live }: { flow: Flow; frame: number; live: boolean }) {
  const [s] = useState(() => setup(flow, live));
  return <MessagesProvider messages={{ agentDock: { working: s.compare ? 'Checking sailings…' : s.auto ? 'Re-planning…' : 'Reading orders…' },
    agentCall: { request: (name, title, n) => name + ' wants to ' +
    (n > 1 ? 'reschedule ' + n + ' orders' : title.replace(/^./, c => c.toLowerCase())) } }}>
    <AgentProvider adapter={s.adapter} tools={s.tools} defaultMode={s.compare ? 'ask' : 'assist'}
      policy={{ auto: { scopes: ['orders'] } }}>
      <Desk sample={s} frame={frame} flow={flow} />
    </AgentProvider>
  </MessagesProvider>;
}
