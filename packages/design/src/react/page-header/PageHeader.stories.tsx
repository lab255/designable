'use client';

import { StableLabel } from '../layout/StableLabel';
import { useState } from 'react';
import { Button, PageHeader, Badge } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/PageHeader', component: PageHeader };
function Receipt() {
  const [sent, set] = useState(false);
  return (
    <PageHeader
      title="Order #4218"
      meta={<span role="status"><StableLabel alternate={sent ? '7 May · North Pier' : 'Receipt sent'}>{sent ? 'Receipt sent' : '7 May · North Pier'}</StableLabel></span>}
      status={<Badge tone="success">Delivered</Badge>}
      actions={
        <Button variant="solid" onPress={() => set(true)}>
          Send receipt
        </Button>
      }
    />
  );
}
export const Default = { render: () => <Receipt /> };
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('button', { name: 'Send receipt' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(within(canvasElement).getByRole('status')).toHaveTextContent('Receipt sent');
  },
};
