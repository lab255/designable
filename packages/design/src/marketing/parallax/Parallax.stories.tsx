import type { Meta, StoryObj } from '@storybook/react-vite';
import { Container, Stack } from '../../react/layout/Layout';
import { Heading, Text } from '../../react/text/Text';
import { Artwork } from '../media/Artwork';
import { DeviceFrame, MediaFrame } from '../media/MediaFrame';
import { Spacer } from '../__fixtures__/brands';
import { Parallax, ParallaxLayer } from './Parallax';

const meta = {
  title: 'Marketing/Motion/Parallax',
  component: Parallax,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Parallax>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Three planes at three depths. The window sits behind the page and falls
 * back; the phone sits in front and runs ahead. Where the browser has
 * scroll timelines this is CSS on the compositor and no script runs.
 */
export const Layers: Story = {
  render: () => (
    <Container>
      <Spacer size="80vh">Scroll down.</Spacer>
      <Parallax style={{ display: 'grid', alignItems: 'center', minBlockSize: '34rem' }}>
        <ParallaxLayer depth={0.14} style={{ gridArea: '1 / 1', inlineSize: 'min(100%, 46rem)', justifySelf: 'start' }}>
          <MediaFrame chrome="window" title="Tandem" ratio="16 / 10" elevation="raised" label="The week view">
            <Artwork kind="week" fill />
          </MediaFrame>
        </ParallaxLayer>
        <ParallaxLayer depth={-0.1} style={{ gridArea: '1 / 1', justifySelf: 'end', inlineSize: 'min(40%, 15rem)' }}>
          <DeviceFrame label="Today, on a phone"><Artwork kind="phone" /></DeviceFrame>
        </ParallaxLayer>
      </Parallax>
      <Spacer size="90vh" />
    </Container>
  ),
};

/** A clipped scene with one layer that fills it: a picture with depth inside its frame. */
export const InsideAFrame: Story = {
  render: () => (
    <Container width="narrow">
      <Spacer size="80vh">Scroll down.</Spacer>
      <MediaFrame ratio="21 / 9" label="An abstract field">
        <Parallax clip style={{ position: 'absolute', inset: 0 }}>
          <ParallaxLayer depth={0.2} cover><Artwork kind="field" fill /></ParallaxLayer>
        </Parallax>
      </MediaFrame>
      <Spacer size="90vh" />
    </Container>
  ),
};

/** `range="exit"` holds still until the scene begins to leave: for a hero, which is on screen from the start. */
export const OnExit: Story = {
  render: () => (
    <Container>
      <Stack gap="xl" align="center" style={{ paddingBlock: 'var(--able-space-4xl)', textAlign: 'center' }}>
        <Heading level={1} role="display2">A week you can see coming</Heading>
        <Text role="lead" tone="secondary">The picture below drifts as it leaves, as though it sat a little behind the page.</Text>
        <Parallax range="exit" depth={0.12} style={{ inlineSize: 'min(100%, 52rem)' }}>
          <MediaFrame chrome="browser" title="tandem.example/week" ratio="16 / 10" elevation="floating" label="The week view">
            <Artwork kind="week" fill />
          </MediaFrame>
        </Parallax>
      </Stack>
      <Spacer size="120vh" />
    </Container>
  ),
};

/** The same scene driven by the script fallback, as in a browser without scroll timelines. It should look identical. */
export const ScriptFallback: Story = {
  ...Layers,
  decorators: [(Story) => <div data-able-scroll="js"><Story /></div>],
};
