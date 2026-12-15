import type { Meta, StoryObj } from '@storybook/react-vite';
import { Grid, Stack } from '../../react/layout/Layout';
import { Surface } from '../../react/surface/Surface';
import { Heading, Text } from '../../react/text/Text';
import { Spacer } from '../__fixtures__/brands';
import { Reveal, RevealGroup } from './Reveal';

const meta = {
  title: 'Marketing/Motion/Reveal',
  component: Reveal,
  argTypes: {
    from: { control: 'inline-radio', options: ['up', 'down', 'start', 'end', 'scale', 'fade'] },
    when: { control: 'inline-radio', options: ['visible', 'load'] },
  },
} satisfies Meta<typeof Reveal>;

export default meta;
type Story = StoryObj<typeof meta>;

const card = (title: string, body: string) => (
  <Surface variant="raised" padding="xl">
    <Stack gap="xs">
      <Heading level={3} role="headline">{title}</Heading>
      <Text tone="secondary">{body}</Text>
    </Stack>
  </Surface>
);

/**
 * `when="load"` plays as the story opens. It is a CSS animation, so it
 * runs before any JavaScript and ends in the page's resting state.
 */
export const OnLoad: Story = {
  args: { when: 'load', from: 'up' },
  render: (args) => (
    <Reveal {...args} style={{ inlineSize: 'min(22rem, 88vw)' }}>
      {card('Shipped on Tuesday', 'The release went out to every machine on the line overnight. Nothing stopped.')}
    </Reveal>
  ),
};

const directions = ['up', 'down', 'start', 'end', 'scale', 'fade'] as const;

/** Six ways in. Travel is never more than `--able-motion-distance`; `start` and `end` follow the reading direction. */
export const Directions: Story = {
  render: () => (
    <Grid columns={3} gap="lg" style={{ inlineSize: 'min(100%, 44rem)' }}>
      {directions.map((from, index) => (
        <Reveal key={from} when="load" from={from} delay={index}>
          <Surface padding="lg"><Text mono role="footnote">{`from="${from}"`}</Text></Surface>
        </Reveal>
      ))}
    </Grid>
  ),
};

/**
 * The default: content below the fold is revealed once, as you scroll to
 * it. Content already on screen when the page opens is left alone.
 */
export const OnScroll: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Stack gap="none" style={{ padding: 'var(--able-space-gutter)' }}>
      <Spacer size="100vh">Scroll down. The card below arrives once, when it is a little way into view.</Spacer>
      <Reveal style={{ inlineSize: 'min(100%, 26rem)', marginInline: 'auto' }}>
        {card('Arrives once', 'Scroll back up and down again: it stays put. A reveal introduces content; it does not perform every time it passes.')}
      </Reveal>
      <Spacer size="60vh" />
    </Stack>
  ),
};

/** A group reveals its children in order. The stagger stops growing after the sixth, so a long list never keeps anyone waiting. */
export const Staggered: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <Stack gap="none" style={{ padding: 'var(--able-space-gutter)' }}>
      <Spacer size="100vh">Scroll down to a staggered group.</Spacer>
      <RevealGroup as={Grid} columns={3} gap="lg">
        {card('Plan', 'Trajectories solved ahead of time, jerk-limited.')}
        {card('Run', 'An 8 kHz loop that holds its deadline.')}
        {card('Watch', 'Every axis, every machine, one timeline.')}
        {card('Update', 'Signed releases, staged across the fleet.')}
        {card('Recover', 'A rollback is one command and ninety seconds.')}
        {card('Prove', 'An evidence pack your assessor can read.')}
      </RevealGroup>
      <Spacer size="60vh" />
    </Stack>
  ),
};
