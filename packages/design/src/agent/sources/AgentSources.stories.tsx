'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, Stack } from '../../react';
import { AgentMessage, AgentSources, AgentTarget } from '../index';
import { Conversation, record } from '../thread/__fixtures__/Conversation';

export default { title: 'Agent/AgentSources', component: AgentSources };
export const Default: StoryObj = {
  render: () => <Conversation><Stack gap="xl">
    <AgentTarget id={record.target} label={record.title}><Button>{record.title}</Button></AgentTarget>
    <AgentMessage role="agent" time="10:24" text="The order [1] missed the cutoff in the carrier’s terms [2]." sources={[
      record, { id: '2', kind: 'document', title: 'Carrier terms', href: 'https://example.org/terms' },
      { id: '3', kind: 'chart', title: 'Arrivals', detail: '14:00–14:30', target: record.target },
      { id: '4', kind: 'external', title: 'Port timetable', href: 'https://example.org/timetable' },
    ]} />
  </Stack></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    c.getByRole('button', { name: /^Source 1/ }).focus();
    await userEvent.keyboard('{Enter}');
    const order = c.getByRole('button', { name: record.title });
    await waitFor(() => expect(globals.purpose === 'machine' ? order.closest('[data-agent-target]') : order).toHaveFocus());
  },
};
