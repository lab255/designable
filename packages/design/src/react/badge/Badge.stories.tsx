'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack, Inline } from '../layout/Layout';
import { Badge } from '../overlays';

export default { title: 'Components/Badge', component: Badge } satisfies Meta<typeof Badge>;
type Story = StoryObj<typeof Badge>;

function WorkflowExample() {
  const [updated, setUpdated] = useState(false);
  return (
    <Stack align="start">
      <div role="status"><Badge style={{ minInlineSize: '10em' }} tone={updated ? 'success' : 'neutral'}>{updated ? 'Approved' : 'Draft'}</Badge></div>
      <Button onPress={() => setUpdated(true)}>Approve</Button>
    </Stack>
  );
}

export const Default: Story = { args: { children: 'Draft' } };
export const Tones: Story = {
  render: () => (
    <Stack align="start">
      <Inline><Badge>Draft</Badge><Badge tone="accent">New</Badge></Inline>
      <Inline><Badge tone="success">Online</Badge><Badge tone="info">Syncing</Badge></Inline>
      <Inline><Badge tone="warning">Delayed</Badge><Badge tone="danger">Failed</Badge></Inline>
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
    const button = canvas.getByRole('button', { name: 'Approve' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent('Approved');
    await expect(button).toHaveFocus();
  },
};
