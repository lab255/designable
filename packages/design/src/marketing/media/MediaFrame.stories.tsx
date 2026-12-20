import type { Meta, StoryObj } from '@storybook/react-vite';
import { Grid, Inline, Stack } from '../../react/layout/Layout';
import { Text } from '../../react/text/Text';
import { Stage } from '../__fixtures__/brands';
import { Artwork, type ArtworkKind } from './Artwork';
import { DeviceFrame, MediaFrame } from './MediaFrame';

const meta = {
  title: 'Marketing/Media/MediaFrame',
  component: MediaFrame,
  args: { chrome: 'browser', title: 'meridian.example/fleet', ratio: '16 / 10', elevation: 'floating', label: 'Fleet overview' },
  argTypes: {
    chrome: { control: 'inline-radio', options: ['none', 'window', 'browser'] },
    elevation: { control: 'inline-radio', options: ['flat', 'raised', 'floating'] },
  },
} satisfies Meta<typeof MediaFrame>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A product shot in a browser. The picture is drawn from tokens, so it is always in the kit's colours and scheme. */
export const Default: Story = {
  render: (args) => (
    <MediaFrame {...args} style={{ inlineSize: 'min(100%, 40rem)' }}>
      <Artwork kind="dashboard" fill />
    </MediaFrame>
  ),
};

/** The three kinds of chrome. */
export const Chrome: Story = {
  decorators: [(Story) => <Stage><Story /></Stage>],
  render: () => (
    <Grid minColumnWidth="16rem" gap="xl">
      <MediaFrame chrome="none" ratio="16 / 10" label="A chart"><Artwork kind="chart" fill /></MediaFrame>
      <MediaFrame chrome="window" title="controller.rs" ratio="16 / 10" label="Source code"><Artwork kind="code" fill /></MediaFrame>
      <MediaFrame chrome="browser" title="meridian.example" ratio="16 / 10" label="An abstract field"><Artwork kind="field" fill /></MediaFrame>
    </Grid>
  ),
};

/** Rounded hardware, including in a technical kit. */
export const Devices: Story = {
  render: () => (
    <Inline gap="3xl" align="end" justify="center">
      <DeviceFrame label="Tandem on a phone" style={{ inlineSize: '13rem' }}><Artwork kind="phone" /></DeviceFrame>
      <DeviceFrame device="tablet" label="A production line on a tablet" style={{ inlineSize: '20rem' }}><Artwork kind="dashboard" fill /></DeviceFrame>
      <div style={{ inlineSize: '26rem', maxInlineSize: '100%' }}>
        <DeviceFrame device="laptop" label="Fleet activity on a laptop"><Artwork kind="chart" fill /></DeviceFrame>
      </div>
    </Inline>
  ),
};

const kinds: ArtworkKind[] = ['dashboard', 'chart', 'code', 'path', 'rollout', 'week', 'digest', 'field'];
const screens: ArtworkKind[] = ['phone', 'handover'];

/** Every placeholder. Use them where a real product shot will go. */
export const Placeholders: Story = {
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
  render: () => (
    <Grid minColumnWidth="20rem" gap="xl">
      {kinds.map((kind) => (
        <Stack key={kind} gap="xs">
          <MediaFrame ratio="16 / 10" elevation="flat" label={`Placeholder: ${kind}`}><Artwork kind={kind} fill /></MediaFrame>
          <Text role="footnote" tone="secondary" mono>{`kind="${kind}"`}</Text>
        </Stack>
      ))}
      {screens.map((kind) => (
        <Stack key={kind} gap="xs" align="center">
          <DeviceFrame label={`Placeholder: ${kind}`} style={{ inlineSize: '15rem' }}><Artwork kind={kind} /></DeviceFrame>
          <Text role="footnote" tone="secondary" mono>{`kind="${kind}"`}</Text>
        </Stack>
      ))}
    </Grid>
  ),
};
