import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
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

/**
 * It pauses under the pointer, while anything inside it has keyboard focus,
 * and from its own button. In still kits and under reduced motion it is a
 * static, wrapped row with no button, because there is nothing to pause.
 */
export const Default: Story = {
  render: (args) => <Marquee {...args}>{logos}</Marquee>,
};

/** Travelling the other way, faster. */
export const Reversed: Story = {
  args: { direction: 'end', speed: 80 },
  render: (args) => <Marquee {...args}>{logos}</Marquee>,
};

/** Journey: reach the pause control with Tab and stop the motion with Space. */
export const KeyboardPause: Story = {
  tags: ['!autodocs'],
  render: (args) => <Marquee {...args}>{logos}</Marquee>,
  play: async ({ canvasElement }) => {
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
