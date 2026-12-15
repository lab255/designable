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

/** In a list of settings the label leads and the switch sits at the far edge, centred on the label and its help. The whole row is the target. */
export const SettingsRows: Story = {
  render: (args) => (
    <SettingList aria-label="Device" style={{ inlineSize: 'min(24rem, 100%)' }}>
      <Switch {...args} controlPosition="end" defaultSelected description="Banners and sounds for new alarms.">Notifications</Switch>
      <Switch {...args} controlPosition="end">Share diagnostics</Switch>
      <Switch {...args} controlPosition="end" isDisabled defaultSelected description="Managed by your organisation.">Remote access</Switch>
    </SettingList>
  ),
};

/** The switch at the start (the default) or at the end, with help under the label or in a tip after it. */
export const ControlPosition: Story = {
  render: (args) => (
    <Stack gap="lg" style={{ inlineSize: '100%', maxInlineSize: '26rem' }}>
      <Stack gap="control">
        <Switch {...args} defaultSelected description="Install new versions overnight, when the line is idle.">Automatic updates</Switch>
        <Switch {...args} descriptionDisplay="tip" description="Install new versions overnight, when the line is idle.">Automatic updates</Switch>
      </Stack>
      <Stack gap="control">
        <Switch {...args} controlPosition="end" defaultSelected description="Install new versions overnight, when the line is idle.">Automatic updates</Switch>
        <Switch {...args} controlPosition="end" descriptionDisplay="tip" description="Install new versions overnight, when the line is idle.">Automatic updates</Switch>
      </Stack>
    </Stack>
  ),
};

/** Settings with their help in tips: every row is one height. */
export const SettingsWithTips: Story = {
  render: (args) => (
    <SettingList aria-label="Privacy" style={{ inlineSize: 'min(24rem, 100%)' }}>
      <Switch {...args} controlPosition="end" descriptionDisplay="tip" defaultSelected description="Others see a green dot while you are using the app.">Show when I’m online</Switch>
      <Switch {...args} controlPosition="end" descriptionDisplay="tip" description="People who have your number can find your profile.">Find me by phone number</Switch>
      <Switch {...args} controlPosition="end">Read receipts</Switch>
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
    canvasElement.querySelectorAll('.able-Switch-button').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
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

/** Journey: the help is the switch's description, read without opening anything; the tip is a separate stop and pressing it leaves the switch alone. */
export const KeyboardTip: Story = {
  args: { controlPosition: 'end', descriptionDisplay: 'tip', description: 'Install new versions overnight, when the line is idle.' },
  tags: ['!autodocs'],
  render: (args) => <div style={{ inlineSize: '100%', maxInlineSize: '24rem' }}><Switch {...args} /></div>,
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const control = canvas.getByRole('switch', { name: 'Automatic updates' });
    await expect(control).toHaveAccessibleDescription('Install new versions overnight, when the line is idle.');
    await userEvent.tab();
    await expect(control).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(control).toBeChecked();
    await userEvent.tab();
    const tip = canvas.getByRole('button', { name: 'About Automatic updates' });
    await expect(tip).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await within(document.body).findByRole('tooltip');
    await expect(control).toBeChecked();
    await expect(args.onChange).toHaveBeenCalledTimes(1);
  },
};

/** Journey: Tab brings the whole control into view, focus ring included, not just the hidden input inside it. */
export const KeyboardBelowFold: Story = {
  tags: ['!autodocs'],
  render: () => (
    <div data-scroller style={{ blockSize: '12rem', inlineSize: '18rem', overflow: 'auto', padding: '0.5rem' }}>
      {['Arrivals', 'Departures', 'Delays', 'Gate changes', 'Cancellations', 'Lost property', 'Lounge', 'Parking'].map((name) => (
        <Switch key={name}>{name}</Switch>
      ))}
    </div>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const scroller = canvasElement.querySelector('[data-scroller]')!;
    for (const input of within(canvasElement).getAllByRole('switch')) {
      await userEvent.tab();
      await expect(input).toHaveFocus();
      const view = scroller.getBoundingClientRect();
      const track = input.closest('.able-Switch')!.querySelector('.able-Switch-track')!.getBoundingClientRect();
      await expect(track.top).toBeGreaterThanOrEqual(view.top);
      await expect(track.bottom).toBeLessThanOrEqual(view.bottom);
    }
  },
};
