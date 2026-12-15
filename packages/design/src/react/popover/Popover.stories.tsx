'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { Popover, PopoverTrigger, Link } from '../overlays';

export default { title: 'Components/Popover', component: Popover } satisfies Meta<typeof Popover>;
type Story = StoryObj<typeof Popover>;

function Details({ placement = 'bottom' }: { placement?: 'top' | 'bottom' }) {
  return (
    <PopoverTrigger>
      <Button iconEnd={<Icon name="chevron-down" />}>Delivery details</Button>
      <Popover placement={placement}>
        <Stack style={{ padding: 'var(--able-space-md)' }}>
          <Text role="headline">Arrives Thursday</Text>
          <Text tone="secondary">Signed delivery by 6 pm.</Text>
          <Link href="#tracking">Track parcel</Link>
        </Stack>
      </Popover>
    </PopoverTrigger>
  );
}

export const Default: Story = { render: () => <Details /> };
export const Above: Story = { render: () => <Details placement="top" /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Delivery details' });
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const panel = await within(document.body).findByRole('dialog', { name: 'Delivery details' });
    await waitFor(() => expect(panel).toHaveFocus());
    await userEvent.tab();
    await expect(within(panel).getByRole('link', { name: 'Track parcel' })).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(trigger).toHaveFocus());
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
    await userEvent.keyboard('{Enter}');
  },
};
