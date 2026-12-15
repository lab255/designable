'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Breadcrumbs, Breadcrumb, Link } from '../overlays';

export default { title: 'Components/Breadcrumbs', component: Breadcrumbs } satisfies Meta<typeof Breadcrumbs>;
type Story = StoryObj<typeof Breadcrumbs>;

function Trail({ disabled }: { disabled?: boolean }) {
  return (
    <Breadcrumbs aria-label="Project path" isDisabled={disabled}>
      <Breadcrumb><Link href="#projects">Projects</Link></Breadcrumb>
      <Breadcrumb><Link href="#pier">North Pier</Link></Breadcrumb>
      <Breadcrumb><Link>Lighting</Link></Breadcrumb>
    </Breadcrumbs>
  );
}

export const Default: Story = { render: () => <Trail /> };
export const Disabled: Story = { render: () => <Trail disabled /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await canvas.findAllByRole('link');
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Projects' })).toHaveFocus();
    await canvas.findAllByRole('link');
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'North Pier' })).toHaveFocus();
    await expect(canvas.getByText('Lighting')).toHaveAttribute('aria-current', 'page');
  },
};
