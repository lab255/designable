'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { Button } from '../button/Button';
import { Switch } from '../switch/Switch';
import { Sheet, DialogTrigger } from '../overlays';

export default { title: 'Components/Sheet', component: Sheet } satisfies Meta<typeof Sheet>;
type Story = StoryObj<typeof Sheet>;

function Preferences({ edge }: { edge?: 'start' | 'bottom' }) {
  return (
    <DialogTrigger>
      <Button>Notifications</Button>
      <Sheet title="Notifications" edge={edge} description="Choose which updates reach your inbox.">
        <Switch defaultSelected>Mentions</Switch>
        <Switch>Weekly summary</Switch>
      </Sheet>
    </DialogTrigger>
  );
}

export const Default: Story = { render: () => <Preferences /> };
export const Start: Story = { render: () => <Preferences edge="start" /> };
export const Bottom: Story = { render: () => <Preferences edge="bottom" /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Notifications' });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const panel = await within(document.body).findByRole('dialog', { name: 'Notifications' });
    await waitFor(() => expect(panel.contains(document.activeElement)).toBe(true));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
  },
};

/** Open at keyboard focus for inspecting the floating surface in one kit. */
export const Open: Story = {
  ...Default,
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen' },
  decorators: [Story => <div style={{ display: 'grid', placeItems: 'center', minBlockSize: '100dvh' }}><Story /></div>],
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
  },
};
