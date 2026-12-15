'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Pagination } from '../overlays';

export default { title: 'Components/Pagination', component: Pagination } satisfies Meta<typeof Pagination>;
type Story = StoryObj<typeof Pagination>;

export const Default: Story = { args: { pageCount: 5, defaultPage: 2 } };
export const Many: Story = { args: { pageCount: 42, defaultPage: 21 } };
export const Wide: Story = {
  ...Many,
  parameters: { layout: 'fullscreen' },
  decorators: [Story => <div style={{ paddingBlock: 'var(--able-space-lg)' }}><Story /></div>],
};
export const First: Story = { args: { pageCount: 8 } };
export const Last: Story = { args: { pageCount: 8, defaultPage: 8 } };
export const Disabled: Story = { args: { pageCount: 8, isDisabled: true } };
export const Compact: Story = { args: { pageCount: 42, defaultPage: 21, style: { inlineSize: 'min(18rem, 88vw)' } } };

export const Keyboard: Story = {
  args: { pageCount: 5, defaultPage: 2, style: { inlineSize: 'min(18rem, 88vw)' } },
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const previous = canvas.getByRole('button', { name: 'Previous page' });
    await userEvent.tab();
    await expect(previous).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(previous).toBeDisabled();
    await expect(canvas.getByRole('button', { name: 'Next page' })).toHaveFocus();
    await expect(canvas.getByText('Page 1 of 5')).toBeInTheDocument();
  },
};

export const KeyboardWide: Story = {
  parameters: { layout: 'fullscreen' },
  decorators: [Story => <div style={{ padding: 'var(--able-space-lg)', display: 'grid', justifyItems: 'center' }}><Story /></div>],
  args: { pageCount: 5, defaultPage: 4, style: { inlineSize: 'min(36rem, 88vw)' } },
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const compact = !canvas.queryByRole('button', { name: 'Page 4' });
    for (let i = 0; i < (compact ? 2 : 7); i++) await userEvent.tab();
    const next = canvas.getByRole('button', { name: 'Next page' });
    await expect(next).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(next).toBeDisabled();
    if (compact) {
      await expect(canvas.getByRole('button', { name: 'Previous page' })).toHaveFocus();
      await expect(canvas.getByText('Page 5 of 5')).toBeVisible();
      return;
    }
    const current = canvas.getByRole('button', { name: 'Page 5' });
    await expect(current).toHaveAttribute('aria-current', 'page');
    await expect(current).toHaveFocus();
  },
};
