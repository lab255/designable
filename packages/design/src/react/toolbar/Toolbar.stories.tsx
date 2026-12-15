'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { Divider } from '../layout/Layout';
import { Toolbar } from '../overlays';

export default { title: 'Components/Toolbar', component: Toolbar } satisfies Meta<typeof Toolbar>;
type Story = StoryObj<typeof Toolbar>;

function Actions({ vertical }: { vertical?: boolean }) {
  return (
    <Toolbar aria-label="Project actions" orientation={vertical ? 'vertical' : 'horizontal'}>
      <Button variant="ghost" iconOnly aria-label="Add file"><Icon name="add" /></Button>
      <Button variant="ghost" iconOnly aria-label="Remove file" isDisabled><Icon name="remove" /></Button>
      <Divider orientation={vertical ? 'horizontal' : 'vertical'} />
      <Button variant="ghost" iconOnly aria-label="Search"><Icon name="search" /></Button>
      <Button variant="ghost" iconOnly aria-label="Settings"><Icon name="settings" /></Button>
    </Toolbar>
  );
}

export const Default: Story = { render: () => <Actions /> };
export const Vertical: Story = { render: () => <Actions vertical /> };

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const tools = within(canvas.getByRole('toolbar', { name: 'Project actions' }));
    await userEvent.tab();
    await expect(tools.getByRole('button', { name: 'Add file' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(tools.getByRole('button', { name: 'Search' })).toHaveFocus();
  },
};
