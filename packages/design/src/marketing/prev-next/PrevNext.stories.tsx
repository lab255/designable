import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Stage } from '../__fixtures__/brands';
import { PrevNext } from './PrevNext';

const meta = {
  title: 'Marketing/Article/PrevNext',
  component: PrevNext,
  args: {
    previous: { title: 'What Meridian is', href: '#what' },
    next: { title: 'Tune an axis on the bench', href: '#tune' },
  },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof PrevNext>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Previous What Meridian is' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Next Tune an axis on the bench' })).toHaveFocus();
  },
};

/** The first page of a set: there is nothing before it, and “Next” keeps its side. */
export const FirstPage: Story = { args: { previous: undefined } };
