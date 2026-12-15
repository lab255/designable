'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack, Inline } from '../layout/Layout';
import { Avatar } from '../overlays';

export default { title: 'Components/Avatar', component: Avatar } satisfies Meta<typeof Avatar>;
type Story = StoryObj<typeof Avatar>;

const mark = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path style="color-scheme:light dark;fill:CanvasText" d="M-8 40L12 5l12 21 7-12 15 26Z"/></svg>',
);

function WorkflowExample() {
  const [updated, setUpdated] = useState(false);
  return (
    <Stack align="start">
      <Avatar name={updated ? 'June Park' : 'Kai Chen'} />
      <Button onPress={() => setUpdated(!updated)}>Switch account</Button>
    </Stack>
  );
}

export const Default: Story = { args: { name: 'Kai Chen' } };
export const Sizes: Story = {
  render: () => (
    <Inline>
      <Avatar size="small" name="Luz Santana" />
      <Avatar name="李 佳" />
      <Avatar name="Morgan Lee" size="large" />
    </Inline>
  ),
};
export const Image: Story = { args: { name: 'North Pier', src: mark } };
export const FailedImage: Story = { args: { name: 'June Park', src: 'data:image/png;base64,AA==' } };

export const Workflow: Story = { render: () => <WorkflowExample /> };

export const Keyboard: Story = {
  ...Workflow,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    const button = canvas.getByRole('button', { name: 'Switch account' });
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('img', { name: 'June Park' })).toBeVisible();
    await expect(button).toHaveFocus();
  },
};
