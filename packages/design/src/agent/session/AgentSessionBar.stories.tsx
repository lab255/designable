'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { AgentSessionBar } from '../index';
import { press, Review } from '../thread/__fixtures__/Review';

export default { title: 'Agent/AgentSessionBar', component: AgentSessionBar };
export const Connected: StoryObj = {
  render: () => <Review external="connected" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const footer = () => canvasElement.querySelector('.able-AgentPane-foot')!.getBoundingClientRect().toJSON();
    const option = await c.findByRole('radio', { name: 'Assistant' });
    const local = footer();
    option.focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(c.getByRole('radio', { name: 'Claude Desktop' })).toBeChecked();
    await expect(footer()).toEqual(local);
    await press(canvasElement, 'Pause');
    await press(canvasElement, 'Resume');
    await press(canvasElement, 'Disconnect');
    await expect(c.queryByRole('radiogroup')).toBeNull();
    await expect(footer()).toEqual(local);
  },
};
export const Paused: StoryObj = { render: () => <Review external="paused" /> };
export const Waiting: StoryObj = {
  render: () => <Review external="waiting" />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: 'Deny' });
    const positions = () => ['Pause', 'Disconnect'].map(name => c.getByRole('button', { name }).getBoundingClientRect().toJSON());
    const before = positions();
    await press(canvasElement, 'Deny');
    await waitFor(() => expect(c.queryByRole('button', { name: 'Deny' })).toBeNull());
    await expect(positions()).toEqual(before);
  },
};
export const Expired: StoryObj = { render: () => <Review external="expired" /> };
export const Disconnected: StoryObj = { render: () => <Review external="disconnected" /> };
