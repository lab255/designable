import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stage } from '../__fixtures__/brands';
import { meridianLogos, tandemLogos } from '../__fixtures__/logos';
import { LogoCloud, Wordmark } from './LogoCloud';

const meta = {
  title: 'Marketing/Sections/LogoCloud',
  component: LogoCloud,
  args: {
    title: 'Running on production lines at',
    children: meridianLogos,
  },
  argTypes: { layout: { control: 'inline-radio', options: ['grid', 'marquee'] } },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof LogoCloud>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A ruled table of logos in a technical kit; a loose, centred row in a friendly one. */
export const Default: Story = {};

/** Long names break inside their own cell, however narrow the page. */
export const LongNames: Story = {
  args: {
    title: 'Watching over the stock at',
    children: ['Harbour Street Pharmacy', 'Northumberland Community Health', 'Ostra Robotics Manufacturing', 'Wissenschaftsgesellschaft', 'Fjord', 'St Aldhelm’s Hospital Trust']
      .map((name, at) => <Wordmark key={name} mark={(['ring', 'diamond', 'bars', 'circle', 'square'] as const)[at % 5]}>{name}</Wordmark>),
  },
};

/** More logos than fit: they pass on a loop that can always be paused, and stand still in kits and for readers that ask for no motion. */
export const AsMarquee: Story = {
  args: {
    layout: 'marquee',
    title: 'Loved by families who use',
    children: tandemLogos,
  },
};
