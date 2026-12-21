'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { AgentLauncher, AgentPane } from '../index';
import { press, Review } from '../thread/__fixtures__/Review';

export default { title: 'Agent/AgentLauncher', component: AgentLauncher };
const launcher = <><AgentLauncher /><AgentPane placement="dock" defaultOpen={false} /></>;
const script = [{ type: 'note', text: 'Checking the sailing schedule…' }, { wait: 6000 }] as const;
export const Idle: StoryObj = { render: () => <Review frame={1}>{launcher}</Review> };
export const Working: StoryObj = {
  render: () => <Review script={script}>{launcher}</Review>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const summary = await within(canvasElement).findByText('Working…', { selector: '.able-AgentLauncher-summary' });
    await expect(summary).toHaveStyle({ textOverflow: 'ellipsis', overflow: 'hidden' });
    const launcher = within(canvasElement).getByRole('button', { name: 'Assistant' });
    await expect(launcher).toHaveAccessibleDescription('Working…');
  },
};
export const Paused: StoryObj = { render: () => <Review script={script} after="pause">{launcher}</Review> };
export const IconOnly: StoryObj = { render: () => <Review frame={1}><AgentLauncher iconOnly /><AgentPane defaultOpen={false} /></Review> };
export const NeedsYou: StoryObj = {
  render: () => <Review>{launcher}</Review>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await press(canvasElement, /^Assistant/);
    const row = await within(canvasElement).findByRole('row');
    await waitFor(() => expect(row).toHaveFocus());
  },
};
