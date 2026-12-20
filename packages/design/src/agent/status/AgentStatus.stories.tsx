'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../../react';
import { AgentStatus } from '../index';
import { Conversation } from '../thread/__fixtures__/Conversation';

export default { title: 'Agent/AgentStatus', component: AgentStatus };
export const Default: StoryObj = {
  render: () => <Conversation initial="working"><AgentStatus showStop /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const stop = await within(canvasElement).findByRole('button', { name: 'Stop' });
    stop.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvasElement.querySelector('[data-state="stopped"]')).toBeTruthy());
  },
};
export const States: StoryObj = {
  render: () => <Conversation><Stack>
    {(['idle', 'thinking', 'working', 'waiting', 'done', 'stopped', 'failed', 'offline'] as const).map(status =>
      <AgentStatus key={status} run={{ id: status, status, steps: [{ type: 'step', label: 'Reading 214 orders…', status: 'running', id: 'read' }] }} />)}
  </Stack></Conversation>,
};
