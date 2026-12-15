'use client';
import { SplitPane, Surface, Heading, Text } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/SplitPane', component: SplitPane };
export const Default = {
  render: (_args: unknown, { globals }: { globals: Record<string, unknown> }) => (
    <SplitPane
      style={{ inlineSize: globals.kits === 'all' ? '100%' : 'min(60rem, 80vw)', maxInlineSize: '100%' }}
      label="Inbox"
      primary={<Surface>Pickup requested</Surface>}
    >
      <Heading>Pickup requested</Heading>
      <Text>Can the driver collect after three?</Text>
    </SplitPane>
  ),
};
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    const separator = within(canvasElement).queryByRole('separator', { name: 'Inbox' });
    if (!separator) return;
    await userEvent.tab();
    await expect(separator).toHaveFocus();
    await userEvent.keyboard('{End}{ArrowLeft}');
    await expect(separator).toHaveAttribute('aria-valuenow', '78');
  },
};
