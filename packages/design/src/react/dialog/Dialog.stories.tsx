'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { Button } from '../button/Button';
import { TextField } from '../field/TextField';
import { Dialog, DialogTrigger } from '../overlays';

export default { title: 'Components/Dialog', component: Dialog } satisfies Meta<typeof Dialog>;
type Story = StoryObj<typeof Dialog>;

export const Default: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Rename project</Button>
      <Dialog title="Rename project" description="This name is visible to everyone in the team."
        actions={[{ role: 'cancel', label: 'Cancel' }, { role: 'default', label: 'Save' }]}>
        <TextField label="Project name" defaultValue="North Pier" />
      </Dialog>
    </DialogTrigger>
  ),
};

export const ReadOnly: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Version details</Button>
      <Dialog title="Version 3.2">This release includes offline access.</Dialog>
    </DialogTrigger>
  ),
};

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Rename project' });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = await within(document.body).findByRole('dialog', { name: 'Rename project' });
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Save' })).toHaveFocus());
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
