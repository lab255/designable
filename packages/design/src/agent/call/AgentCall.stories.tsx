'use client';

import { useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, Stack } from '../../react';
import { AgentCall, AgentCallGroup, AgentPane, useAgent, AgentProvider, createScriptedAgent, type AgentCallRecord } from '../index';
import { group, press, Review, timeline } from '../thread/__fixtures__/Review';

export default { title: 'Agent/AgentCall', component: AgentCall };
export const Default: StoryObj = {
  render: () => <Review batch={group(3)} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const c = within(canvasElement);
    const rows = await c.findAllByRole('row');
    rows[0]!.focus();
    await userEvent.keyboard('{ArrowDown}{Tab}');
    await expect(c.getAllByRole('button', { name: 'Skip' })[1]).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await c.findByRole('button', { name: 'Restore' });
    await press(canvasElement, 'Approve 2');
    await c.findByRole('button', { name: 'Undo' });
    await waitFor(() => expect(canvasElement.querySelector('[data-agent-outcome]')).toHaveFocus());
    await waitFor(() => expect(canvasElement.querySelector('[data-writes]')).toHaveTextContent('2'));
  },
};
export const Skipped: StoryObj = { render: () => <Review batch={group(3)} after="skip" /> };
function VisitLast() {
  const { open } = useAgent();
  return <Button onPress={() => open('call-23')}>Review MP-58237</Button>;
}
export const LargeBatch: StoryObj = {
  render: () => <Review batch={group(24)}><VisitLast /><AgentPane placement="dock" defaultOpen composer={{ input: 'text' }} /></Review>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    if (globals.purpose === 'machine') {
      // Machine reviews are sequential. Wait for the complete queue and the
      // status transition before inspecting the first decision.
      const canvas = within(canvasElement);
      await canvas.findByText('23 more after this');
      const label = canvasElement.querySelector('.able-AgentDock-label')!;
      await Promise.allSettled(label.getAnimations({ subtree: true }).map(a => a.finished));
      await expect(canvas.getByRole('button', { name: 'Approve' })).toBeVisible();
      return;
    }
    await within(canvasElement).findByRole('button', { name: 'Show all 24' });
    await press(canvasElement, 'Review MP-58237');
    const row = await within(canvasElement).findByRole('row', { name: /MP-58237/ });
    await waitFor(() => expect(row).toHaveFocus());
  },
};
export const Consequential: StoryObj = {
  render: () => <Review batch={[{ tool: 'email', input: 'Maas Fisheries' }]} />,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all' || globals.purpose === 'marketing') return;
    await press(canvasElement, 'Approve');
    const dialog = within(await within(document.body).findByRole('alertdialog'));
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus());
    await userEvent.keyboard('{Enter}');
  },
};
export const Handoff: StoryObj = { render: () => <Review batch={[{ tool: 'delete', input: 'MP-58214' }]} /> };
export const Offline: StoryObj = { render: () => <Review after="offline" /> };
export const Conflict: StoryObj = { render: () => <Review after="conflict" /> };
export const Failed: StoryObj = { render: () => <Review auto fail /> };
export const StreamingInput: StoryObj = { render: () => <Review script={[
  { type: 'call.start', id: 'move', tool: 'move', executes: 'app' },
  { type: 'call.input', id: 'move', fragment: '{"order":"MP-58214",' }, { wait: 2000 },
]} /> };
export const Remote: StoryObj = { render: () => <Review script={[
  { type: 'call.start', id: 'rates', tool: 'Sailings', executes: 'remote', hold: 'done-elsewhere', effect: 'read', risk: 'view', source: { kind: 'mcp', server: 'Carrier rates' } },
  { type: 'call.result', id: 'rates', output: 'Looked up 3 sailings' },
]} />, play: async ({ canvasElement, globals }) => {
  if (globals.kits === 'all') return;
  const c = within(canvasElement);
  await c.findByRole('button', { name: /Done elsewhere/ });
  await expect(c.queryByRole('button', { name: /Approve|Deny/ })).toBeNull();
} };
export const HeldByBackend: StoryObj = {
  render: () => <Review script={[
    { type: 'call.start', id: 'rates', tool: 'Read schedule', executes: 'remote', hold: 'held', risk: 'view',
      effect: 'read', source: { kind: 'mcp', server: 'Carrier' } },
    { type: 'call.ready', id: 'rates', input: { port: 'Gdańsk' } },
    { type: 'turn.end', reason: 'tool_use' },
  ]} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: 'Approve' });
    await expect(c.queryByRole('button', { name: 'Edit' })).toBeNull();
    await press(canvasElement, 'Deny');
    await c.findByText(/Skipped/);
  },
};
const states: AgentCallRecord['status'][] = ['forming', 'awaiting', 'handoff', 'running', 'done', 'failed', 'conflict', 'denied', 'cancelled', 'expired'];
export const States: StoryObj = { render: () => <AgentProvider adapter={createScriptedAgent([])}><Stack>
  {states.map(status => {
    const call: AgentCallRecord = { id: status, sessionId: 'orders', turnId: '1', tool: 'Move MP-58214',
      startedAt: 0, status, risk: 'reversible', source: { kind: 'app' }, executes: 'app', caller: { name: 'Claude Desktop', via: 'mcp' },
      input: { warehouse: 'Gdańsk' }, changes: [{ id: 'warehouse', target: 'orders/MP-58214', label: 'Warehouse',
        before: { value: 'Rotterdam' }, after: { value: 'Gdańsk' } }] };
    return <div key={status}><AgentCall call={call} /><AgentCall call={call} density="full" /></div>;
  })}
</Stack></AgentProvider> };

export const RemoteWithoutRisk: StoryObj = {
  render: () => <Review script={[
    { type: 'call.start', id: 'release', tool: 'Release shipment', executes: 'remote', hold: 'held',
      source: { kind: 'mcp', server: 'Carrier' } },
    { type: 'call.ready', id: 'release', input: { shipment: 'MP-58214' } },
    { type: 'turn.end', reason: 'tool_use' },
    { type: 'call.result', id: 'release', output: 'Released MP-58214' },
  ]} />,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const body = within(document.body);
    await press(canvasElement, 'Approve');
    const dialog = await body.findByRole('alertdialog');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    await waitFor(() => expect(within(dialog).getByText('MP-58214')).toBeVisible());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(body.queryByRole('alertdialog')).toBeNull());
    await press(canvasElement, 'Approve');
    await press(await body.findByRole('alertdialog'), 'Approve');
    await within(canvasElement).findByRole('button', { name: /Done elsewhere.*Released MP-58214/ });
  },
};

function HostDecision() {
  const { calls } = useAgent();
  const [confirmed, setConfirmed] = useState<boolean>();
  if (confirmed !== undefined) return <p>{confirmed ? 'Confirmed by the person' : 'Approved once'}</p>;
  const pending = calls.filter(c => c.status === 'awaiting');
  if (!pending.length) return calls.map(call => <AgentCall key={call.id} call={call} />);
  return <AgentCallGroup calls={pending} onDecide={decisions => {
    const decision = decisions['call-0'];
    if (decision?.decision === 'approve') setConfirmed(!!decision.confirmed);
  }} />;
}
export const CustomDecision: StoryObj = {
  render: () => <Review batch={[{ tool: 'email', input: 'Maas Fisheries' }]}><HostDecision /></Review>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'marketing') return;
    const body = within(document.body);
    await press(canvasElement, 'Approve');
    await press(await body.findByRole('alertdialog'), 'Cancel');
    await waitFor(() => expect(body.queryByRole('alertdialog')).toBeNull());
    await press(canvasElement, 'Approve');
    await press(await body.findByRole('alertdialog'), 'Approve');
    await within(canvasElement).findByText('Confirmed by the person');
  },
};

export const ApplyingBatch: StoryObj = {
  render: () => <Review batch={group(3)} holdWrite />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: 'Approve 3' });
    const panel = canvasElement.querySelector('.able-AgentDock-request')!;
    await Promise.allSettled(panel.getAnimations().map(animation => animation.finished));
    const slots = () => Array.from(canvasElement.querySelectorAll(
      '.able-AgentDock-request, .able-AgentCallGroup-item, .able-AgentCallGroup-row button, [data-split], [data-split] button',
    ), node => node.getBoundingClientRect().toJSON());
    c.getAllByRole('row')[0]!.focus();
    await userEvent.keyboard('{ArrowDown}{Tab}');
    await expect(c.getAllByRole('button', { name: 'Skip' })[1]).toHaveFocus();
    const before = slots();
    await userEvent.keyboard('{Enter}');
    await c.findByRole('button', { name: 'Restore' });
    await expect(slots()).toEqual(before);
    await press(canvasElement, 'Approve 2');
    await c.findByRole('button', { name: 'Working…' });
    await expect(slots()).toEqual(before);
    await press(canvasElement, 'Finish dispatch');
    await c.findByRole('button', { name: 'Undo' });
  },
};

export const WriteOutcome: StoryObj = {
  render: () => <Review auto holdWrite script={[...timeline(group(1)), { wait: 1000 }]} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: /Move MP-58214/ });
    const geometry = () => Array.from(canvasElement.querySelectorAll(
      '.able-AgentThread .able-Disclosure-trigger, .able-AgentCall-title, .able-AgentCall-symbol',
    ), node => node.getBoundingClientRect().toJSON());
    const running = geometry();
    await expect(running).toHaveLength(3);
    await press(canvasElement, 'Finish dispatch');
    await c.findByRole('button', { name: 'Undo' });
    await expect(geometry()).toEqual(running);
    await press(canvasElement, 'Undo');
    await c.findByText('Undone');
    await expect(geometry()).toEqual(running);
  },
};
