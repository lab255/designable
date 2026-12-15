'use client';
import { Icon, Button, Stack, OfflineNotice, ErrorState, PermissionState } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/PageState', component: ErrorState };
export const Default = {
  render: () => (
    <Stack gap="lg">
      <OfflineNotice age="5 minutes ago" action={<Button>Reconnect</Button>} />
      <ErrorState
        title="Orders unavailable"
        action={
          <Button variant="solid" iconStart={<Icon name="retry" />}>
            Try again
          </Button>
        }
      >
        Network timeout. Your changes are safe.
      </ErrorState>
      <PermissionState title="Invoices hidden">Ask your billing administrator for access.</PermissionState>
    </Stack>
  ),
};

export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await expect(within(canvasElement).getByRole('button', { name: 'Reconnect' })).toHaveFocus();
    await userEvent.tab();
    const retry = within(canvasElement).getByRole('button', { name: 'Try again' });
    await expect(retry).toHaveFocus();
    await expect(getComputedStyle(retry.querySelector('svg')!).color).toBe(getComputedStyle(retry).color);
  },
};
