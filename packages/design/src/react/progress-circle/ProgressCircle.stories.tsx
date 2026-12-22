'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack, Inline } from '../layout/Layout';
import { ProgressCircle } from '../overlays';

export default { title: 'Components/ProgressCircle', component: ProgressCircle } satisfies Meta<typeof ProgressCircle>;
type Story = StoryObj<typeof ProgressCircle>;

function WorkflowExample() {
  const [updated, setUpdated] = useState(false);
  return (
    <Stack align="start">
      <Inline style={{ fontVariantNumeric: 'tabular-nums' }}>
        <ProgressCircle aria-label="Review" value={updated ? 100 : 50} />
        {updated ? '2 of 2 reviewed' : '1 of 2 reviewed'}
      </Inline>
      <Button onPress={() => setUpdated(!updated)}><StableLabel alternate={updated ? 'Mark reviewed' : 'Reopen review'}>{updated ? 'Reopen review' : 'Mark reviewed'}</StableLabel></Button>
    </Stack>
  );
}

export const Default: Story = { args: { 'aria-label': 'Upload', value: 65 } };
export const States: Story = {
  render: () => (
    <Inline gap="md">
      <ProgressCircle aria-label="Queued" value={0} />
      <ProgressCircle aria-label="Uploading" value={65} />
      <ProgressCircle aria-label="Uploaded" value={100} />
      <ProgressCircle aria-label="Syncing" isIndeterminate />
    </Inline>
  ),
};

/**
 * Indeterminate, `spinnerVariant` draws it as a ring, dots or slashes; the
 * kit's `spinner` parameter decides when it is left out. A value is always a ring.
 */
export const IndeterminateVariants: Story = {
  render: () => (
    <Inline gap="md">
      <ProgressCircle aria-label="Syncing contacts" isIndeterminate spinnerVariant="ring" />
      <ProgressCircle aria-label="Syncing notes" isIndeterminate spinnerVariant="dots" />
      <ProgressCircle aria-label="Syncing files" isIndeterminate spinnerVariant="slashes" />
    </Inline>
  ),
};

export const Workflow: Story = { render: () => <WorkflowExample /> };

export const Keyboard: Story = {
  ...Workflow,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Mark reviewed' });
    const tick = canvas.getByRole('progressbar', { name: 'Review' }).querySelector('.able-ProgressCircle-tick');
    await expect(tick).not.toBeVisible();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('progressbar', { name: 'Review' })).toHaveAttribute('aria-valuenow', '100');
    await expect(tick).toBeVisible();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(tick).not.toBeVisible();
  },
};
