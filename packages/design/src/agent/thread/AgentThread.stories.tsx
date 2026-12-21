'use client';

import { useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../../react';
import { AgentThread, type AgentMessage } from '../index';
import { group, press, Review, timeline } from './__fixtures__/Review';
import { Conversation } from './__fixtures__/Conversation';

export default { title: 'Agent/AgentThread', component: AgentThread };
const style = { blockSize: '25rem' };
const turns = (['notice', 'user', 'notice', 'agent', 'notice'] as const).map((role, i): AgentMessage => ({
  id: String(i), runId: '1', sessionId: 'assistant', role, status: 'complete', time: 37440000 + i * 60000,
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
      await expect(earlier).toHaveAttribute('aria-expanded', 'true');
      // The disclosure opens at scrollTop zero, without a scroll event.
      await c.findByRole('button', { name: 'Jump to latest' });
      await expect(scroll.scrollTop).toBe(0);
      await Promise.allSettled(scroll.getAnimations({ subtree: true }).map(a => a.finished));
      await press(canvasElement, 'Jump to latest');
      await waitFor(() => expect(scroll.scrollTop).toBeGreaterThan(0));
    }
    scroll.focus();
    scroll.scrollTop = 0;
    (await c.findByRole('button', { name: 'Jump to latest' })).focus();
    await userEvent.keyboard('{Enter}');
    await expect(scroll).toHaveFocus();
    await waitFor(() => expect(scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight).toBeLessThanOrEqual(1));
    await expect(c.queryByRole('button', { name: 'Jump to latest' })).toBeNull();
  },
};
export const RightToLeft: StoryObj = {
  render: () => <Conversation><AgentThread dir="rtl" messages={[
    { ...turns[1]!, text: 'متى يغادر الطلب؟' }, { ...turns[3]!, text: 'موعد الاستلام الساعة ١٤:٠٠.' },
  ]} /></Conversation>, play: keyboard,
};

export const CutOff: StoryObj = { render: () => <Review script={[
  { type: 'text', delta: 'The earliest sailing is' }, { type: 'turn.end', reason: 'cut_off' },
  { type: 'text', delta: 'tomorrow at 14:00.' },
]} /> };
export const Declined: StoryObj = { render: () => <Review script={[{ type: 'turn.end', reason: 'declined' }]} /> };
export const RunSummary: StoryObj = {
  render: () => <Review auto batch={group(3)} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const trigger = () => canvasElement.querySelector('.able-AgentCall-line .able-Disclosure-trigger')!.getBoundingClientRect().toJSON();
    await within(canvasElement).findByRole('button', { name: 'Undo all' });
    const before = trigger();
    await press(canvasElement, 'Undo all');
    await within(canvasElement).findByText('3 undone');
    await expect(trigger()).toEqual(before);
  },
};

function Welcome() {
  const [sent, setSent] = useState(false);
  const notices = Array.from({ length: 12 }, (_, i) => ({ ...turns[0]!, id: 'notice-' + i, text: 'Checked MP-' + (58231 + i) }));
  return <Conversation>
    <Button onPress={() => setSent(true)}>Send request</Button>
    <AgentThread style={style} messages={sent ? [...notices, turns[1]!] : notices} emptyState="How can I help with dispatch?" />
  </Conversation>;
}

async function readingPosition(root: HTMLElement, advance: string) {
  const viewport = root.querySelector<HTMLElement>('.able-AgentThread-scroll')!;
  await waitFor(() => expect(viewport.scrollHeight).toBeGreaterThan(viewport.clientHeight));
  viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
  await within(root).findByRole('button', { name: 'Jump to latest' });
  const entry = Array.from(viewport.querySelectorAll<HTMLElement>('.able-AgentThread-entry:not(:empty)'))
    .find(el => el.getBoundingClientRect().top >= viewport.getBoundingClientRect().top)!;
  const position = () => entry.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
  const before = position();
  await press(root, advance);
  await new Promise(requestAnimationFrame);
  await expect(within(root).queryByText('How can I help with dispatch?')).toBeNull();
  await expect(entry.isConnected).toBe(true);
  await expect(Math.abs(position() - before)).toBeLessThanOrEqual(1);
  await press(root, 'Jump to latest');
  await waitFor(() => expect(viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight).toBeLessThanOrEqual(1));
}

export const ReadingNotices: StoryObj = {
  render: () => <Welcome />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    await readingPosition(canvasElement, 'Send request');
  },
};

export const ReadingRun: StoryObj = {
  render: () => <Review auto clock script={[...group(8).flatMap((item, i) => [
    { type: 'note' as const, text: 'Checking stock for MP-' + (58214 + i) + '…' }, ...timeline([item]).slice(1),
  ]), { wait: 1000 }]}>
    <AgentThread style={style} />
  </Review>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: /Moved MP-58221/ });
    await readingPosition(canvasElement, 'Finish run');
    await c.findByRole('button', { name: 'Undo all' });
  },
};
