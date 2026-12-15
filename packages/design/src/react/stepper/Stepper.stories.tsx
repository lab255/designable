'use client';
import { useState } from 'react';
import { Wizard, Stepper, Switch, TextField, PropertyList } from '../index';
import { steps } from '../patterns/Workspace';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
export default { title: 'Components/Stepper', component: Stepper };
function Setup() {
  const [current, set] = useState(1);
  const [pickup, change] = useState('North Pier');
  const [reminders, toggle] = useState(true);
  const [sent, finish] = useState(false);
  return (
    <Wizard
      style={{ maxInlineSize: '32rem' }}
      steps={steps.map((s, i) => ({ ...s, complete: i < current || sent }))}
      current={current}
      onBack={() => {
        set(current - 1);
        finish(false);
      }}
      onContinue={() => (current === 2 ? finish(true) : set(current + 1))}
    >
      {current === 0 ? (
        <TextField label="Pickup location" value={pickup} onChange={change} />
      ) : current === 1 ? (
        <Switch isSelected={reminders} onChange={toggle}>
          Email pickup reminders
        </Switch>
      ) : (
        <PropertyList
          items={[
            { label: 'Pickup', value: pickup },
            { label: 'Reminders', value: reminders ? 'Email' : 'Off' },
          ]}
        />
      )}
      <span role="status">{sent ? 'Dispatch preferences saved' : ''}</span>
    </Wizard>
  );
}
export const Default = { render: () => <Setup /> };
export const Vertical = {
  render: () => (
    <Stepper
      orientation="vertical"
      steps={steps.map((s, i) => ({ ...s, complete: i === 0, error: i === 2 ? 'Add an address' : undefined }))}
      current={1}
    />
  ),
};
export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await userEvent.tab();
    await userEvent.tab();
    await expect(c.getByRole('button', { name: 'Back' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('group', { name: 'Pickup' })).toHaveFocus();
    await expect(c.getByText('Pickup').closest('li')).toHaveAttribute('aria-current', 'step');
  },
};
