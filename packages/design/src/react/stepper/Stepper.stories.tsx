'use client';
import { useState } from 'react';
import { Wizard, Stepper, Switch, TextField, PropertyList, type StepperProps } from '../index';
import { steps } from '../patterns/Workspace';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
export default { title: 'Components/Stepper', component: Stepper };

/**
 * A three-step wizard. Steps already visited are buttons (`onStepChange`), so
 * people can go back by choosing one; the optional step carries a grey ring,
 * explained by the legend.
 */
function Setup(props: Pick<StepperProps, 'optionalDisplay' | 'underline'>) {
  const [current, set] = useState(1);
  const [pickup, change] = useState('North Pier');
  const [reminders, toggle] = useState(true);
  const [sent, finish] = useState(false);
  return (
    <Wizard
      {...props}
      style={{ maxInlineSize: '32rem' }}
      steps={steps.map((s, i) => ({ ...s, complete: i < current || sent }))}
      current={current}
      onStepChange={(step) => {
        set(step);
        finish(false);
      }}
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

const commissioning = [
  { label: 'Connect the scanner', complete: true },
  { label: 'Choose a label printer', complete: true, optional: true },
  { label: 'Test a delivery label' },
  { label: 'Invite drivers', optional: true },
  { label: 'Go live' },
];

/** The three ways an optional step can say so: a ring with a legend (default), small text, or an info tip. */
export const OptionalDisplay = {
  render: () => (
    <Stack gap="xl" style={{ maxInlineSize: '40rem' }}>
      {(['mark', 'text', 'tip'] as const).map((display) => (
        <Stepper
          key={display}
          aria-label={'Commissioning, optional shown as ' + display}
          steps={commissioning}
          current={2}
          optionalDisplay={display}
        />
      ))}
    </Stack>
  ),
};

/** `underline={false}`: the current step is known by its filled number and its darker label alone. */
export const WithoutUnderline = { render: () => <Setup underline={false} /> };

export const Vertical = {
  render: () => (
    <Stepper
      orientation="vertical"
      steps={steps.map((s, i) => ({ ...s, complete: i === 0, error: i === 2 ? 'Add an address' : undefined }))}
      current={1}
    />
  ),
};

/** `connector="line"`: a faint line threads the steps. Filled in the accent up to the current step, or kept grey with `connectorFill="none"`. */
export const VerticalConnector = {
  render: () => (
    <Stack gap="xl" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'start' }}>
      <Stepper
        aria-label="Commissioning progress"
        orientation="vertical"
        underline={false}
        connector="line"
        steps={commissioning}
        current={2}
      />
      <Stepper
        aria-label="Commissioning, grey line"
        orientation="vertical"
        underline={false}
        connector="line"
        connectorFill="none"
        steps={commissioning}
        current={2}
      />
    </Stack>
  ),
};

/** A vertical stepper whose finished steps take you back. */
function Commissioning() {
  const [current, set] = useState(3);
  return (
    <Stepper
      aria-label="Commissioning"
      orientation="vertical"
      underline={false}
      connector="line"
      steps={commissioning.map((s, i) => ({ ...s, complete: i < current }))}
      current={current}
      onStepChange={set}
    />
  );
}
export const VerticalGoBack = { render: () => <Commissioning /> };

export const Keyboard: StoryObj = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    // The finished first step is a button; Tab reaches it first.
    await userEvent.tab();
    const pickup = c.getByRole('button', { name: /Pickup/ });
    await expect(pickup).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(c.getByRole('button', { name: 'Back' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(c.getByRole('group', { name: 'Pickup' })).toHaveFocus();
    await expect(c.getByText('Pickup').closest('li')).toHaveAttribute('aria-current', 'step');
  },
};

export const KeyboardGoBack: StoryObj = {
  ...VerticalGoBack,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const c = within(canvasElement);
    await userEvent.tab();
    await expect(c.getByRole('button', { name: /Connect the scanner/ })).toHaveFocus();
    await userEvent.tab();
    await userEvent.tab();
    const test = c.getByRole('button', { name: /Test a delivery label/ });
    await expect(test).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(c.getByText('Test a delivery label').closest('li')).toHaveAttribute('aria-current', 'step');
    await expect(test).toHaveFocus();
    // Steps after the current one are text, not buttons.
    await expect(c.queryByRole('button', { name: /Invite drivers/ })).toBeNull();
  },
};
