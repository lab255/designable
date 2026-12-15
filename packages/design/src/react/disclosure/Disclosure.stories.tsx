'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Disclosure, Link } from '../overlays';

export default { title: 'Components/Disclosure', component: Disclosure } satisfies Meta<typeof Disclosure>;
type Story = StoryObj<typeof Disclosure>;

function Details({ open, disabled }: { open?: boolean; disabled?: boolean }) {
  return (
    <Disclosure title="Return policy" defaultExpanded={open} isDisabled={disabled} style={{ maxInlineSize: '24rem' }}>
      Return unused items within 30 days.<br /><Link href="#returns" style={{ display: 'inline-block' }}>Start a return</Link>
    </Disclosure>
  );
}

export const Default: Story = { render: () => <Details /> };
export const Expanded: Story = { render: () => <Details open /> };
export const Disabled: Story = { render: () => <Details disabled /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Return policy' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Start a return' })).toHaveFocus();
  },
};
