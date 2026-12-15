'use client';
import { Button, Timeline } from '../index';
import { events } from '../patterns/Workspace';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/Timeline', component: Timeline };
export const Default = {
  render: () => (
    <Timeline events={events.map((e, i) => (i ? e : { ...e, detail: <Button>View pickup</Button> }))} />
  ),
};

export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('button', { name: 'View pickup' })).toHaveFocus();
  },
};
