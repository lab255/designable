import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { Slider } from './Slider';

const meta = {
  title: 'Components/Slider',
  component: Slider,
  args: { label: 'Volume', defaultValue: 40, onChange: fn(), onChangeEnd: fn() },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 88vw)' }}><Story /></div>],
} satisfies Meta<typeof Slider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** An array value makes a range: two thumbs that cannot cross. */
export const Range: Story = {
  args: {
    label: 'Price',
    defaultValue: [40, 180],
    minValue: 0,
    maxValue: 250,
    step: 5,
    formatOptions: { style: 'currency', currency: 'GBP', maximumFractionDigits: 0 },
    thumbLabels: ['Lowest price', 'Highest price'],
  },
};

/** When the thumbs meet, each keeps its own outline and the one that can still move is on top. */
export const RangeClose: Story = {
  render: (args) => (
    <Stack gap="group">
      <Slider {...args} label="Close together" defaultValue={[48, 54]} thumbLabels={['From', 'To']} />
      <Slider {...args} label="Both at the maximum" defaultValue={[100, 100]} thumbLabels={['From', 'To']} />
    </Stack>
  ),
};

/** Ticks mark the steps; labels name the ones worth naming. */
export const Ticks: Story = {
  render: (args) => (
    <Stack gap="group">
      <Slider {...args} label="Text size" defaultValue={3} minValue={1} maxValue={5} ticks />
      <Slider {...args} label="Spindle speed" defaultValue={60} step={5} formatOptions={{ style: 'unit', unit: 'percent' }} ticks={[0, 25, 50, 75, 100]} tickLabels />
      <Slider
        {...args}
        label="Coolant"
        defaultValue={1}
        minValue={0}
        maxValue={2}
        showValue={false}
        ticks={[{ value: 0, label: 'Off' }, { value: 1, label: 'Mist' }, { value: 2, label: 'Flood' }]}
      />
    </Stack>
  ),
};

export const WithDescription: Story = {
  args: {
    label: 'Brightness',
    defaultValue: 0.7,
    minValue: 0,
    maxValue: 1,
    step: 0.01,
    formatOptions: { style: 'percent' },
    description: 'Dims automatically in a dark room.',
  },
};

export const States: Story = {
  render: (args) => (
    <Stack gap="group">
      <Slider {...args} label="At the minimum" defaultValue={0} />
      <Slider {...args} label="At the maximum" defaultValue={100} />
      <Slider {...args} label="Disabled" isDisabled />
      <Slider {...args} label="Disabled range" defaultValue={[20, 60]} isDisabled />
    </Stack>
  ),
};

/** Keyboard focus rings the thumb, which is what the arrow keys move. */
export const Focus: Story = {
  args: { label: 'Price', defaultValue: [30, 70] },
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Slider-thumb').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/** Journey: arrow keys step, Home and End jump, and the value is announced as it changes. */
export const KeyboardStep: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const slider = canvas.getByRole('slider', { name: 'Volume' });
    await userEvent.tab();
    await expect(slider).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(slider).toHaveValue('41');
    await expect(canvas.getByRole('status')).toHaveTextContent('41');
    await userEvent.keyboard('{End}');
    await expect(slider).toHaveValue('100');
    await userEvent.keyboard('{Home}{ArrowRight}{ArrowRight}');
    await expect(slider).toHaveValue('2');
    await userEvent.keyboard('{PageUp}');
    await expect(args.onChange).toHaveBeenLastCalledWith(12);
  },
};

/** Journey: each end of a range is its own named tab stop, and neither can pass the other. */
export const KeyboardRange: Story = {
  args: { label: 'Shift hours', defaultValue: [8, 10], minValue: 0, maxValue: 24, thumbLabels: ['Start', 'End'] },
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const start = canvas.getByRole('slider', { name: /Start/ });
    const end = canvas.getByRole('slider', { name: /End/ });
    await userEvent.tab();
    await expect(start).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
    await expect(start).toHaveValue('10');
    await userEvent.tab();
    await expect(end).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(end).toHaveValue('10');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}');
    await expect(end).toHaveValue('17');
  },
};
