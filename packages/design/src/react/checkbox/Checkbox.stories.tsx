import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Inline, Stack } from '../layout/Layout';
import { Checkbox, CheckboxGroup } from './Checkbox';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { children: 'Email me the weekly digest', onChange: fn() },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: { description: 'One message on Monday mornings. Nothing else.', defaultSelected: true },
};

/** Off, on and mixed, each at rest, disabled, invalid and read-only. */
export const States: Story = {
  render: (args) => (
    <Inline gap="xxl" align="start">
      <Stack gap="xs">
        <Checkbox {...args}>Off</Checkbox>
        <Checkbox {...args} defaultSelected>On</Checkbox>
        <Checkbox {...args} isIndeterminate>Mixed</Checkbox>
      </Stack>
      <Stack gap="xs">
        <Checkbox {...args} isDisabled>Disabled, off</Checkbox>
        <Checkbox {...args} isDisabled defaultSelected>Disabled, on</Checkbox>
        <Checkbox {...args} isDisabled isIndeterminate>Disabled, mixed</Checkbox>
      </Stack>
      <Stack gap="xs">
        <Checkbox {...args} isInvalid>Invalid, off</Checkbox>
        <Checkbox {...args} isInvalid defaultSelected>Invalid, on</Checkbox>
      </Stack>
      <Stack gap="xs">
        <Checkbox {...args} isReadOnly>Read only, off</Checkbox>
        <Checkbox {...args} isReadOnly defaultSelected>Read only, on</Checkbox>
      </Stack>
    </Inline>
  ),
};

/** A group produces a list of values and owns the label, help and error. */
export const Group: Story = {
  render: () => (
    <CheckboxGroup label="Notify me about" description="You can change these at any time." defaultValue={['mentions', 'outages']}>
      <Checkbox value="mentions">Mentions and replies</Checkbox>
      <Checkbox value="reviews">Review requests</Checkbox>
      <Checkbox value="outages" description="Sent to everyone on call, day or night.">Outages</Checkbox>
      <Checkbox value="billing" isDisabled description="Only workspace owners receive invoices.">Billing</Checkbox>
    </CheckboxGroup>
  ),
};

export const Horizontal: Story = {
  render: () => (
    <CheckboxGroup label="Working days" orientation="horizontal" defaultValue={['mon', 'tue', 'wed', 'thu', 'fri']}>
      <Checkbox value="mon">Mon</Checkbox>
      <Checkbox value="tue">Tue</Checkbox>
      <Checkbox value="wed">Wed</Checkbox>
      <Checkbox value="thu">Thu</Checkbox>
      <Checkbox value="fri">Fri</Checkbox>
      <Checkbox value="sat">Sat</Checkbox>
      <Checkbox value="sun">Sun</Checkbox>
    </CheckboxGroup>
  ),
};

/** Cards suit a few weighty options. The whole card is the target. */
export const Cards: Story = {
  render: () => (
    <CheckboxGroup label="Add to your plan" variant="card" defaultValue={['sso']} style={{ inlineSize: 'min(24rem, 88vw)' }}>
      <Checkbox value="sso" description="SAML and SCIM for your identity provider.">Single sign-on</Checkbox>
      <Checkbox value="audit" description="Every change, kept for seven years.">Audit log</Checkbox>
      <Checkbox value="residency" isDisabled description="Available on the Enterprise plan.">Data residency</Checkbox>
    </CheckboxGroup>
  ),
};

/** A parent checkbox shows a dash while only some of its children are selected. */
export const SelectAll: Story = {
  render: function SelectAllStory() {
    const all = ['north', 'south', 'east'];
    const [value, setValue] = useState(['north']);
    return (
      <Stack gap="xs">
        <Checkbox
          isSelected={value.length === all.length}
          isIndeterminate={value.length > 0 && value.length < all.length}
          onChange={(on) => setValue(on ? all : [])}
        >
          All lines
        </Checkbox>
        <CheckboxGroup aria-label="Lines" value={value} onChange={setValue} style={{ paddingInlineStart: 'var(--able-space-xl)' }}>
          <Checkbox value="north">North line</Checkbox>
          <Checkbox value="south">South line</Checkbox>
          <Checkbox value="east">East line</Checkbox>
        </CheckboxGroup>
      </Stack>
    );
  },
};

export const GroupInvalid: Story = {
  render: () => (
    <CheckboxGroup label="Notify me about" isInvalid errorMessage="Choose at least one, or turn notifications off." isRequired>
      <Checkbox value="mentions">Mentions and replies</Checkbox>
      <Checkbox value="reviews">Review requests</Checkbox>
    </CheckboxGroup>
  ),
};

/** Keyboard focus rings the box; on a card it rings the whole card. */
export const Focus: Story = {
  render: (args) => (
    <Stack gap="lg">
      <Stack gap="xs">
        <Checkbox {...args}>Off</Checkbox>
        <Checkbox {...args} defaultSelected>On</Checkbox>
        <Checkbox {...args} isInvalid>Invalid</Checkbox>
      </Stack>
      <CheckboxGroup aria-label="Add-ons" variant="card" defaultValue={['sso']}>
        <Checkbox value="sso" description="SAML and SCIM for your identity provider.">Single sign-on</Checkbox>
      </CheckboxGroup>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Checkbox-button').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: reach it with Tab, toggle with Space, and the state is exposed as a checkbox. */
export const KeyboardToggle: Story = {
  args: { description: 'One message on Monday mornings. Nothing else.' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const box = within(canvasElement).getByRole('checkbox', { name: 'Email me the weekly digest' });
    await expect(box).toHaveAccessibleDescription('One message on Monday mornings. Nothing else.');
    await userEvent.tab();
    await expect(box).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(box).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard(' ');
    await expect(box).not.toBeChecked();
    await userEvent.keyboard(' ');
  },
};

/** Journey: each checkbox in a group is its own tab stop and carries the group's name. */
export const KeyboardGroup: Story = {
  ...Group,
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Notify me about' });
    await expect(group).toHaveAccessibleDescription('You can change these at any time.');
    await userEvent.tab();
    await expect(canvas.getByRole('checkbox', { name: 'Mentions and replies' })).toHaveFocus();
    await userEvent.tab();
    const reviews = canvas.getByRole('checkbox', { name: 'Review requests' });
    await expect(reviews).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(reviews).toBeChecked();
    await expect(canvas.getByRole('checkbox', { name: 'Billing' })).toBeDisabled();
  },
};
