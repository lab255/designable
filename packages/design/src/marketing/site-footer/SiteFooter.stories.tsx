import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { meridian, MeridianMark, Stage, tandem, TandemMark } from '../__fixtures__/brands';
import { SiteFooter } from './SiteFooter';

const meta = {
  title: 'Marketing/Sections/SiteFooter',
  component: SiteFooter,
  args: {
    brand: <MeridianMark />,
    tagline: 'Deterministic motion control for the people who build machines.',
    groups: meridian.footer,
    legal: '© 2026 Meridian Motion AS. Org. no. 912 345 678.',
    legalLinks: [{ label: 'Privacy', href: '#privacy' }, { label: 'Terms', href: '#terms' }, { label: 'Security', href: '#security' }],
  },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof SiteFooter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Each column of links is its own navigation landmark, named by its heading. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('contentinfo')).toBeVisible();
    for (const group of meridian.footer) {
      await expect(canvas.getByRole('navigation', { name: group.title })).toBeVisible();
    }
  },
};

export const Compact: Story = {
  args: {
    brand: <TandemMark />,
    tagline: 'A shared calendar for busy households.',
    groups: tandem.footer,
    legal: '© 2026 Tandem Home Ltd.',
    legalLinks: [{ label: 'Privacy', href: '#privacy' }, { label: 'Terms', href: '#terms' }],
  },
};
