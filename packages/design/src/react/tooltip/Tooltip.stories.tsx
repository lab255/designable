'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Tooltip, TooltipTrigger } from '../overlays';

export default { title: 'Components/Tooltip', component: Tooltip } satisfies Meta<typeof Tooltip>;
type Story = StoryObj<typeof Tooltip>;

function Hint({ below }: { below?: boolean }) {
  return (
    <TooltipTrigger>
      <Button aria-label="Settings" iconOnly><Icon name="settings" /></Button>
      <Tooltip placement={below ? 'bottom' : 'top'}>Manage project access</Tooltip>
    </TooltipTrigger>
  );
}

export const Default: Story = { render: () => <Hint /> };
export const Below: Story = { render: () => <Hint below /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Settings' });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await within(document.body).findByRole('tooltip');
    await expect(trigger).toHaveAccessibleDescription('Manage project access');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(document.body).queryByRole('tooltip')).toBeNull());
    await expect(trigger).toHaveFocus();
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
  },
};
