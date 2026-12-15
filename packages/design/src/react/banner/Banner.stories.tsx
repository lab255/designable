'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack } from '../layout/Layout';
import { Banner } from '../overlays';

export default { title: 'Components/Banner', component: Banner } satisfies Meta<typeof Banner>;
type Story = StoryObj<typeof Banner>;

function WorkflowExample() {
  const [updated, setUpdated] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return <Button autoFocus onPress={() => setDismissed(false)}>Show connection status</Button>;
  return (
    <Banner tone={updated ? 'success' : 'warning'} title={updated ? 'Connected' : 'Offline'}
      onDismiss={() => setDismissed(true)}
      action={<Button size="small" onPress={() => setUpdated(!updated)}><StableLabel alternate={updated ? 'Reconnect' : 'Disconnect'}>{updated ? 'Disconnect' : 'Reconnect'}</StableLabel></Button>}>
      <StableLabel alternate={updated ? 'Edits will sync when you reconnect.' : 'All changes saved.'}>
        {updated ? 'All changes saved.' : 'Edits will sync when you reconnect.'}
      </StableLabel>
    </Banner>
  );
}

export const Default: Story = { args: { title: 'Maintenance scheduled', children: 'Exports pause at midnight.' } };
export const Tones: Story = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      <Banner>Updates are ready to install.</Banner>
      <Banner tone="success">All changes saved.</Banner>
      <Banner tone="warning" title="Storage almost full">Only 320 MB remain.</Banner>
      <Banner tone="danger" title="Upload failed">Reconnect and try again.</Banner>
    </Stack>
  ),
};

export const Workflow: Story = { render: () => <WorkflowExample /> };

export const Keyboard: Story = {
  ...Workflow,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Reconnect' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent('Connected');
    await expect(button).toHaveFocus();
  },
};
