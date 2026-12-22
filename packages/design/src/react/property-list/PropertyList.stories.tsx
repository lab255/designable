'use client';
import { useState } from 'react';
import { PropertyList, Button, TextField } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
export default { title: 'Components/PropertyList', component: PropertyList };
function Customer({ actionPlacement }: { actionPlacement?: 'end' | 'inline' }) {
  const [editing, set] = useState(false);
  const [name, change] = useState('Mara Chen');
  return (
    <PropertyList
      actionPlacement={actionPlacement}
      style={{ maxInlineSize: '28rem' }}
      items={[
        { label: 'Order', value: '#4218', copyValue: '4218' },
        {
          label: 'Customer',
          value: editing ? null : name,
          edit: editing ? <TextField autoFocus aria-label="Customer name" value={name} onChange={change} /> : null,
          action: editing ? (
            <Button size="small" onPress={() => set(false)}>
              Done
            </Button>
          ) : (
            <Button size="small" variant="ghost" onPress={() => set(true)}>
              Edit
            </Button>
          ),
        },
        { label: 'Pickup', value: 'North Pier, bay 2 · today 16:00' },
      ]}
    />
  );
}
/** Copy and Edit line up at the trailing edge, clear of the values. Copy reads "Copied" for a moment after a copy. */
export const Default = { render: () => <Customer /> };
/** For a tight inspector: each action follows its value at a small gap. */
export const InlineActions = { render: () => <Customer actionPlacement="inline" /> };
const address = 'North Pier distribution centre, 18 Orchard Road, Singapore';
const reference = 'HB4218SG20260508NORTHPIER';
export const Narrow = {
  render: () => (
    <PropertyList
      style={{ inlineSize: 'min(19rem, 100%)' }}
      items={[
        { label: 'Pickup', value: address, copyValue: address },
        { label: 'Reference', value: reference, copyValue: reference },
      ]}
    />
  ),
};
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await userEvent.tab();
    await expect(c.getByRole('button', { name: 'Copy Order' })).toHaveFocus();
    await userEvent.tab();
    const edit = c.getByRole('button', { name: 'Edit' });
    await expect(edit).toHaveFocus();
    const geometry = () => Array.from(canvasElement.querySelectorAll('dt, dd, .able-PropertyList-value, .able-PropertyList-actions, button'), (node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return [x, y, width, height];
    });
    const before = geometry();
    const slot = edit.getBoundingClientRect();
    await userEvent.keyboard('{Enter}');
    await expect(await c.findByRole('textbox', { name: 'Customer name' })).toHaveFocus();
    // Done stands where Edit stood: the same end edge, on the field's line.
    const done = c.getByRole('button', { name: 'Done' }).getBoundingClientRect();
    await expect(Math.abs(done.right - slot.right)).toBeLessThanOrEqual(0.5);
    const field = c.getByRole('textbox', { name: 'Customer name' }).getBoundingClientRect();
    await expect(done.top).toBeLessThan(field.bottom);
    await expect(geometry()).toEqual(before);
    await userEvent.tab();
    await expect(c.getByRole('button', { name: 'Done' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('button', { name: 'Edit' })).toBeVisible();
    await expect(geometry()).toEqual(before);
  },
};
/** "Copy" morphs into "Copied" inside the button: the shared "Cop" slides to its new position and nothing beside it moves. */
export const CopyFeedback: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    });
    const copy = c.getByRole('button', { name: 'Copy Order' });
    const before = copy.getBoundingClientRect();
    const centred = () => {
      const line = copy.querySelector('.able-TextMorph-line')!.getBoundingClientRect();
      return Math.abs((line.left + line.right - before.left - before.right) / 2) < 0.5;
    };
    await expect(centred()).toBe(true);
    const value = c.getByText('#4218').getBoundingClientRect();
    await userEvent.click(copy);
    await waitFor(() => expect(copy).toHaveTextContent('Copied'));
    await expect(copy).toHaveAccessibleName('Order copied');
    const after = copy.getBoundingClientRect();
    await expect(Math.abs(after.width - before.width)).toBeLessThanOrEqual(0.5);
    await expect(Math.abs(after.left - before.left)).toBeLessThanOrEqual(0.5);
    await expect(c.getByText('#4218').getBoundingClientRect().top).toBe(value.top);
    await waitFor(() => expect(centred()).toBe(true));
    await waitFor(() => expect(copy).toHaveAccessibleName('Copy Order'), { timeout: 3000 });
    await waitFor(() => expect(centred()).toBe(true));
    await expect(copy.getBoundingClientRect().width).toBe(before.width);
  },
};
