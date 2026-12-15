import type { Meta, StoryObj } from '@storybook/react-vite';
import { Container, Stack } from '../../react/layout/Layout';
import { Heading, Text } from '../../react/text/Text';
import { ScrollProgress } from './ScrollProgress';

const meta = {
  title: 'Marketing/Motion/ScrollProgress',
  component: ScrollProgress,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof ScrollProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

const paragraphs = [
  'A motion controller has one job that matters more than all the others: to be on time. A trajectory that is correct but late is wrong, because the machine has already moved.',
  'Meridian plans every move ahead of time and hands the runtime a schedule it can keep. The runtime does no allocation, takes no locks and never waits on the network.',
  'When something does go wrong, a drive faults or a cable is pulled, the controller has a decision ready. It was computed along with the move, not after the fault.',
  'That is the whole idea. Everything else, the fleet view, the update system, the evidence pack, is there so that you can trust it at scale.',
];

/** Fixed to the top of the window, filling as the page is read. It reflects scroll position rather than animating, so it stays in still kits. */
export const Page: Story = {
  render: () => (
    <>
      <ScrollProgress />
      <Container width="prose" style={{ paddingBlock: 'var(--able-space-4xl)' }}>
        <Stack gap="xl">
          <Heading level={1} role="display3">On being on time</Heading>
          {[...paragraphs, ...paragraphs, ...paragraphs].map((text, index) => <Text key={index} role="lead">{text}</Text>)}
        </Stack>
      </Container>
    </>
  ),
};

/** The same bar on the script fallback. */
export const ScriptFallback: Story = {
  render: (args, context) => <div data-able-scroll="js">{Page.render!(args, context)}</div>,
};
