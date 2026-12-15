import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { NumberField } from './NumberField';

const meta = {
  title: 'Components/NumberField',
  component: NumberField,
  args: { label: 'Quantity', defaultValue: 2, minValue: 1, maxValue: 12, onChange: fn() },
  argTypes: { size: { control: 'inline-radio', options: ['small', 'regular', 'large'] } },
  decorators: [(Story) => <div style={{ inlineSize: 'min(16rem, 88vw)' }}><Story /></div>],
} satisfies Meta<typeof NumberField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** `formatOptions` adds the unit, currency or percent sign, and parses it back out of what is typed. */
export const Formats: Story = {
  render: (args) => (
    <Stack gap="group">
      <NumberField {...args} label="Feed rate" defaultValue={1200} minValue={0} maxValue={6000} step={50} formatOptions={{ style: 'unit', unit: 'millimeter-per-second', unitDisplay: 'short' }} />
      <NumberField {...args} label="Unit price" defaultValue={24.5} minValue={0} maxValue={undefined} step={0.5} formatOptions={{ style: 'currency', currency: 'GBP' }} />
      <NumberField {...args} label="Tolerance" defaultValue={0.05} minValue={0} maxValue={1} step={0.01} formatOptions={{ style: 'percent' }} description="Parts outside this band are flagged for review." />
    </Stack>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <Stack gap="group">
      <NumberField {...args} size="small" label="Small" />
      <NumberField {...args} size="regular" label="Regular" />
      <NumberField {...args} size="large" label="Large" />
    </Stack>
  ),
};

/** At a limit, the step that cannot move dims. */
export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <NumberField {...args} label="At the minimum" defaultValue={1} />
      <NumberField {...args} label="Invalid" isInvalid defaultValue={14} maxValue={undefined} errorMessage="We can ship at most 12 per order." />
      <NumberField {...args} label="Disabled" isDisabled />
      <NumberField {...args} label="Read only" isReadOnly />
      <NumberField {...args} label="Without steppers" hideStepper />
    </Stack>
  ),
};

/** Keyboard focus rings the field and its steppers as one control. */
export const Focus: Story = {
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Field-control').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: step with the arrow keys, jump to a limit with End, and type a value that is clamped on blur. */
export const KeyboardStep: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('textbox', { name: 'Quantity' });
    await userEvent.tab();
    await expect(input).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect(input).toHaveValue('3');
    await expect(args.onChange).toHaveBeenLastCalledWith(3);
    await userEvent.keyboard('{End}');
    await expect(input).toHaveValue('12');
    await expect(canvas.getByRole('button', { name: /Increase/ })).toBeDisabled();
    await userEvent.clear(input);
    await userEvent.type(input, '40');
    await userEvent.tab();
    await expect(input).toHaveValue('12');
    await userEvent.tab({ shift: true });
    await userEvent.keyboard('{ArrowDown}');
    await expect(input).toHaveValue('11');
  },
};
