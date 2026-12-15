import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonLink } from '../../react/button/Button';
import { Container, Inline, Stack } from '../../react/layout/Layout';
import { Heading, Text } from '../../react/text/Text';
import { Spacer } from '../__fixtures__/brands';
import { ScrollProgress } from '../scroll-progress/ScrollProgress';
import { StickyHeader, StickySection } from './Sticky';

const meta = {
  title: 'Marketing/Motion/StickyHeader',
  component: StickyHeader,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof StickyHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

const specs: Array<[string, string]> = [
  ['Control loop', '8 kHz, jitter under 4 µs'],
  ['Axes', 'Unlimited; 64 per controller'],
  ['Fieldbus', 'EtherCAT, CANopen, Step/Dir'],
  ['Planner', 'Jerk-limited, look-ahead 512 segments'],
  ['Feedback', 'Incremental, absolute, resolver'],
  ['Safety', 'STO, SS1, SLS to SIL 3'],
  ['Update', 'Signed, staged, atomic with rollback'],
  ['Telemetry', '1 kHz traces, 13 months retained'],
  ['Latency budget', '125 µs, end to end'],
  ['Supply', '24 V DC, 9 W'],
  ['Operating range', '-20 to 60 °C'],
  ['Enclosure', 'IP20, DIN rail'],
];

const table = (
  <Stack as="dl" gap="none">
    {specs.map(([term, value]) => (
      <Inline key={term} justify="between" gap="xl" style={{ paddingBlock: 'var(--able-space-lg)', borderBlockEnd: 'var(--able-stroke-hairline) solid var(--able-color-separator)' }}>
        <Text as="dt" tone="secondary">{term}</Text>
        <Text as="dd" numeric style={{ margin: 0 }}>{value}</Text>
      </Inline>
    ))}
  </Stack>
);

/**
 * The header stays while its section is read, and leaves with it. Once
 * stuck it draws a rule beneath itself; the hairline along its lower edge
 * shows how far through the section you are.
 */
export const Default: Story = {
  render: () => (
    <Container width="narrow">
      <Spacer size="50vh">Scroll down.</Spacer>
      <StickySection aria-labelledby="specs">
        <StickyHeader>
          <Inline justify="between" style={{ paddingBlock: 'var(--able-space-md)' }}>
            <Heading id="specs" level={2} role="title3">Specifications</Heading>
            <ButtonLink href="#datasheet" size="small">Datasheet</ButtonLink>
          </Inline>
          <ScrollProgress source="section" />
        </StickyHeader>
        {table}
        {table}
      </StickySection>
      <Spacer size="100vh">The header has gone with its section.</Spacer>
    </Container>
  ),
};
