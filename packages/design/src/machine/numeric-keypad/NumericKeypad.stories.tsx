'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { useState } from 'react';
import { NumericKeypad } from './NumericKeypad';

const meta = {
  title: 'Machine/NumericKeypad',
  component: NumericKeypad,
  args: { label: 'Offset', unit: 'mm', limits: [-10, 10], value: '', onChange: fn(), onConfirm: fn() },
  decorators: [(Story) => <div style={{ inlineSize: 'min(22rem, 100%)', minInlineSize: 0 }}><Story /></div>],
  render: function Entry({ value, onChange, onConfirm, ...props }) {
    const [draft, setDraft] = useState(value);
    const [confirmed, setConfirmed] = useState<number>();
    return <div className="able-MachinePanel">
      <NumericKeypad {...props} strings={confirmed == null ? props.strings : {
        ...props.strings, range: () => `Offset set to ${confirmed} mm`,
      }} value={draft} onChange={text => { setDraft(text); setConfirmed(undefined); onChange(text); }}
        onConfirm={n => { setConfirmed(n); onConfirm?.(n); }} />
    </div>;
  },
} satisfies Meta<typeof NumericKeypad>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { value: '2.75' } };
export const OutOfRange: Story = { args: { value: '12.5' } };

export const Code: Story = {
  args: { layout: 'code', label: 'Collection code', codeLength: 6, value: '004', onConfirmCode: fn() },
};
export const CodeKeyboard: Story = {
  args: Code.args,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await userEvent.tab();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: '2' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown} 069');
    await expect(canvas.getByRole('status')).toHaveTextContent('004506');
    for (let i = 0; i < 8; i++) await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Confirm' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onConfirmCode).toHaveBeenCalledWith('004506');
  },
};

export const UnsignedInteger: Story = { args: { allowDecimal: false, allowNegative: false, limits: [0, 10] } };
export const Disabled: Story = { args: { isDisabled: true } };

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: '7' })).toHaveFocus();
    const status = canvas.getByRole('status');
    const label = canvas.getByText('Offset').getBoundingClientRect();
    const note = canvasElement.querySelector('.able-NumericKeypad-header .able-MachineNote')!;
    const rect = note.getBoundingClientRect();
    await expect(rect.top).toBeLessThan(label.bottom);
    await expect(rect.left).toBeGreaterThan(label.right);
    const before = status.getBoundingClientRect().top;
    await userEvent.keyboard('99');
    await expect(status.getBoundingClientRect().top).toBe(before);
    await expect(canvas.getByRole('status')).toHaveAccessibleDescription('Enter a value from -10 to 10 mm');
    await userEvent.keyboard('{Delete}{ArrowRight} .55{Backspace}');
    await expect(canvas.getByRole('status')).toHaveTextContent('8.5');
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Confirm' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByText('Offset set to 8.5 mm')).toBeVisible();
  },
};
