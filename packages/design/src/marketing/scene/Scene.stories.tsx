import type { Meta, StoryObj } from '@storybook/react-vite';
import { Container, Stack } from '../../react/layout/Layout';
import { Heading, Text } from '../../react/text/Text';
import { Artwork } from '../media/Artwork';
import { MediaFrame } from '../media/MediaFrame';
import { Spacer } from '../__fixtures__/brands';
import { PinnedScene, SceneLayer, ScrollZoom } from './Scene';

const meta = {
  title: 'Marketing/Motion/ScrollZoom',
  component: PinnedScene,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof PinnedScene>;

export default meta;
type Story = StoryObj<typeof meta>;

const scene = (
  <>
    <Spacer size="60vh">Scroll down into the scene. It holds while the picture settles, then lets go.</Spacer>
    <PinnedScene length={1.25} aria-label="The control loop">
      <Container style={{ display: 'grid', justifyItems: 'center', gap: 'var(--able-space-xl)' }}>
        <SceneLayer effect="exit" end={0.25} style={{ textAlign: 'center' }}>
          <Text role="overline">Runtime</Text>
        </SceneLayer>
        <ScrollZoom from={1.6} end={0.8} style={{ inlineSize: 'min(100%, 50rem)' }}>
          <MediaFrame chrome="window" title="axis-04 · position" ratio="16 / 9" elevation="floating" label="Position trace for axis four">
            <Artwork kind="chart" fill />
          </MediaFrame>
        </ScrollZoom>
        <SceneLayer start={0.6} end={0.9}>
          <Stack gap="xs" align="center" style={{ textAlign: 'center' }}>
            <Heading level={2} role="title1">Eight thousand corrections a second</Heading>
            <Text tone="secondary">And not one of them late.</Text>
          </Stack>
        </SceneLayer>
      </Container>
    </PinnedScene>
    <Spacer size="80vh">The page carries on.</Spacer>
  </>
);

/**
 * The signature product-page move: the section pins, the picture starts
 * oversized and settles into place, and the caption arrives once it has.
 * Zoom and pin length are multiplied by the kit's expression: a product
 * kit pins for half as long; a machine kit does not pin at all.
 */
export const PinnedSceneStory: Story = {
  name: 'Pinned scene',
  render: () => scene,
};

/** `timeline="view"`: no pin. The picture grows into place as it rises to the middle of the viewport. */
export const Unpinned: Story = {
  render: () => (
    <Container width="narrow">
      <Spacer size="90vh">Scroll down.</Spacer>
      <ScrollZoom timeline="view" from={0.86}>
        <MediaFrame chrome="browser" title="meridian.example/fleet" ratio="16 / 10" label="Fleet overview">
          <Artwork kind="dashboard" fill />
        </MediaFrame>
      </ScrollZoom>
      <Spacer size="90vh" />
    </Container>
  ),
};

/** The pinned scene on the script fallback. */
export const ScriptFallback: Story = {
  render: () => <div data-able-scroll="js">{scene}</div>,
};
