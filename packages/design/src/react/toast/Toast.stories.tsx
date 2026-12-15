'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Toast, ToastQueue } from '../overlays';

export default { title: 'Components/Toast', component: Toast } satisfies Meta<typeof Toast>;
type Story = StoryObj<typeof Toast>;

function Archive({ multiple }: { multiple?: boolean }) {
  const [queue] = useState(() => new ToastQueue(2));
  const [archived, setArchived] = useState(false);
  return (
    <>
      <Button onPress={() => {
        setArchived(true);
        queue.add({ title: 'Project archived', status: 'success', action: { label: 'Undo', onPress: () => setArchived(false) } });
        if (multiple) {
          queue.add({ title: 'Sync paused', status: 'warning', description: 'Waiting for a connection.' });
          queue.add({ title: 'Offline copy saved', status: 'info' });
        }
      }}><StableLabel alternate={archived ? 'Archive' : 'Archived'}>{archived ? 'Archived' : 'Archive'}</StableLabel></Button>
      <Toast queue={queue} />
    </>
  );
}

export const Default: Story = { render: () => <Archive /> };
export const Queue: Story = { render: () => <Archive multiple /> };

export const KeyboardQueue: Story = {
  ...Queue,
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const page = within(document.body);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const first = await page.findByRole('alertdialog', { name: 'Offline copy saved' });
    await expect(page.getAllByRole('alertdialog')).toHaveLength(2);
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await userEvent.tab();
    await expect(within(first).getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await page.findByRole('alertdialog', { name: 'Project archived' });
    await expect(page.getAllByRole('alertdialog')).toHaveLength(2);
    await expect(first).not.toBeInTheDocument();
  },
};

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Archive' });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const notice = await within(document.body).findByRole('alertdialog', { name: 'Project archived' });
    await waitFor(() => expect(within(notice).getByRole('alert')).toBeVisible());
    await expect(trigger).toHaveFocus();
    await userEvent.tab();
    await expect(notice).toHaveFocus();
    await userEvent.tab();
    await expect(within(notice).getByRole('button', { name: 'Undo' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(trigger).toHaveFocus());
    await expect(trigger).toHaveTextContent('Archive');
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
