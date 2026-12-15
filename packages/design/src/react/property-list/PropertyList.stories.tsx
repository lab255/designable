'use client';
import { useState } from 'react';
import { PropertyList, Button, TextField } from '../index';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/PropertyList', component: PropertyList };
function Customer() {
  const [editing, set] = useState(false);
  const [name, change] = useState('Mara Chen');
  return (
    <PropertyList
      style={{ maxInlineSize: '28rem' }}
      items={[
        { label: 'Order', value: '#4218', copyValue: '4218' },
        {
          label: 'Customer',
          value: editing ? null : name,
          edit: editing ? (
            <>
              <TextField autoFocus aria-label="Customer name" value={name} onChange={change} />
              <Button onPress={() => set(false)}>Done</Button>
            </>
          ) : (
            <Button onPress={() => set(true)}>Edit</Button>
          ),
        },
      ]}
    />
  );
}
export const Default = { render: () => <Customer /> };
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
    await userEvent.keyboard('{Enter}');
    await expect(await c.findByRole('textbox', { name: 'Customer name' })).toHaveFocus();
  },
};
