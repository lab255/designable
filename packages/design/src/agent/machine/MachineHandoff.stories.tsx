'use client';

import { useEffect, useRef, useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import type { StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { ArmedAction } from '../../machine';
import { MessagesProvider, Stack } from '../../react';
import { AgentProvider, AgentPreview, MachineHandoff, createScriptedAgent, useAgent, useAgentScope, type AgentTool } from '../index';
import { press } from '../thread/__fixtures__/Review';

export default { title: 'Agent/MachineHandoff', component: MachineHandoff, globals: { purpose: 'machine' } };

type State = 'compare' | 'ready' | 'blocked' | 'reviewing' | 'stale' | 'done' | 'dismissed';
function Operator({ state, german }: { state: State; german: boolean }) {
  const { calls, send, store } = useAgent();
  const call = calls.at(-1);
  useAgentScope('line', { read: () => ({ value: 215, unit: '°C' }) });
  useEffect(() => {
    if (!store.getSnapshot().messages.length) void send('Why is zone 3 running hot?');
    if (call?.status !== 'handoff') return;
    if (state === 'dismissed') store.dismiss(call.id);
    else if (state === 'stale') store.completeHandoff(call.id, { outOfDate: german ? 'Zone 3 ist im Handbetrieb.' : 'Zone 3 is in manual.' });
    else if (state === 'reviewing' || state === 'done') {
      if (!call.inReview) store.handoff(call.id);
      else if (state === 'done') store.completeHandoff(call.id, 'done');
    }
  }, [store, state, call, german, send]);
  if (!call || call.status === 'forming') return null;
  if (call.tool === 'present_options') return call.status === 'awaiting' ? <AgentPreview call={call} /> : null;
  return <Stack gap="lg">
    <MachineHandoff call={call} />
    {call.inReview && call.status === 'handoff' && <ArmedAction label={`Apply ${String(call.input)} °C`}
      onAction={() => store.completeHandoff(call.id, 'done')} />}
  </Stack>;
}
function Plant({ state, german = false }: { state: State; german?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [adapter] = useState(() => createScriptedAgent([
    { type: 'call.start', id: 'temp', tool: state === 'compare' ? 'present_options' : 'setpoint', executes: 'app' },
    { type: 'call.ready', id: 'temp', input: state === 'compare' ? {
      title: 'Compare barrel zone 3 setpoints', recommended: '205',
      options: [205, 210].map(input => ({ id: String(input), label: input + ' °C', calls: [{ tool: 'setpoint', input }] })),
    } : 205 }, { type: 'turn.end', reason: 'tool_use' },
  ]));
  const tool: AgentTool = {
    name: 'setpoint', title: 'Setpoint', description: 'Offer a draft to the operator.', effect: 'write',
    risk: 'physical', input: { type: 'number' },
    describe: input => german ? '20 °C unter dem oberen Alarmwert.' : 'Leaves ' + (225 - Number(input)) + ' °C below the high alarm.',
    preview: input => [{ id: 'zone', target: 'line/zone', label: german ? 'Zone 3 · Sollwert' : 'Barrel zone 3 · Setpoint',
      before: { value: 215, unit: '°C' }, after: { value: Number(input), unit: '°C' } }],
    check: () => state === 'blocked' ? 'Automatic mode is off.' : undefined,
    handoff: () => heading.current?.focus(),
  };
  return <I18nProvider locale={german ? 'de' : 'en'}>
    <MessagesProvider messages={german ? { agentMachine: { review: 'Am Bildschirm prüfen', stale: 'Veraltet',
      dismiss: 'Verwerfen', dismissed: 'Verworfen', ready: 'Bereit zur Prüfung' }, agentTarget: { lower: v => v + ' niedriger' } } : {}}>
      <AgentProvider adapter={adapter} tools={[tool]}>
        <div style={{ inlineSize: '28rem', maxInlineSize: '100%' }}>
          <h2 tabIndex={-1} ref={heading}>{german ? 'Sollwert prüfen' : 'Review setpoint'}</h2>
          <Operator state={state} german={german} />
        </div>
      </AgentProvider>
    </MessagesProvider>
  </I18nProvider>;
}
export const Ready: StoryObj = {
  render: () => <Plant state="ready" />,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all' || globals.purpose !== 'machine') return;
    await press(canvasElement, 'Review on screen');
    await waitFor(() => expect(within(canvasElement).getByRole('heading', { name: 'Review setpoint' })).toHaveFocus());
  },
};
export const Blocked: StoryObj = { render: () => <Plant state="blocked" /> };
export const OutOfDate: StoryObj = { render: () => <Plant state="stale" /> };
export const InReview: StoryObj = { render: () => <Plant state="reviewing" /> };
export const Applied: StoryObj = { render: () => <Plant state="done" /> };
export const Dismissed: StoryObj = { render: () => <Plant state="dismissed" /> };
export const German: StoryObj = { render: () => <Plant state="ready" german /> };

export const Compare: StoryObj = {
  render: () => <Plant state="compare" />,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all' || globals.purpose !== 'machine') return;
    await press(canvasElement, 'Review 205 °C on screen');
    const c = within(canvasElement);
    await c.findByText('In review on screen');
    await expect(c.getByRole('heading', { name: 'Review setpoint' })).toHaveFocus();
  },
};
