'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack } from '../layout/Layout';
import { ProgressBar } from '../overlays';

export default { title: 'Components/ProgressBar', component: ProgressBar } satisfies Meta<typeof ProgressBar>;
type Story = StoryObj<typeof ProgressBar>;

function WorkflowExample() {
  const [updated, setUpdated] = useState(false);
  return (
    <Stack align="start">
      <ProgressBar label="Attachments" value={updated ? 75 : 50} style={{ inlineSize: '16rem' }} />
      <Button onPress={() => setUpdated(!updated)}><StableLabel alternate={updated ? 'Add file' : 'Remove file'}>{updated ? 'Remove file' : 'Add file'}</StableLabel></Button>
    </Stack>
  );
}

export const Default: Story = { args: { label: 'Uploading plans', value: 62 } };
export const States: Story = {
  render: () => (
    <Stack gap="lg" style={{ inlineSize: 'min(21rem, 100%)' }}>
      <ProgressBar label="Queued" value={0} />
      <ProgressBar label="Uploading plans" value={62} />
      <ProgressBar label="Indexing" isIndeterminate />
      <ProgressBar label="Photos" value={100} />
      <ProgressBar label="Syncing changes" value={50} showValue={false} />
    </Stack>
  ),
};

/**
 * Two ways for a bar of unknown length to move. `sweep` (the default) glides
 * from end to end and back; `pass` runs through and leaves at the end, which
 * suits work that comes in batches. Both glide in every kit, machine kits
 * at a calmer pace; with reduced motion both breathe in place.
 */
export const IndeterminateStyles: Story = {
  render: () => (
    <Stack gap="lg" style={{ inlineSize: 'min(21rem, 100%)' }}>
      <ProgressBar label="Indexing 1,284 documents" isIndeterminate indeterminateStyle="sweep" />
      <ProgressBar label="Receiving telemetry" isIndeterminate indeterminateStyle="pass" />
    </Stack>
  ),
};

/** A second amount on the same scale, outlined, with its own words. */
export const Secondary: Story = {
  render: () => (
    <Stack gap="lg" style={{ inlineSize: 'min(21rem, 100%)' }}>
      <ProgressBar label="Storage" value={48} secondary={{ value: 72, label: '72% with reserved space' }} />
      <ProgressBar label="Seats" value={0} secondary={{ value: 30, label: '30% on hold' }} />
      <ProgressBar label="Budget" value={100} secondary={{ value: 100, label: 'All of it approved' }} />
    </Stack>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await expect(within(canvasElement).getByRole('progressbar', { name: 'Storage' })).toHaveAttribute('aria-valuetext', '48%, 72% with reserved space');
  },
};

export const Workflow: Story = { render: () => <WorkflowExample /> };

export const Keyboard: Story = {
  ...Workflow,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Add file' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('progressbar', { name: 'Attachments' })).toHaveAttribute('aria-valuenow', '75');
    await expect(button).toHaveFocus();
  },
};
