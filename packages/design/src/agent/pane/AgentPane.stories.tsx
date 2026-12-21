'use client';

import { useRef } from 'react';
import { useLandmark } from 'react-aria/useLandmark';
import type { StoryObj } from '@storybook/react-vite';
import { group, press, Review } from '../thread/__fixtures__/Review';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, PaneLayout, SplitPane, Stack, Text } from '../../react';
import { AgentLauncher, AgentPane, AgentTarget } from '../index';
import { Conversation, context, prompts, record } from '../thread/__fixtures__/Conversation';

export default { title: 'Agent/AgentPane', component: AgentPane };
const height = { blockSize: '39rem' };
function Orders() {
  const node = useRef<HTMLDivElement>(null);
  const { landmarkProps } = useLandmark({ role: 'region', 'aria-label': 'Orders' }, node);
  return <div {...landmarkProps} ref={node} style={{ paddingBlockEnd: '5rem' }}>
    <Stack>
      <Text role="title3">Late orders</Text>
      <AgentTarget id={record.target} label={record.title}><Button>{record.title}</Button></AgentTarget>
    </Stack>
  </div>;
}
const menu: StoryObj['play'] = async ({ canvasElement, globals }) => {
  if (globals.kits === 'all') return;
  const button = within(canvasElement).getByRole('button', { name: 'Conversation options' });
  button.focus();
  await userEvent.keyboard('{Enter}');
  await within(document.body).findByRole('menuitem', { name: 'Permissions' });
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(button).toHaveFocus());
};

export const Default: StoryObj = {
  render: () => <Conversation initial="working"><div style={height}>
    <AgentPane placement="dock" defaultOpen prompts={prompts} composer={{ context }} />
  </div></Conversation>, play: menu,
};
export const Empty: StoryObj = {
  render: () => <Conversation><div style={height}><AgentPane placement="dock" defaultOpen prompts={prompts} /></div></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    c.getByRole('button', { name: prompts[0] }).focus();
    await userEvent.keyboard('{Enter}');
    await c.findByRole('article', { name: /You/ });
    await expect(c.getByRole('button', { name: 'Stop' })).toBeVisible();
  },
};
export const Docked: StoryObj = {
  render: () => <Conversation initial="reply" width="64rem">
    <SplitPane primary={<Orders />} label="Orders" defaultSize={56} storageKey="agent-demo-split" style={height}
      presets={[{ size: 67, label: 'One third for assistant' }, { size: 50, label: 'Equal space' }]}>
      <div style={height}><AgentPane placement="dock" defaultOpen shortcut composer={{ input: 'text' }} /></div>
    </SplitPane>
  </Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const order = c.getByRole('button', { name: record.title });
    const target = globals.purpose === 'machine' ? order.closest('[data-agent-target]') : order;
    const show = await c.findByRole('button', { name: /Show · Source/ });
    show.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(target).toHaveFocus());
    await userEvent.keyboard('{F6}');
    await waitFor(() => expect(show).toHaveFocus());
    await userEvent.keyboard('{Shift>}{F6}{/Shift}');
    await waitFor(() => expect(target).toHaveFocus());
  },
};
export const Workspace: StoryObj = {
  render: () => <Conversation width="64rem"><PaneLayout label="Dispatch" style={height}
    defaultLayout={{ type: 'split', orientation: 'horizontal', size: 55, id: 'workspace', children: [
      { id: 'main', type: 'group', panes: ['orders'] }, { id: 'detail', type: 'group', panes: ['assistant'] },
    ] }}
    panes={{ orders: { title: 'Orders', content: <Orders /> },
      assistant: { title: 'Assistant', content: <AgentPane placement="dock" defaultOpen prompts={prompts} /> } }} /></Conversation>,
  play: async args => {
    if (args.globals.kits === 'all') return;
    if (!within(args.canvasElement).queryByRole('complementary')) {
      within(args.canvasElement).getByRole('tab', { name: /Assistant/ }).focus();
      await userEvent.keyboard('{Enter}');
    }
    await menu(args);
  },
};
export const Sheet: StoryObj = {
  render: () => <Conversation initial="reply"><Orders /><div style={height}>
    <AgentLauncher /><AgentPane placement="sheet" composer={{ input: 'text' }} /></div></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const body = within(document.body);
    const launch = c.getByRole('button', { name: /^Assistant( ·|$)/ });
    launch.focus();
    await userEvent.keyboard('{Enter}');
    const field = await body.findByRole('textbox', { name: 'Message Assistant' });
    await waitFor(() => expect(field).toHaveFocus());
    if (globals.purpose === 'machine') return;
    await userEvent.keyboard('Keep this draft');
    (await body.findByRole('button', { name: /Show · Source/ })).focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(c.getByRole('button', { name: record.title })).toHaveFocus());
    c.getByRole('button', { name: 'Review' }).focus();
    await userEvent.keyboard('{Enter}');
    const reopened = await body.findByRole('textbox');
    await waitFor(() => expect(reopened).toHaveFocus());
    await expect(reopened).toHaveValue('Keep this draft');
    await userEvent.keyboard('{Enter}');
    await body.findByRole('button', { name: 'Stop' });
    await userEvent.keyboard('{Escape}');
    await body.findByText('Stopped', { selector: '.able-AgentMessage-note' });
    await expect(reopened).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(c.getByRole('button', { name: 'Assistant' })).toHaveFocus());
  },
};
export const Concierge: StoryObj = {
  render: () => <Conversation><div style={height}>
    <AgentLauncher /><AgentPane placement="concierge" prompts={['Which plan fits a team of 12?', 'Can we pay yearly?']} />
  </div></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    within(canvasElement).getByRole('button', { name: /^Assistant( ·|$)/ }).focus();
    await userEvent.keyboard('{Enter}');
    await within(document.body).findByRole('complementary', { name: 'Assistant' });
  },
};
export const Region: StoryObj = {
  render: () => <Conversation><div style={height}><AgentPane placement="region" defaultOpen
    composer={{ input: 'prompts' }} prompts={['Why is zone 3 running hot?', 'Show recent events']} /></div></Conversation>, play: menu,
};
export const Offline: StoryObj = {
  render: () => <Conversation initial="reply" offline><div style={height}>
    <AgentPane placement="dock" defaultOpen prompts={prompts} /></div></Conversation>, play: menu,
};
export const NoPermission: StoryObj = {
  render: () => <Conversation><div style={height}><AgentPane placement="dock" defaultOpen
    unavailable="The assistant can’t see Billing. Ask an admin to turn on access." /></div></Conversation>, play: menu,
};
export const Error: StoryObj = {
  render: () => <Conversation initial="failed"><div style={height}>
    <AgentPane placement="dock" defaultOpen prompts={prompts} /></div></Conversation>, play: menu,
};

export const Peek: StoryObj = {
  render: () => <Review batch={group(3)}><AgentLauncher /><AgentPane placement="sheet" /></Review>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    await press(canvasElement, /^Assistant/);
    await press(document.body, 'Back to console');
    await within(canvasElement).findByRole('button', { name: 'Approve 3' });
    await expect(within(canvasElement).queryByText('Check the next sailing.')).toBeNull();
  },
};
