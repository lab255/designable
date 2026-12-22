'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { Button } from '../button/Button';
import { TextField } from '../field/TextField';
import { AlertDialog, DialogTrigger } from '../overlays';

export default { title: 'Components/AlertDialog', component: AlertDialog } satisfies Meta<typeof AlertDialog>;
type Story = StoryObj<typeof AlertDialog>;

export const Default: Story = {
  render: () => (
    <DialogTrigger>
      <Button tone="danger">Delete draft</Button>
      <AlertDialog title="Delete this draft?" description="The unpublished changes to North Pier will be lost."
        actions={[{ role: 'cancel', label: 'Cancel' }, { role: 'destructive', label: 'Delete' }]} />
    </DialogTrigger>
  ),
};

export const SafeFallback: Story = {
  render: () => (
    <DialogTrigger>
      <Button>Discard changes</Button>
      <AlertDialog title="Discard changes?" description="You can keep editing by closing this window."
        actions={[{ role: 'destructive', label: 'Discard' }]} />
    </DialogTrigger>
  ),
};

export const Keyboard: Story = {
  ...Default,
  decorators: [(Story) => <div style={{ display: 'grid', justifyItems: 'start' }}><Story /><span data-after-trigger="" aria-hidden="true" /></div>],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Delete draft' });
    // A new line can move the following content without changing the viewport.
    const after = canvasElement.querySelector('[data-after-trigger]')!;
    const measure = () => {
      const { x, y, width, height } = trigger.getBoundingClientRect();
      return [after.getBoundingClientRect().top, x, y, width, height];
    };
    const closed = measure();
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const dialog = await within(document.body).findByRole('alertdialog', { name: 'Delete this draft?' });
    await expect(dialog).toHaveAccessibleDescription('The unpublished changes to North Pier will be lost.');
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    await expect(measure()).toEqual(closed);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(measure()).toEqual(closed);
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

/** A destructive request can fail. Cancel wins even when a field requests focus. */
export const FailedDelete: Story = {
  render: () => (
    <DialogTrigger>
      <Button tone="danger">Delete project</Button>
      <AlertDialog title="Delete North Pier?" description="This removes the project and its drawings for everyone."
        strings={{ failed: 'Project locked. Ask the owner to unlock it.' }}
        actions={[
          { role: 'cancel', label: 'Cancel' },
          { role: 'destructive', label: 'Delete', onPress: async () => false },
        ]}>
        <TextField label="Reason for deletion" defaultValue="Duplicate project" autoFocus />
      </AlertDialog>
    </DialogTrigger>
  ),
  parameters: { layout: 'fullscreen' },
  decorators: [Story => <div style={{ display: 'grid', placeItems: 'center', minBlockSize: '100dvh' }}><Story /></div>],
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const dialog = await within(document.body).findByRole('alertdialog', { name: 'Delete North Pier?' });
    await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus());
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(await within(dialog).findByRole('alert')).toHaveTextContent('Project locked.');
    await expect(within(dialog).getByRole('button', { name: 'Delete' })).toHaveFocus();
  },
};
