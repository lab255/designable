'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { StreamingText } from '../index';
import { Conversation } from '../thread/__fixtures__/Conversation';

export default { title: 'Agent/StreamingText', component: StreamingText };
export const Default: StoryObj = {
  render: () => <Conversation><StreamingText isStreaming onClickCapture={event => event.preventDefault()} text={'Read the [manifest](https://example.org) for **MP-58231**.\n\n1. Check the `port` field.\n2. Compare *arrival times*.\n\n```\nport = "Rotterdam"\n```\n\nChecking the next sailing…'} /></Conversation>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('link', { name: 'manifest' })).toHaveFocus();
  },
};
