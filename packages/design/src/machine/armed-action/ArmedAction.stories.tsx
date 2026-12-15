import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { ArmedAction } from './ArmedAction';

const meta = {
  title: 'Machine/ArmedAction',
  component: ArmedAction,
  args: { label: 'Start cycle', onAction: fn() },
  decorators: [(Story) => <div style={{ inlineSize: 'min(21rem, 100%)', minInlineSize: 0 }}><Story /></div>],
} satisfies Meta<typeof ArmedAction>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Armed: Story = {
  args: { timeoutMs: 7000 },
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(panel.getByRole('status')).toHaveTextContent('Armed');
    await expect(panel.getByRole('button', { name: 'Start cycle' })).toBeEnabled();
  },
};

export const Disabled: Story = { args: { isDisabled: true } };
export const Expiry: Story = {
  args: { timeoutMs: 300 },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('status')).toHaveTextContent('Armed');
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Start cycle' })).toHaveFocus();
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Disarmed'));
    await expect(canvas.getByRole('button', { name: 'Arm Start cycle' })).toHaveFocus();
  },
};

export const Keyboard: Story = {
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement.querySelector<HTMLElement>('.sb-cell') ?? canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Arm Start cycle' })).toHaveFocus();
    await userEvent.keyboard('{Enter}{Escape}');
    await expect(canvas.getByRole('status')).toHaveTextContent('Disarmed');
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(args.onAction).toHaveBeenCalledOnce();
  },
};
