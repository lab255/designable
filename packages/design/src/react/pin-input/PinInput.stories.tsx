import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { PinInput } from './PinInput';

const meta = {
  title: 'Components/PinInput',
  component: PinInput,
  args: { label: 'Code from your email', onComplete: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ maxInlineSize: 'calc(100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof PinInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = { args: { description: 'It can take a minute to arrive.' } };

export const Grouped: Story = {
  args: { length: [3, 3], defaultValue: '4082' },
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const cells = Array.from(canvasElement.querySelectorAll('.able-PinInput-cell'), (cell) => cell.textContent);
    await expect(cells).toEqual(['4', '0', '8', '2', '', '']);
  },
};

export const OperatorPin: Story = { args: { label: 'Operator PIN', length: 4, isMasked: true, autoComplete: 'off', defaultValue: '731' } };

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="group">
      <PinInput {...args} size="small" label="Small" defaultValue="408219" />
      <PinInput {...args} label="Regular" defaultValue="408219" />
      <PinInput {...args} size="large" label="Large" defaultValue="408219" />
    </Stack>
  ),
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <PinInput {...args} label="Invalid" isInvalid defaultValue="408219" errorMessage="That code has expired. Ask for a new one." />
      <PinInput {...args} label="Disabled" isDisabled defaultValue="408" />
    </Stack>
  ),
};

/** Journey: type, correct one digit in the middle, then paste a whole code with spaces in it. */
export const EnterACode: Story = {
  tags: ['!autodocs'],
  args: { isRequired: true },
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const field = canvas.getByRole('textbox', { name: /Code from your email/ }) as HTMLInputElement;
    await expect(field).toHaveAttribute('autocomplete', 'one-time-code');
    await expect(field).toHaveAttribute('inputmode', 'numeric');
    await userEvent.tab();
    await expect(field).toHaveFocus();
    await userEvent.keyboard('40a82');
    await expect(field).toHaveValue('4082');
    await waitFor(() => expect(field.selectionStart).toBe(4));
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await waitFor(() => expect(field.selectionStart).toBe(2));
    await userEvent.keyboard('9');
    await expect(field).toHaveValue('4092');
    // Deleting in the middle leaves a gap to type into.
    await userEvent.keyboard('{Backspace}');
    await expect(field).toHaveValue('409');
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{Backspace}');
    await expect(field).toHaveValue('49');
    await userEvent.keyboard('0');
    await expect(field).toHaveValue('409');
    await userEvent.tab();
    await expect(field).toBeInvalid();
    await expect(field).toHaveAccessibleDescription('Enter all 6 digits.');
    await userEvent.tab({ shift: true });
    field.select();
    await userEvent.paste('408 219');
    await expect(field).toHaveValue('408219');
    await expect(args.onComplete).toHaveBeenLastCalledWith('408219');
    await userEvent.tab();
    await expect(field).toBeValid();
  },
};

/** Another language: the one message it writes itself. */
export const Translated: Story = {
  args: { label: 'Code aus Ihrer E-Mail', strings: { incomplete: (length) => `Geben Sie alle ${length} Ziffern ein.` } },
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const field = within(canvasElement).getByRole('textbox', { name: /Code aus Ihrer E-Mail/ });
    await userEvent.type(field, '408');
    await userEvent.tab();
    await expect(field).toHaveAccessibleDescription('Geben Sie alle 6 Ziffern ein.');
  },
};
