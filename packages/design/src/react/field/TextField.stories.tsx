import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Form } from '../form/Form';
import { Icon } from '../icon/Icon';
import { Inline, Stack } from '../layout/Layout';
import { TextField } from './TextField';

const meta = {
  title: 'Components/TextField',
  component: TextField,
  args: { label: 'Email', placeholder: 'you@example.com' },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  // A story that lays out its own form (`parameters.ownWidth`) skips the narrow column.
  decorators: [(Story, { parameters }) => (parameters.ownWidth ? <Story /> : <div style={{ inlineSize: 'min(20rem, 88vw)' }}><Story /></div>)],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: { description: 'We only use this to send receipts.' },
};

/**
 * `descriptionDisplay="tip"` moves the help into a HelpTip after the label,
 * for a dense form. The label row is as tall as one without a tip, the help is
 * still the input's description, and an error always shows in place.
 */
export const HelpTip: Story = {
  render: () => (
    <Stack gap="group">
      <Inline gap="md" align="start">
        <TextField label="Tax ID" placeholder="GB123456789" />
        <TextField label="VAT number" placeholder="GB123456789" descriptionDisplay="tip" description="Printed on your invoices. Leave it empty if your business is not VAT registered." />
      </Inline>
      <TextField
        label="VAT number"
        defaultValue="GB12345"
        isInvalid
        errorMessage="Enter all nine digits after GB."
        descriptionDisplay="tip"
        description="Printed on your invoices. Leave it empty if your business is not VAT registered."
      />
    </Stack>
  ),
};

/** In a form's label column a label with a tip sits on the same line as one without, level with its field. */
export const HelpTipInLabelColumn: Story = {
  parameters: { ownWidth: true },
  render: () => (
    <Form layout="label-column" style={{ inlineSize: '100%', maxInlineSize: '36rem' }}>
      <TextField label="Company" defaultValue="Northwind Ltd" />
      <TextField label="VAT number" placeholder="GB123456789" descriptionDisplay="tip" description="Printed on your invoices. Leave it empty if your business is not VAT registered." />
      <TextField label="Purchase order" descriptionDisplay="tip" description="Shown under the address on every invoice." isInvalid errorMessage="Use letters and numbers only." defaultValue="PO#17" />
    </Form>
  ),
};

/** Journey: Tab reaches the tip, which shows the help; Escape hides it; the next Tab reaches the input, whose description is the same help. */
export const KeyboardHelpTip: Story = {
  args: { label: 'VAT number', placeholder: 'GB123456789', descriptionDisplay: 'tip', description: 'Printed on your invoices. Leave it empty if your business is not VAT registered.' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const body = within(document.body);
    const input = canvas.getByRole('textbox', { name: 'VAT number' });
    await expect(input).toHaveAccessibleDescription('Printed on your invoices. Leave it empty if your business is not VAT registered.');
    await userEvent.tab();
    const tip = canvas.getByRole('button', { name: 'About VAT number' });
    await expect(tip).toHaveFocus();
    await body.findByRole('tooltip');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull());
    await expect(tip).toHaveFocus();
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await expect(body.queryByRole('tooltip')).toBeNull();
  },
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
