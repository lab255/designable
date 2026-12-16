'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Disclosure, Link } from '../overlays';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';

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

/**
 * `chevronPosition="start"`: the trigger is shaped to its title and the chevron
 * leads, for a quiet toggle inside other content. The answer lines up under the title.
 */
export const ChevronStart: Story = {
  render: () => (
    <Stack gap="sm" style={{ inlineSize: '30rem', maxInlineSize: '100%' }}>
      <Text as="p" style={{ margin: 0 }}>Deliveries leave the North Pier depot at 07:00 and 13:00 on working days.</Text>
      <Disclosure title="Cut-off times" chevronPosition="start">
        Orders placed before 11:30 make the afternoon van. Anything later leaves the next working morning.
      </Disclosure>
      <Disclosure title="Public holidays" chevronPosition="start" defaultExpanded>
        No collections on bank holidays. Orders queue for the next working day.
      </Disclosure>
    </Stack>
  ),
};

/** Both placements together, so the end chevron's trailing alignment and the start chevron's fitted trigger can be compared. */
export const ChevronPositions: Story = {
  render: () => (
    <Stack gap="md" style={{ inlineSize: '26rem', maxInlineSize: '100%' }}>
      <Disclosure title="Return policy" chevronPosition="end">Return unused items within 30 days.</Disclosure>
      <Disclosure title="Return policy" chevronPosition="start">Return unused items within 30 days.</Disclosure>
    </Stack>
  ),
};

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

export const KeyboardChevronStart: Story = {
  ...ChevronStart,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'Cut-off times' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard(' ');
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByText(/before 11:30/)).toBeVisible();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Public holidays' })).toHaveFocus();
  },
};
