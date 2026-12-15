import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { SettingList } from './SettingList';
import { Switch } from './Switch';

const meta = {
  title: 'Components/Switch',
  component: Switch,
  args: { children: 'Automatic updates', onChange: fn() },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: { description: 'Install new versions overnight, when the line is idle.', defaultSelected: true },
};

export const States: Story = {
  render: (args) => (
    <Stack gap="control">
      <Switch {...args}>Off</Switch>
      <Switch {...args} defaultSelected>On</Switch>
      <Switch {...args} isDisabled>Disabled, off</Switch>
      <Switch {...args} isDisabled defaultSelected>Disabled, on</Switch>
      <Switch {...args} isReadOnly defaultSelected>Read only, on</Switch>
    </Stack>
  ),
};

/** In a list of settings the label leads and the switch sits at the far edge. The whole row is the target. */
export const SettingsRows: Story = {
  render: (args) => (
    <SettingList aria-label="Device" style={{ inlineSize: 'min(24rem, 100%)' }}>
      <Switch {...args} labelPosition="start" defaultSelected description="Banners and sounds for new alarms.">Notifications</Switch>
      <Switch {...args} labelPosition="start">Share diagnostics</Switch>
      <Switch {...args} labelPosition="start" isDisabled defaultSelected description="Managed by your organisation.">Remote access</Switch>
    </SettingList>
  ),
};

/** Keyboard focus rings the track, off and on. */
export const Focus: Story = {
  render: (args) => (
    <Stack gap="control">
      <Switch {...args}>Off</Switch>
      <Switch {...args} defaultSelected>On</Switch>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Switch').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: toggle with the keyboard; the state is exposed as a switch. */
export const KeyboardToggle: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const control = within(canvasElement).getByRole('switch', { name: 'Automatic updates' });
    await userEvent.tab();
    await expect(control).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(control).toBeChecked();
    await expect(args.onChange).toHaveBeenCalledWith(true);
  },
};
