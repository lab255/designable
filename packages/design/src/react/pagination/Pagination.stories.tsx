'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { Pagination } from '../overlays';

export default { title: 'Components/Pagination', component: Pagination } satisfies Meta<typeof Pagination>;
type Story = StoryObj<typeof Pagination>;

/** Past seven pages, people type the page they want: the field is the default. */
export const Default: Story = { args: { pageCount: 42, defaultPage: 3 } };
export const Buttons: Story = { args: { pageCount: 5, defaultPage: 2 } };
export const PageInputDisabled: Story = { args: { pageCount: 42, defaultPage: 3, pageInput: true, isDisabled: true } };
export const PageInputNarrow: Story = { args: { pageCount: 1250, defaultPage: 3, pageInput: true, style: { inlineSize: 'min(18rem, 88vw)' } } };

export const TypePage: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const field = canvas.getByRole('textbox', { name: 'Page number' });
    await expect(field).toHaveAccessibleDescription('of 42');
    await userEvent.tab();
    await userEvent.tab();
    await expect(field).toHaveFocus();
    await userEvent.keyboard('17{Enter}');
    await expect(field).toHaveValue('17');
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Page 17 of 42'));
    await userEvent.clear(field);
    await userEvent.keyboard('99{Enter}');
    await expect(field).toHaveValue('42');
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('There are 42 pages'));
    await expect(canvas.getByRole('button', { name: 'Next page' })).toBeDisabled();
    await userEvent.keyboard('{ArrowDown}');
    await expect(field).toHaveValue('41');
    await userEvent.clear(field);
    await userEvent.keyboard('5{Escape}');
    await expect(field).toHaveValue('41');
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await expect(canvas.getByRole('button', { name: 'Previous page' })).toHaveFocus();
    await expect(field).toHaveValue('41');
  },
};
/** `pageInput={false}`: a button for each nearby page, with the first and last always in reach. */
export const Many: Story = { args: { pageCount: 42, defaultPage: 21, pageInput: false } };
export const Wide: Story = {
  ...Many,
  parameters: { layout: 'fullscreen' },
  decorators: [Story => <div style={{ paddingBlock: 'var(--able-space-lg)' }}><Story /></div>],
};
export const First: Story = { args: { pageCount: 8, pageInput: false } };
export const Last: Story = { args: { pageCount: 8, defaultPage: 8, pageInput: false } };
export const Disabled: Story = { args: { pageCount: 8, isDisabled: true, pageInput: false } };
export const Compact: Story = { args: { pageCount: 42, defaultPage: 21, pageInput: false, style: { inlineSize: 'min(18rem, 88vw)' } } };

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
