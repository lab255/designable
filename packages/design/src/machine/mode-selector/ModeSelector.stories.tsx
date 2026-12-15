import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { ModeSelector } from './ModeSelector';

const meta = {
  title: 'Machine/ModeSelector',
  component: ModeSelector,
  args: { defaultValue: 'off', onChange: fn() },
  decorators: [(Story) => <div style={{ inlineSize: 'min(20rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof ModeSelector>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const ManualOnly: Story = { args: { defaultValue: 'manual', disabledModes: ['auto'] } };
export const Disabled: Story = { args: { isDisabled: true, disabledReason: 'Stop the cycle before changing mode.' } };

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Off' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('radio', { name: 'Manual' })).toBeChecked();
    await expect(args.onChange).toHaveBeenCalledWith('manual');
  },
};
