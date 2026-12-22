'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Accordion, Disclosure } from '../overlays';

export default { title: 'Components/Accordion', component: Accordion } satisfies Meta<typeof Accordion>;
type Story = StoryObj<typeof Accordion>;

function Shipping({ multiple }: { multiple?: boolean }) {
  return (
    <Accordion allowsMultipleExpanded={multiple} defaultExpandedKeys={multiple ? ['ship', 'collect'] : ['ship']}
      style={{ maxInlineSize: '26rem' }}>
      <Disclosure id="ship" title="When will my order ship?">Orders placed before noon leave the same working day.</Disclosure>
      <Disclosure id="collect" title="Can I collect it?">Choose pickup at checkout. We’ll email when it’s ready.</Disclosure>
      <Disclosure id="overseas" title="International delivery" isDisabled>Currently unavailable.</Disclosure>
    </Accordion>
  );
}

export const Default: Story = { render: () => <Shipping /> };
export const Multiple: Story = { render: () => <Shipping multiple /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const first = canvas.getByRole('button', { name: 'When will my order ship?' });
    const group = canvasElement.querySelector('.able-Accordion')!;
    const measure = () => {
      const { x, width } = group.getBoundingClientRect();
      return [x, width];
    };
    const expanded = measure();
    await userEvent.tab();
    await expect(first).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const panel = group.querySelector('.able-Disclosure-panel')!;
    await Promise.all(panel.getAnimations().map(animation => animation.finished));
    await expect(panel).toHaveAttribute('hidden');
    await expect(measure()).toEqual(expanded);
    await userEvent.tab();
    const next = canvas.getByRole('button', { name: 'Can I collect it?' });
    await expect(next).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(next).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveAttribute('aria-expanded', 'false');
    await expect(measure()).toEqual(expanded);
  },
};
