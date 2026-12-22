import type { Meta, StoryObj } from '@storybook/react-vite';
import { TexturePage } from '../../foundations/__fixtures__/TexturePage';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Stage } from '../__fixtures__/brands';
import { Section, SectionHeader } from './Section';

const meta = {
  title: 'Marketing/Sections/Section',
  component: Section,
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
  argTypes: {
    tone: { control: 'inline-radio', options: ['plain', 'muted', 'inverse'] },
    padding: { control: 'inline-radio', options: ['none', 'compact', 'regular'] },
  },
} satisfies Meta<typeof Section>;

export default meta;
type Story = StoryObj<typeof meta>;

const header = (
  <SectionHeader
    index="02"
    overline="Platform"
    title="One runtime, from the bench to the plant"
    lead="The controller you prototype on is the controller you ship. Nothing is rewritten on the way to production."
    actions={<ButtonLink href="#platform" variant="link" iconEnd={<Icon name="arrow-right" data-flip="" />}>How the runtime works</ButtonLink>}
  />
);

/**
 * The shell every page section is built on. Under a technical kit it draws
 * the page's structure: a rule across the top, guide lines down the edges
 * of the grid, crop marks where they cross, and the index numeral beside
 * the overline. Under a friendly kit none of that exists.
 */
export const Default: Story = {
  args: { padding: 'compact', 'aria-label': 'Platform' },
  render: (args) => <Section {...args}>{header}</Section>,
};

/** Three grounds. `inverse` is always dark: every token beneath it re-resolves, so nothing on it needs restyling. */
export const Tones: Story = {
  render: () => (
    <>
      <Section padding="compact" aria-label="Plain">{header}</Section>
      <Section padding="compact" tone="muted" aria-label="Muted">{header}</Section>
      <Section padding="compact" tone="inverse" aria-label="Inverse">{header}</Section>
    </>
  ),
};

/** A centred header, for a section whose content is symmetrical. */
export const Centered: Story = {
  render: () => (
    <Section padding="compact" aria-label="Centred">
      <SectionHeader align="center" overline="Families" title="Made for the people who hold a household together" lead="Parents, step-parents, grandparents, the neighbour who does Thursdays." />
    </Section>
  ),
};

/**
 * Three narrow rooms for the same section, on one screen. Its type, its gutters and
 * its rhythm come from the room it is given and not from the window, so it
 * can be placed in a column, a preview or a split view.
 */
export const InANarrowColumn: Story = {
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 17rem), 1fr))', gap: 'var(--able-space-lg)', alignItems: 'start' }}>
      <Section aria-label="One">{header}</Section>
      <Section tone="muted" aria-label="Two">{header}</Section>
      <Section tone="inverse" aria-label="Three">{header}</Section>
    </div>
  ),
};

/** The first two bands share a pitch and origin. The third shuts out the page. The last paints its own dark grid. */
export const Texture: Story = {
  render: () => (
    <TexturePage texture="dots">
      <Section padding="compact">{header}</Section>
      <Section padding="compact">
        <SectionHeader index="03" overline="Drives" title="A drive for each axis" lead="Mix rotary and linear motors on the same bus." />
      </Section>
      <Section padding="compact" texture={false}>
        <SectionHeader index="04" overline="Service" title="Read the last move" lead="Inspect the trace down to the encoder tick." />
      </Section>
      <Section padding="compact" tone="muted" texture="dots">
        <Section padding="none">
          <ButtonLink href="#examples" tone="neutral" variant="ghost">Browse sample traces</ButtonLink>
        </Section>
      </Section>
      <Section padding="compact" tone="inverse" texture="grid">
        <SectionHeader index="05" overline="Support" title="Bring a trace to the lab" lead="Book a session with a motion engineer." />
      </Section>
    </TexturePage>
  ),
};
