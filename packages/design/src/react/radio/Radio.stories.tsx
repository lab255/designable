import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Inline } from '../layout/Layout';
import { Radio, RadioGroup } from './Radio';

const meta = {
  title: 'Components/RadioGroup',
  component: RadioGroup,
  args: { label: 'Delivery', onChange: fn() },
  argTypes: {
    orientation: { control: 'inline-radio', options: ['vertical', 'horizontal'] },
    variant: { control: 'inline-radio', options: ['plain', 'card'] },
  },
  render: (args) => (
    <RadioGroup {...args}>
      <Radio value="standard">Standard</Radio>
      <Radio value="express">Express</Radio>
      <Radio value="collect">Collect in store</Radio>
    </RadioGroup>
  ),
} satisfies Meta<typeof RadioGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { defaultValue: 'standard' } };

export const WithDescriptions: Story = {
  args: { defaultValue: 'express', description: 'Orders placed before 2 pm leave the same day.' },
  render: (args) => (
    <RadioGroup {...args}>
      <Radio value="standard" description="3 to 5 working days. Free over £40.">Standard</Radio>
      <Radio value="express" description="Next working day. £6.">Express</Radio>
      <Radio value="collect" description="Ready in two hours at your nearest store.">Collect in store</Radio>
    </RadioGroup>
  ),
};

export const Horizontal: Story = {
  args: { label: 'Units', orientation: 'horizontal', defaultValue: 'metric' },
  render: (args) => (
    <RadioGroup {...args}>
      <Radio value="metric">Metric</Radio>
      <Radio value="imperial">Imperial</Radio>
    </RadioGroup>
  ),
};

/** Cards suit a few weighty options. The whole card is the target and the selected card carries the accent. */
export const Cards: Story = {
  args: { variant: 'card', defaultValue: 'team', label: 'Plan' },
  render: (args) => (
    <RadioGroup {...args} style={{ inlineSize: 'min(24rem, 88vw)' }}>
      <Radio value="solo" description="One person, three projects. Free.">Solo</Radio>
      <Radio value="team" description="Unlimited projects and shared review. £12 a seat.">Team</Radio>
      <Radio value="enterprise" isDisabled description="Talk to us about single sign-on and audit.">Enterprise</Radio>
    </RadioGroup>
  ),
};

/** In a wide column the option leads and the radio sits at the far edge, centred on the label and its help. The whole row is the target. */
export const ControlAtEnd: Story = {
  args: { defaultValue: 'standard', label: 'Shipping' },
  render: (args) => (
    <RadioGroup {...args} style={{ inlineSize: '100%', maxInlineSize: '30rem' }}>
      <Radio value="standard" controlPosition="end" description="3 to 5 working days. Free over £40.">Standard</Radio>
      <Radio value="express" controlPosition="end" description="Next working day if you order by 2 pm. £6.">Express</Radio>
      <Radio value="collect" controlPosition="end">Collect in store</Radio>
    </RadioGroup>
  ),
};

/** The same options with their help in tips: every row is one height. The tip follows the label, not the radio. */
export const DescriptionsAsTips: Story = {
  args: { defaultValue: 'standard', label: 'Shipping', description: 'Orders placed before 2 pm leave the same day.', descriptionDisplay: 'tip' },
  render: (args) => (
    <Inline gap="xxl" align="start">
      <RadioGroup {...args}>
        <Radio value="standard" descriptionDisplay="tip" description="3 to 5 working days. Free over £40.">Standard</Radio>
        <Radio value="express" descriptionDisplay="tip" description="Next working day if you order by 2 pm. £6.">Express</Radio>
        <Radio value="collect" descriptionDisplay="tip">Collect in store</Radio>
      </RadioGroup>
      <RadioGroup {...args} style={{ inlineSize: '100%', maxInlineSize: '20rem' }}>
        <Radio value="standard" controlPosition="end" descriptionDisplay="tip" description="3 to 5 working days. Free over £40.">Standard</Radio>
        <Radio value="express" controlPosition="end" descriptionDisplay="tip" description="Next working day if you order by 2 pm. £6.">Express</Radio>
        <Radio value="collect" controlPosition="end" descriptionDisplay="tip">Collect in store</Radio>
      </RadioGroup>
    </Inline>
  ),
};

/** Journey: with the radio at the end, arrows still move and select; the tip is a separate tab stop and its help is announced with the radio. */
export const KeyboardControlAtEnd: Story = {
  ...DescriptionsAsTips,
  tags: ['!autodocs'],
  render: (args) => (
    <RadioGroup {...args} style={{ inlineSize: '100%', maxInlineSize: '20rem' }}>
      <Radio value="standard" controlPosition="end" descriptionDisplay="tip" description="3 to 5 working days. Free over £40.">Standard</Radio>
      <Radio value="express" controlPosition="end" descriptionDisplay="tip" description="Next working day if you order by 2 pm. £6.">Express</Radio>
    </RadioGroup>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radiogroup', { name: 'Shipping' })).toHaveAccessibleDescription('Orders placed before 2 pm leave the same day.');
    // The group's tip comes first, after its label.
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'About Shipping' })).toHaveFocus();
    await userEvent.tab();
    const standard = canvas.getByRole('radio', { name: 'Standard' });
    await expect(standard).toHaveFocus();
    // Its own help first, then the group's.
    await expect(standard).toHaveAccessibleDescription(/^3 to 5 working days\. Free over £40\./);
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('radio', { name: 'Express' })).toBeChecked();
  },
};

export const States: Story = {
  render: (args) => (
    <Inline gap="xxl" align="start">
      <RadioGroup {...args} label="Rest" defaultValue="b">
        <Radio value="a">Off</Radio>
        <Radio value="b">On</Radio>
      </RadioGroup>
      <RadioGroup {...args} label="Disabled" defaultValue="b" isDisabled>
        <Radio value="a">Off</Radio>
        <Radio value="b">On</Radio>
      </RadioGroup>
      <RadioGroup {...args} label="Read only" defaultValue="b" isReadOnly>
        <Radio value="a">Off</Radio>
        <Radio value="b">On</Radio>
      </RadioGroup>
      <RadioGroup {...args} label="Invalid" isInvalid isRequired errorMessage="Choose a delivery method.">
        <Radio value="a">Standard</Radio>
        <Radio value="b">Express</Radio>
      </RadioGroup>
    </Inline>
  ),
};

/** Keyboard focus, off and on. */
export const Focus: Story = {
  args: { defaultValue: 'standard' },
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Radio-button:has([value="standard"], [value="express"])').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: the group is one tab stop; arrow keys move and select, wrapping at the ends. */
export const KeyboardSelect: Story = {
  args: { defaultValue: 'standard', description: 'Orders placed before 2 pm leave the same day.' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('radiogroup', { name: 'Delivery' });
    await expect(group).toHaveAccessibleDescription('Orders placed before 2 pm leave the same day.');
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Standard' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    const express = canvas.getByRole('radio', { name: 'Express' });
    await expect(express).toHaveFocus();
    await expect(express).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith('express');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect(canvas.getByRole('radio', { name: 'Standard' })).toBeChecked();
    await userEvent.keyboard('{ArrowUp}');
    await expect(canvas.getByRole('radio', { name: 'Collect in store' })).toBeChecked();
  },
};
