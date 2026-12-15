import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { PasswordField } from './PasswordField';

const requirements = [
  { label: '12 characters or more', test: (value: string) => value.length >= 12 },
  { label: 'a number or a symbol', test: (value: string) => /[^a-z\s]/i.test(value) },
  { label: 'nothing from your name or email', test: (value: string) => value.length > 0 && !/ada|okafor/i.test(value) },
];

const meta = {
  title: 'Components/PasswordField',
  component: PasswordField,
  args: { label: 'Password' },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof PasswordField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Requirements: Story = {
  render: () => (
    <Stack gap="xl">
      <PasswordField label="New password" autoComplete="new-password" requirements={requirements} />
      <PasswordField label="Partly there" autoComplete="new-password" requirements={requirements} defaultValue="brass7" />
      <PasswordField label="Ready" autoComplete="new-password" requirements={requirements} defaultValue="brass lantern 42" />
    </Stack>
  ),
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <PasswordField {...args} label="Required" isRequired />
      <PasswordField {...args} label="Invalid" isInvalid defaultValue="lantern" errorMessage="That password does not match this account." />
      <PasswordField {...args} label="Disabled" isDisabled defaultValue="lantern" />
    </Stack>
  ),
};

/** Journey: paste works, rules tick, and the password can be checked before moving on. */
export const ChooseAPassword: Story = {
  tags: ['!autodocs'],
  args: { label: 'New password', autoComplete: 'new-password', requirements },
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const field = canvas.getByLabelText('New password');
    await userEvent.tab();
    await expect(field).toHaveFocus();
    await expect(field).toHaveAttribute('autocomplete', 'new-password');
    await expect(field).toHaveAccessibleDescription(/12 characters or more\s*, not met yet/);
    await userEvent.keyboard('brass7');
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Still needed: 12 characters or more'), { timeout: 2500 });
    await userEvent.clear(field);
    await userEvent.paste('brass lantern 42');
    await expect(field).toHaveValue('brass lantern 42');
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('meets every requirement'), { timeout: 2500 });
    await userEvent.tab();
    const reveal = canvas.getByRole('button', { name: 'Show password' });
    await expect(reveal).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(reveal).toHaveAttribute('aria-pressed', 'true');
    await expect(field).toHaveAttribute('type', 'text');
    await userEvent.keyboard(' ');
    await expect(field).toHaveAttribute('type', 'password');
  },
};
