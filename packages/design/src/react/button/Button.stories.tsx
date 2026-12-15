import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Inline, Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { Button, ButtonLink } from './Button';

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Continue', onPress: fn() },
  argTypes: {
    variant: { control: 'inline-radio', options: ['solid', 'soft', 'outline', 'ghost', 'link'] },
    tone: { control: 'inline-radio', options: ['accent', 'neutral', 'danger'] },
    size: { control: 'inline-radio', options: ['small', 'regular', 'large'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The primary action. A view has one. */
export const Primary: Story = { args: { variant: 'solid' } };

const variants = ['solid', 'soft', 'outline', 'ghost', 'link'] as const;
const tones = ['accent', 'neutral', 'danger'] as const;

/** Five variants in three tones. Weight falls from left to right. */
export const Variants: Story = {
  render: (args) => (
    <Stack gap="lg">
      {tones.map((tone) => (
        <Inline key={tone} gap="md">
          {variants.map((variant) => (
            <Button key={variant} {...args} variant={variant} tone={tone}>
              {variant[0]!.toUpperCase() + variant.slice(1)}
            </Button>
          ))}
        </Inline>
      ))}
    </Stack>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <Inline gap="md">
      <Button {...args} variant="solid" size="small">Small</Button>
      <Button {...args} variant="solid" size="regular">Regular</Button>
      <Button {...args} variant="solid" size="large">Large</Button>
    </Inline>
  ),
};

export const WithIcons: Story = {
  render: (args) => (
    <Inline gap="md">
      <Button {...args} variant="solid" iconEnd={<Icon name="arrow-right" />}>Get started</Button>
      <Button {...args} iconStart={<Icon name="add" />}>New project</Button>
      <Button {...args} variant="ghost" iconOnly aria-label="Settings"><Icon name="settings" /></Button>
      <Button {...args} variant="soft" tone="danger" iconOnly aria-label="Close"><Icon name="close" /></Button>
    </Inline>
  ),
};

/**
 * Disabled, then pending beside the same button at rest: the width does not
 * change. Disabled explains nothing, so prefer leaving a button enabled and
 * saying what is missing.
 */
export const States: Story = {
  render: (args) => (
    <Stack gap="lg">
      <Inline gap="md">
        <Button {...args} variant="solid" isDisabled>Solid</Button>
        <Button {...args} variant="soft" isDisabled>Soft</Button>
        <Button {...args} isDisabled>Outline</Button>
        <Button {...args} variant="ghost" isDisabled>Ghost</Button>
      </Inline>
      <Inline gap="md">
        <Button {...args} variant="solid">Save changes</Button>
        <Button {...args} variant="solid" isPending>Save changes</Button>
        <Button {...args} isPending>Save changes</Button>
      </Inline>
    </Stack>
  ),
};

export const AsLink: Story = {
  render: () => (
    <Inline gap="md">
      <ButtonLink href="#pricing" variant="solid" iconEnd={<Icon name="arrow-right" />}>See pricing</ButtonLink>
      <ButtonLink href="#docs" variant="link" iconEnd={<Icon name="arrow-up-right" />}>Read the docs</ButtonLink>
    </Inline>
  ),
};

export const FullWidth: Story = {
  render: (args) => (
    <Stack gap="control" style={{ inlineSize: 'min(20rem, 88vw)' }}>
      <Button {...args} variant="solid" fullWidth>Create account</Button>
      <Button {...args} fullWidth>Sign in instead</Button>
      <Text role="footnote" tone="secondary" align="center">No card needed.</Text>
    </Stack>
  ),
};

/** Keyboard focus, on every variant. The ring stands off the button so it reads on any fill. */
export const Focus: Story = {
  render: (args) => (
    <Inline gap="lg">
      {variants.map((variant) => (
        <Button key={variant} {...args} variant={variant}>{variant[0]!.toUpperCase() + variant.slice(1)}</Button>
      ))}
    </Inline>
  ),
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Button').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: reach the button with Tab, press it with Enter and with Space. */
export const KeyboardPress: Story = {
  args: { variant: 'solid', children: 'Send' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const button = within(canvasElement).getByRole('button', { name: 'Send' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard(' ');
    await expect(args.onPress).toHaveBeenCalledTimes(2);
  },
};
