'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { Link } from '../overlays';

export default { title: 'Components/Link', component: Link } satisfies Meta<typeof Link>;
type Story = StoryObj<typeof Link>;

export const Default: Story = { args: { href: '#invoice', children: 'Download invoice' } };

export const Tones: Story = {
  render: () => (
    <Stack align="start">
      <Text style={{ minBlockSize: 'var(--able-hit-target)', alignContent: 'center' }}>Review the <Link href="#terms">account terms</Link> before you continue.</Text>
      <Link tone="neutral" href="#history">Billing history</Link>
      <Link tone="danger" href="#close">Close account</Link>
      <Link isDisabled href="#export">Export in progress</Link>
    </Stack>
  ),
};

export const Keyboard: Story = {
  ...Tones,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'account terms' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Billing history' })).toHaveFocus();
  },
};
