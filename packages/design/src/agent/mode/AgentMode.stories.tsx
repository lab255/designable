'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AgentComposer, AgentModeSwitch, AgentPermissions } from '../index';
import { press, Review } from '../thread/__fixtures__/Review';

export default { title: 'Agent/AgentMode', component: AgentModeSwitch };
export const Default: StoryObj = {
  render: () => <Review frame={1}><AgentModeSwitch /></Review>,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    await press(canvasElement, 'Assist');
    const body = within(document.body);
    const auto = await body.findByRole('menuitemradio', { name: /Auto/ });
    auto.focus();
    await userEvent.keyboard('{Enter}');
    const dialog = within(await body.findByRole('alertdialog'));
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Cancel' })).toHaveFocus());
  },
};
export const Wide: StoryObj = { render: () => <Review frame={1} wide><AgentComposer input="text" /></Review> };
export const Permissions: StoryObj = { render: () => <Review script={[
  { type: 'call.start', id: 'rates', tool: 'Sailings', executes: 'remote', source: { kind: 'mcp', server: 'Carrier rates' } },
  { type: 'call.result', id: 'rates', output: 'Looked up 3 sailings' },
]}><AgentPermissions /></Review> };
export const Grant: StoryObj = {
  render: () => <Review />,
  play: async ({ globals, canvasElement }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    await press(canvasElement, 'Approval options');
    const body = within(document.body);
    (await body.findByRole('menuitem', { name: /Always allow/ })).focus();
    await userEvent.keyboard('{Enter}');
    await press(canvasElement, 'Conversation options');
    (await body.findByRole('menuitem', { name: 'Permissions' })).focus();
    await userEvent.keyboard('{Enter}');
    await press(document.body, 'Revoke');
    await waitFor(() => expect(body.queryByRole('button', { name: 'Revoke' })).toBeNull());
  },
};
