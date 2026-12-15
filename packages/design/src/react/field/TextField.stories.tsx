import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { TextField } from './TextField';

const meta = {
  title: 'Components/TextField',
  component: TextField,
  args: { label: 'Email', placeholder: 'you@example.com' },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 88vw)' }}><Story /></div>],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: { description: 'We only use this to send receipts.' },
};

export const Adornments: Story = {
  render: () => (
    <Stack gap="group">
      <TextField label="Search" placeholder="Parts, orders, people" prefix={<Icon name="search" />} />
      <TextField label="Feed rate" defaultValue="1200" suffix="mm/min" inputMode="numeric" />
    </Stack>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="group">
      <TextField {...args} size="small" label="Small" />
      <TextField {...args} size="regular" label="Regular" />
      <TextField {...args} size="large" label="Large" />
    </Stack>
  ),
};

export const Multiline: Story = {
  args: { label: 'Notes', placeholder: 'Anything the next shift should know', rows: 4 },
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <TextField {...args} label="Required" isRequired />
      <TextField {...args} label="Invalid" isInvalid defaultValue="not-an-email" errorMessage="Enter an email address, like name@example.com." />
      <TextField {...args} label="Disabled" isDisabled defaultValue="locked@example.com" />
      <TextField {...args} label="Disabled, empty" isDisabled />
      <TextField {...args} label="Read only" isReadOnly defaultValue="fixed@example.com" />
    </Stack>
  ),
};

/** Keyboard or pointer, a field shows the same ring: it replaces the edge rather than floating off it. An invalid field keeps its red edge and wears the ring outside it. */
export const Focus: Story = {
  render: (args) => (
    <Stack gap="group">
      <TextField {...args} defaultValue="ada@example.com" />
      <TextField {...args} label="Invalid" isInvalid defaultValue="ada.example.com" errorMessage="Enter an email address, like name@example.com." />
      <TextField {...args} label="Read only" isReadOnly defaultValue="ada@example.com" />
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Field-control').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: an invalid value is reported on blur, announced, and clears once fixed; emptying it brings a new message. */
export const Validation: Story = {
  args: { type: 'email', isRequired: true, description: 'We only use this to send receipts.' },
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByLabelText(/Email/);
    await userEvent.type(input, 'nope');
    await userEvent.tab();
    await expect(input).toBeInvalid();
    await expect(input).toHaveAccessibleDescription();
    await userEvent.clear(input);
    await userEvent.type(input, 'ada@example.com');
    await userEvent.tab();
    await expect(input).toBeValid();
    await userEvent.clear(input);
    await userEvent.tab({ shift: true });
    await expect(input).toBeInvalid();
    await expect(canvasElement.querySelector('.able-Field-error .able-Icon')).toBeVisible();
  },
};
