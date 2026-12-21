'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { DesignProvider, useKit, useScheme } from '../provider/DesignProvider';
import { Menu, MenuHeader, MenuItem, MenuSection, MenuTrigger, Popover, SubmenuTrigger } from '../overlays';

export default { title: 'Components/Menu', component: Menu } satisfies Meta<typeof Menu>;
type Story = StoryObj<typeof Menu>;

export const Default: Story = {
  render: () => (
    <MenuTrigger>
      <Button iconEnd={<Icon name="chevron-down" />}>Document</Button>
      <Popover placement="bottom start">
        <Menu aria-label="Document actions">
          <MenuSection>
            <MenuHeader>File</MenuHeader>
            <MenuItem shortcut="⌘D" description="Make an editable copy">Duplicate</MenuItem>
            <SubmenuTrigger>
              <MenuItem>Export</MenuItem>
              <Popover>
                <Menu aria-label="Export format">
                  <MenuItem>PDF</MenuItem>
                  <MenuItem>Plain text</MenuItem>
                </Menu>
              </Popover>
            </SubmenuTrigger>
            <MenuItem isDisabled>Print</MenuItem>
          </MenuSection>
          <MenuSection aria-label="Manage">
            <MenuItem tone="danger">Move to trash</MenuItem>
          </MenuSection>
        </Menu>
      </Popover>
    </MenuTrigger>
  ),
};

export const Selection: Story = {
  render: () => (
    <MenuTrigger>
      <Button>Sort by</Button>
      <Popover>
        <Menu aria-label="Sort by" selectionMode="single" defaultSelectedKeys={['date']}>
          <MenuItem id="date">Last edited</MenuItem>
          <MenuItem id="name">Name</MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  ),
};

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Document' });
    const page = within(document.body);
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(page.getByRole('menuitem', { name: /^Duplicate Make an editable copy.*⌘D$/ })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await waitFor(() => expect(page.getByRole('menuitem', { name: 'PDF' })).toHaveFocus());
    await userEvent.keyboard('{ArrowLeft}');
    await waitFor(() => expect(page.getByRole('menuitem', { name: 'Export' })).toHaveFocus());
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
    await userEvent.keyboard('{ArrowDown}');
  },
};

export const OpenSelection: Story = { ...Open, ...Selection };

export const OpenMultiple: Story = {
  ...Open,
  render: () => (
    <MenuTrigger>
      <Button>Visible columns</Button>
      <Popover>
        <Menu aria-label="Visible columns" selectionMode="multiple" defaultSelectedKeys={['date', 'owner']}>
          <MenuItem id="date">Last edited</MenuItem>
          <MenuItem id="owner">Owner</MenuItem>
          <MenuItem id="status">Status</MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  ),
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    const page = within(document.body);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await page.findByRole('menu', { name: 'Visible columns' });
    await userEvent.keyboard('{End}');
    await waitFor(() => expect(page.getByRole('menuitemcheckbox', { name: 'Status' })).toHaveFocus());
    await expect(page.getAllByRole('menuitemcheckbox', { checked: true })).toHaveLength(2);
  },
};

export const OpenSubmenu: Story = {
  ...Open,
  play: async ({ globals }) => {
    if (globals.kits === 'all') return;
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    const page = within(document.body);
    await waitFor(() => expect(page.getByRole('menuitem', { name: /^Duplicate/ })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}{ArrowRight}');
    await waitFor(() => expect(page.getByRole('menuitem', { name: 'PDF' })).toHaveFocus());
  },
};

/** A single wash follows the active command across groups and rows of different heights. */
export const Glide: Story = {
  ...Default,
  decorators: [Story => {
    const kit = useKit();
    return (
      <DesignProvider scheme={useScheme()} kit={{ ...kit, web: { ...kit.web, highlight: 'glide' } }}>
        <Story />
      </DesignProvider>
    );
  }],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const trigger = within(canvasElement).getByRole('button', { name: 'Document' });
    const page = within(document.body);
    await userEvent.tab();
    await expect(trigger).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    const menu = await page.findByRole('menu');
    const first = within(menu).getByRole('menuitem', { name: /^Duplicate/ });
    await waitFor(() => expect(first).toHaveFocus());
    await userEvent.keyboard('{End}');
    const last = within(menu).getByRole('menuitem', { name: 'Move to trash' });
    await waitFor(() => expect(last).toHaveFocus());
    if (!matchMedia('(forced-colors: active)').matches) {
      await waitFor(() => expect(menu).toHaveAttribute('data-able-glide', 'move'));
      await expect(menu.style.getPropertyValue('--able-_glide-y')).toBe(last.offsetTop + 'px');
    }
    await userEvent.keyboard('{Home}');
    await waitFor(() => expect(first).toHaveFocus());
  },
};
