'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack, Inline } from '../layout/Layout';
import { Spinner } from '../overlays';

export default { title: 'Components/Spinner', component: Spinner } satisfies Meta<typeof Spinner>;
type Story = StoryObj<typeof Spinner>;

function WorkflowExample({ busy = true }) {
  const [updated, setUpdated] = useState(busy);
  return (
    <Stack align="start">
      <Inline style={{ visibility: updated ? undefined : 'hidden' }}><Spinner aria-label="Checking for updates" />Checking for updates…</Inline>
      <Button onPress={() => setUpdated(!updated)}><StableLabel alternate={updated ? 'Check for updates' : 'Cancel check'}>{updated ? 'Cancel check' : 'Check for updates'}</StableLabel></Button>
    </Stack>
  );
}

export const Default: Story = { args: { 'aria-label': 'Loading messages' } };
export const Sizes: Story = {
  render: () => <Inline gap="md"><Spinner /><Spinner size="regular" /><Spinner size="large" /></Inline>,
};

export const Workflow: Story = { render: () => <WorkflowExample /> };

export const Keyboard: Story = {
  render: () => <WorkflowExample busy={false} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Check for updates' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('progressbar', { name: 'Checking for updates' })).not.toHaveAttribute('aria-valuenow');
    await expect(button).toHaveFocus();
  },
};
