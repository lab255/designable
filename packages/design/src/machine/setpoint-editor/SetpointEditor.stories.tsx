'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { SetpointEditor } from './SetpointEditor';

const meta = {
  title: 'Machine/SetpointEditor',
  component: SetpointEditor,
  args: { label: 'Feed speed', unit: 'm/min', value: 12.5, step: 0.5, min: 5, max: 15, onConfirm: fn(), onCancel: fn() },
  decorators: [(Story) => <div style={{ inlineSize: 'min(23rem, 100%)', minInlineSize: 0 }}><Story /></div>],
  render: function Editor({ value, onConfirm, ...props }) {
    const [speed, setSpeed] = useState(value);
    return <SetpointEditor {...props} value={speed} onConfirm={next => { setSpeed(next); onConfirm(next); }} />;
  },
} satisfies Meta<typeof SetpointEditor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Touch: Story = { args: { keypad: true } };
export const ReviewChange: Story = {
  args: { keypad: true },
  play: async ({ canvasElement }) => {
    await userEvent.tab();
    await userEvent.keyboard('{ArrowUp}');
    await expect(within(canvasElement).getByText('12.5 → 13.0 m/min')).toBeVisible();
  },
};
export const UpperLimit: Story = { args: { value: 15 } };
export const Disabled: Story = { args: { isDisabled: true } };

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const input = canvas.getByRole('spinbutton', { name: /Feed speed/ });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    for (const name of ['Decrease', 'Increase']) {
      await expect(canvas.getByRole('button', { name })).toHaveAttribute('tabindex', '-1');
    }
    await userEvent.keyboard('{Home}{PageUp}{ArrowDown}');
    await expect(input).toHaveValue('9.5');
    await userEvent.keyboard('{End}{PageDown}');
    await expect(input).toHaveAttribute('aria-valuenow', '10');
    await userEvent.keyboard('{ArrowUp}{Escape}');
    await expect(input).toHaveValue('12.5');
    await userEvent.keyboard('{Control>}a{/Control}99');
    await expect(canvas.getByRole('button', { name: 'Confirm' })).toBeDisabled();
    await userEvent.keyboard('{Escape}{ArrowUp}');
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Confirm' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onConfirm).toHaveBeenCalledWith(13);
    await expect(input).toHaveFocus();
  },
};
