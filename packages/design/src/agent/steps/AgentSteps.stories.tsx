'use client';

import { useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { Stack } from '../../react';
import { AgentSteps, type AgentStep } from '../index';
import { Conversation } from '../thread/__fixtures__/Conversation';

export default { title: 'Agent/AgentSteps', component: AgentSteps };
const done: AgentStep = { id: 'read', label: 'Read orders', status: 'done', detail: '214 orders read', durationMs: 2000 };
const check: AgentStep = { id: 'check', label: 'Check stock', status: 'running' };
function Steps() {
  const [retry, setRetry] = useState(false);
  return <Conversation><Stack>
    <AgentSteps steps={[done, check, { id: 'plan', label: 'Plan dispatch', status: 'planned' }]} />
    <AgentSteps steps={[done, { ...check, status: 'done', durationMs: 10000 }]} />
    <AgentSteps steps={[done, { ...check, status: retry ? 'running' : 'failed' }]} onRetry={() => setRetry(true)} />
    <AgentSteps steps={[done, check]} status="stopped" />
    <AgentSteps steps={[{ ...check, status: 'skipped' }, { ...done, status: 'waiting', label: 'Choose a depot' }]} />
  </Stack></Conversation>;
}
export const Default: StoryObj = {
  render: () => <Steps />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const buttons = c.getAllByRole('button', { name: /Failed|How did/ });
    (buttons[2] ?? buttons[0])!.focus();
    await userEvent.keyboard('{Enter}');
    (await c.findByRole('button', { name: 'Retry' })).focus();
    await userEvent.keyboard('{Enter}');
  },
};
