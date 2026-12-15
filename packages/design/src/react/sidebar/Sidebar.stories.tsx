'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Sidebar, SidebarItem } from '../overlays';

export default { title: 'Components/Sidebar', component: Sidebar } satisfies Meta<typeof Sidebar>;
type Story = StoryObj<typeof Sidebar>;

export const Default: Story = {
  render: () => (
    <Sidebar strings={{ label: 'Workspace' }} style={{ inlineSize: 'var(--able-sidebar-width)' }}>
      <SidebarItem href="#projects" isCurrent><Icon name="menu" /> Projects</SidebarItem>
      <SidebarItem href="#search"><Icon name="search" /> Search</SidebarItem>
      <SidebarItem href="#settings"><Icon name="settings" /> Settings</SidebarItem>
      <SidebarItem isDisabled href="#people"><Icon name="users" /> Members</SidebarItem>
    </Sidebar>
  ),
};

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const links = within(canvas.getByRole('navigation', { name: 'Workspace' }));
    await userEvent.tab();
    await expect(links.getByRole('link', { name: 'Projects' })).toHaveFocus();
    await expect(links.getByRole('link', { name: 'Projects' })).toHaveAttribute('aria-current', 'page');
    await userEvent.tab();
    await expect(links.getByRole('link', { name: 'Search' })).toHaveFocus();
  },
};
