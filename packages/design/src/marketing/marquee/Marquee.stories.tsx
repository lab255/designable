import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Stage } from '../__fixtures__/brands';
import { meridianLogos } from '../__fixtures__/logos';
import { Marquee } from './Marquee';

const meta = {
  title: 'Marketing/Motion/Marquee',
  component: Marquee,
  args: { label: 'Customers', children: null },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof Marquee>;

export default meta;
type Story = StoryObj<typeof meta>;

const logos = meridianLogos.map((logo) => (
  <span key={logo.key} style={{ color: 'var(--able-color-secondary-label)' }}>{logo}</span>
));

/** Hover or focus slows the logos. Tap the row, or press Space or Enter, to pause it until asked to resume. */
export const Default: Story = {
  render: (args) => <Marquee {...args}>{logos}</Marquee>,
};

export const KeyboardRow: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Customers' });
    await expect(within(group).queryByRole('button')).toBeNull();
    if (group.closest('[data-able-expression="still"]') || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      await expect(group).not.toHaveAttribute('tabindex');
      return;
    }
    await waitFor(() => expect(group).toHaveAttribute('tabindex', '0'));
    await userEvent.tab();
    await expect(group).toHaveFocus();
    await userEvent.keyboard(' ');
    await userEvent.tab();
    await expect(group).not.toHaveFocus();
    await expect(group).toHaveAttribute('data-paused');
    await userEvent.tab({ shift: true });
    await userEvent.keyboard('{Enter}');
    await expect(group).not.toHaveAttribute('data-paused');
  },
};

/** Travelling the other way, faster. */
export const Reversed: Story = {
  args: { direction: 'end', speed: 80 },
  render: (args) => <Marquee {...args}>{logos}</Marquee>,
};

/** Journey: reach the pause control with Tab and stop the motion with Space. */
export const KeyboardPause: Story = {
  args: { pauseControl: true },
  tags: ['!autodocs'],
  render: (args) => <Marquee {...args}>{logos}</Marquee>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Customers' });
    // The second copy exists only to close the loop: it is not exposed twice.
    await expect(within(group).getAllByText('Halden', { ignore: '[aria-hidden] *' })).toHaveLength(1);

    // A still kit, or a reader who asked for less motion, gets a static row: nothing moves, so there is nothing to pause.
    const still = group.closest('[data-able-expression="still"]') != null || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (still) {
      await expect(canvas.queryByRole('button', { name: 'Pause' })).toBeNull();
      return;
    }

    const pause = canvas.getByRole('button', { name: 'Pause' });
    await userEvent.tab();
    await expect(pause).toHaveFocus();
    await expect(pause).toHaveAttribute('aria-pressed', 'false');
    await userEvent.keyboard(' ');
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await expect(group).toHaveAttribute('data-paused');
  },
};
