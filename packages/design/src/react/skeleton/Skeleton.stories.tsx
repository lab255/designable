'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack, Inline } from '../layout/Layout';
import { Skeleton } from '../overlays';

export default { title: 'Components/Skeleton', component: Skeleton } satisfies Meta<typeof Skeleton>;
type Story = StoryObj<typeof Skeleton>;

function WorkflowExample() {
  const [updated, setUpdated] = useState(false);
  return (
    <Stack align="start">
      <div role="status" aria-busy={!updated} style={{ inlineSize: '12rem', minBlockSize: '1lh' }}>{updated ? 'June Park' : <Skeleton />}</div>
      <Button onPress={() => setUpdated(!updated)}><StableLabel alternate={updated ? 'Show reviewer' : 'Reload reviewer'}>{updated ? 'Reload reviewer' : 'Show reviewer'}</StableLabel></Button>
    </Stack>
  );
}

export const Default: Story = { args: { style: { inlineSize: '12rem' } } };
export const Card: Story = {
  render: () => (
    <Stack aria-busy="true" style={{ inlineSize: 'min(20rem, 100%)' }}>
      <Skeleton variant="block" />
      <Inline wrap={false}>
        <Skeleton variant="avatar" />
        <Stack style={{ flex: 1 }}>
          <Skeleton />
          <Skeleton style={{ inlineSize: '66%' }} />
        </Stack>
      </Inline>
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
    const button = canvas.getByRole('button', { name: 'Show reviewer' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent('June Park');
    await expect(button).toHaveFocus();
  },
};
