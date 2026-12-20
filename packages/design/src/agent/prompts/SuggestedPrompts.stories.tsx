'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { AgentStatus, SuggestedPrompts } from '../index';
import { Conversation, prompts } from '../thread/__fixtures__/Conversation';

export default { title: 'Agent/SuggestedPrompts', component: SuggestedPrompts };
export const Default: StoryObj = {
  render: () => <Conversation><SuggestedPrompts prompts={prompts} /><AgentStatus showStop /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    const first = c.getByRole('button', { name: prompts[0] });
    first.focus();
    await userEvent.keyboard('{Enter}');
    await c.findByRole('button', { name: 'Stop' });
    await expect(first).toHaveFocus();
  },
};
