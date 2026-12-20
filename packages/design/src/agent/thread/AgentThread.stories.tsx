'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AgentThread, type AgentMessage } from '../index';
import { Conversation } from './__fixtures__/Conversation';

export default { title: 'Agent/AgentThread', component: AgentThread };
const style = { blockSize: '25rem' };
const turns = (['notice', 'user', 'step', 'agent', 'error'] as const).map((role, i): AgentMessage => ({
  id: String(i), runId: '1', role, status: 'complete', time: 37440000 + i * 60000,
  text: ['Conversation started on Orders.', 'Is MP-58231 ready?', 'Read the picking list.',
    'Two crates are on the **loading bay**.', 'I couldn’t check the carrier.'][i]!,
}));
const keyboard: StoryObj['play'] = async ({ canvasElement, globals }) => {
  if (globals.kits === 'all') return;
  const c = within(canvasElement);
  const scroll = within(c.getByRole('region', { name: 'Conversation' })).getByRole('group', { name: '' });
  scroll.focus();
  await userEvent.keyboard('{End}');
  await expect(scroll).toHaveFocus();
};
export const Default: StoryObj = {
  render: () => <Conversation><AgentThread messages={turns} /></Conversation>, play: keyboard,
};
export const Streaming: StoryObj = {
  render: () => <Conversation initial="working" clock><AgentThread style={style} /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const reply = await c.findByRole('article', { name: /Assistant/ });
    await expect(reply).toHaveAttribute('aria-busy', 'true');
    c.getByRole('button', { name: 'Finish reading' }).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(reply).toHaveAttribute('aria-busy', 'false'));
    await c.findByText('All three are in stock.');
  },
};
export const Stopped: StoryObj = {
  render: () => <Conversation><AgentThread messages={[turns[1]!, { ...turns[3]!, status: 'stopped' }]} /></Conversation>, play: keyboard,
};
export const Failed: StoryObj = {
  render: () => <Conversation initial="failed"><AgentThread /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    (await c.findByRole('button', { name: 'Retry' })).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvasElement.querySelectorAll('article')).toHaveLength(4));
  },
};
export const Queued: StoryObj = {
  render: () => <Conversation initial="queued"><AgentThread style={style} /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    (await c.findByRole('button', { name: 'Cancel' })).focus();
    await userEvent.keyboard('{Enter}');
    await expect(c.queryByText('Next?')).toBeNull();
  },
};
export const LongConversation: StoryObj = {
  render: () => <Conversation><AgentThread style={style} messages={Array.from({ length: 24 }, (_, i) => ({
    ...turns[i % 2 ? 3 : 1]!, id: String(i), runId: String(Math.floor(i / 2)),
    text: i % 2 ? 'The carrier collected it at 14:00.' : 'Where is MP-' + (58231 + i) + '?',
  }))} /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const scroll = within(c.getByRole('region', { name: 'Conversation' })).getByRole('group', { name: '' });
    const earlier = c.queryByRole('button', { name: 'Earlier' });
    if (earlier) {
      earlier.focus();
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(scroll.scrollHeight).toBeGreaterThan(scroll.clientHeight));
    }
    scroll.focus();
    scroll.scrollTop = 0;
    (await c.findByRole('button', { name: 'Jump to latest' })).focus();
    await userEvent.keyboard('{Enter}');
    await expect(scroll).toHaveFocus();
    await expect(scroll.scrollTop).toBeGreaterThan(0);
  },
};
export const RightToLeft: StoryObj = {
  render: () => <Conversation><AgentThread dir="rtl" messages={[
    { ...turns[1]!, text: 'متى يغادر الطلب؟' }, { ...turns[3]!, text: 'موعد الاستلام الساعة ١٤:٠٠.' },
  ]} /></Conversation>, play: keyboard,
};
