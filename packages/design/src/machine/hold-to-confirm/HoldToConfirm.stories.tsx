import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { HoldToConfirm } from './HoldToConfirm';

const meta = {
  title: 'Machine/HoldToConfirm',
  component: HoldToConfirm,
  args: { label: 'stop line', onConfirm: fn() },
  decorators: [(Story) => <div style={{ inlineSize: 'min(21rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof HoldToConfirm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/** Keep the physical press down so the progress ring can be inspected. */
export const Holding: Story = {
  args: { holdMs: 5000 },
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement);
    const keyboard = userEvent.setup();
    await keyboard.tab();
    await keyboard.keyboard('[Space>]');
    await expect(panel.getByRole('button', { name: 'Hold to stop line' })).toHaveFocus();
  },
};

export const Disabled: Story = { args: { isDisabled: true } };
export const Alternative: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(args.onConfirm).not.toHaveBeenCalled();
    await expect(canvas.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Confirm stop line' })).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(args.onConfirm).toHaveBeenCalledOnce();
    await expect(canvas.getByRole('button', { name: 'Hold to stop line' })).toHaveFocus();
  },
};

export const Cancel: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const operator = userEvent.setup();
    await operator.tab();
    await operator.keyboard('[Space>]{Escape}[/Space]');
    await expect(args.onConfirm).not.toHaveBeenCalled();
    await expect(canvas.queryByRole('button', { name: 'Confirm stop line' })).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Hold to stop line' })).toHaveFocus();
  },
};

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    const hold = canvas.getByRole('button', { name: /Hold to stop line/ });
    await userEvent.tab();
    await expect(hold).toHaveFocus();
    const keyboard = userEvent.setup();
    await keyboard.keyboard('[Space>]');
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Release to confirm'), { timeout: 3000 });
    await expect(args.onConfirm).not.toHaveBeenCalled();
    await keyboard.keyboard('[/Space]');
    await expect(args.onConfirm).toHaveBeenCalledOnce();
  },
};
