import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonLink } from '../../react/button/Button';
import { Container, Stack } from '../../react/layout/Layout';
import { Heading, Text } from '../../react/text/Text';
import { meridian, MeridianMark, Stage, tandem, TandemMark } from '../__fixtures__/brands';
import { SiteHeader } from './SiteHeader';

const meta = {
  title: 'Marketing/Sections/SiteHeader',
  component: SiteHeader,
  args: {
    brand: <MeridianMark />,
    brandLabel: 'Meridian home',
    brandHref: '#',
    items: meridian.nav,
    actions: (
      <>
        <ButtonLink href="#signin" variant="ghost" size="small">Sign in</ButtonLink>
        <ButtonLink href="#start" variant="solid" size="small">Start building</ButtonLink>
      </>
    ),
  },
} satisfies Meta<typeof SiteHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * It answers to its own width: with room it shows the navigation and the
 * actions; without, they move into a menu. In the six-kit view every cell
 * is narrow, so you see the collapsed bar.
 */
export const Default: Story = {
  args: { sticky: false },
  decorators: [(Story) => <Stage><Story /></Stage>],
};

/** A friendly brand, with fewer links. */
export const Friendly: Story = {
  args: {
    sticky: false,
    brand: <TandemMark />,
    brandLabel: 'Tandem home',
    items: tandem.nav,
    actions: <ButtonLink href="#get" variant="solid" size="small">Get Tandem</ButtonLink>,
  },
  decorators: [(Story) => <Stage><Story /></Stage>],
};

const article = [
  'At the top of the page the header has no ground of its own: it is part of the hero.',
  'Scroll, and it gains a translucent ground and a rule beneath it, or a shadow in a kit with depth, so the page can pass under it and the navigation stays legible.',
  'Where the browser supports scroll timelines this is CSS alone. Elsewhere a small listener does the same job, and with no script at all the ground is simply always there.',
];

/** Sticky, on a real page. Clear at the top; translucent, with a rule under it, once content scrolls beneath. */
export const OnScroll: Story = {
  parameters: { layout: 'fullscreen' },
  args: { skipTo: '#main' },
  render: (args) => (
    <>
      <SiteHeader {...args} />
      <Container as="main" id="main" width="prose" style={{ paddingBlock: 'var(--able-space-4xl)' }}>
        <Stack gap="xl">
          <Heading level={1} role="display2">Clear at the top, grounded on scroll</Heading>
          {[...article, ...article, ...article, ...article].map((text, index) => <Text key={index} role="lead" tone="secondary">{text}</Text>)}
        </Stack>
      </Container>
    </>
  ),
};
