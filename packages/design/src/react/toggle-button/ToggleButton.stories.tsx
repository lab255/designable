import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Inline, Stack } from '../layout/Layout';
import { ToggleButton, ToggleButtonGroup } from './ToggleButton';

const meta = {
  title: 'Components/ToggleButton',
  component: ToggleButton,
  args: { children: 'Show grid', onChange: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['outline', 'ghost'] },
    size: { control: 'inline-radio', options: ['small', 'regular', 'large'] },
  },
} satisfies Meta<typeof ToggleButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Off and on, in both variants, and disabled in each state. */
export const States: Story = {
  render: (args) => (
    <Stack gap="lg">
      <Inline gap="md">
        <ToggleButton {...args}>Off</ToggleButton>
        <ToggleButton {...args} defaultSelected>On</ToggleButton>
        <ToggleButton {...args} isDisabled>Disabled</ToggleButton>
        <ToggleButton {...args} isDisabled defaultSelected>Disabled, on</ToggleButton>
      </Inline>
      <Inline gap="md">
        <ToggleButton {...args} variant="ghost">Off</ToggleButton>
        <ToggleButton {...args} variant="ghost" defaultSelected>On</ToggleButton>
        <ToggleButton {...args} variant="ghost" isDisabled>Disabled</ToggleButton>
        <ToggleButton {...args} variant="ghost" isDisabled defaultSelected>Disabled, on</ToggleButton>
      </Inline>
    </Stack>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <Inline gap="md">
      <ToggleButton {...args} size="small" defaultSelected>Small</ToggleButton>
      <ToggleButton {...args} size="regular" defaultSelected>Regular</ToggleButton>
      <ToggleButton {...args} size="large" defaultSelected>Large</ToggleButton>
    </Inline>
  ),
};

export const WithIcons: Story = {
  render: (args) => (
    <Inline gap="md">
      <ToggleButton {...args} iconStart={<Icon name="check" />} defaultSelected>Following</ToggleButton>
      <ToggleButton {...args} iconOnly aria-label="Show details" defaultSelected><Icon name="info" /></ToggleButton>
      <ToggleButton {...args} variant="ghost" iconOnly aria-label="Filter"><Icon name="settings" /></ToggleButton>
    </Inline>
  ),
};

/** Joined toggles: any number can be on. */
export const Group: Story = {
  render: () => (
    <ToggleButtonGroup aria-label="Layers" selectionMode="multiple" defaultSelectedKeys={['toolpath', 'stock']}>
      <ToggleButton id="toolpath">Toolpath</ToggleButton>
      <ToggleButton id="stock">Stock</ToggleButton>
      <ToggleButton id="fixtures">Fixtures</ToggleButton>
      <ToggleButton id="origin" isDisabled>Origin</ToggleButton>
    </ToggleButtonGroup>
  ),
};

/** Ghost toggles sit apart, for toolbars. */
export const GhostGroup: Story = {
  render: () => (
    <ToggleButtonGroup aria-label="Text style" selectionMode="multiple" variant="ghost" defaultSelectedKeys={['bold']}>
      <ToggleButton id="bold" iconOnly aria-label="Bold"><b>B</b></ToggleButton>
      <ToggleButton id="italic" iconOnly aria-label="Italic"><i>I</i></ToggleButton>
      <ToggleButton id="underline" iconOnly aria-label="Underline"><u>U</u></ToggleButton>
    </ToggleButtonGroup>
  ),
};

export const VerticalGroup: Story = {
  render: () => (
    <ToggleButtonGroup aria-label="Axis lock" selectionMode="single" orientation="vertical" defaultSelectedKeys={['y']}>
      <ToggleButton id="x">X</ToggleButton>
      <ToggleButton id="y">Y</ToggleButton>
      <ToggleButton id="z">Z</ToggleButton>
    </ToggleButtonGroup>
  ),
};

/** Keyboard focus stands clear of the heavy edge that means on. */
export const Focus: Story = {
  render: (args) => (
    <Inline gap="lg">
      <ToggleButton {...args}>Off</ToggleButton>
      <ToggleButton {...args} defaultSelected>On</ToggleButton>
      <ToggleButton {...args} variant="ghost" defaultSelected>Ghost, on</ToggleButton>
    </Inline>
  ),
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-ToggleButton').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: Space and Enter toggle; the state is exposed as pressed. */
export const KeyboardToggle: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Show grid' });
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(args.onChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard('{Enter}');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.keyboard('{Enter}');
  },
};

/** Journey: the group is one tab stop; arrows move between buttons and each toggles on its own. */
export const KeyboardGroup: Story = {
  ...Group,
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('toolbar', { name: 'Layers' })).toBeVisible();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Toolpath' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    const fixtures = canvas.getByRole('button', { name: 'Fixtures' });
    await expect(fixtures).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(fixtures).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('button', { name: 'Toolpath' })).toHaveAttribute('aria-pressed', 'true');
  },
};
