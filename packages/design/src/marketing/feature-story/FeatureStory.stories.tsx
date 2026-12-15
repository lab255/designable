import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Artwork } from '../media/Artwork';
import { DeviceFrame, MediaFrame } from '../media/MediaFrame';
import { Stage } from '../__fixtures__/brands';
import { FeatureStory, StoryChapter } from './FeatureStory';

const meta = {
  title: 'Marketing/Sections/FeatureStory',
  component: FeatureStory,
  args: { children: null },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof FeatureStory>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Chapters alternate sides. Each arrives as it is scrolled to: the words
 * in order, the picture from its own edge. A technical kit numbers the
 * chapters and rules them apart.
 */
export const Default: Story = {
  render: (args) => (
    <FeatureStory {...args} index="02" overline="How it works" title="From a drawing to a moving machine">
      <StoryChapter
        overline="Plan"
        title="Describe the move, not the motors"
        points={['Jerk-limited, by default', 'Blends corners without stopping', 'Checks every limit before it runs']}
        action={<ButtonLink href="#planner" variant="link" iconEnd={<Icon name="arrow-right" data-flip="" />}>About the planner</ButtonLink>}
        media={<MediaFrame chrome="window" title="pick-and-place.mdn" ratio="4 / 3" label="A motion program in the editor"><Artwork kind="code" fill /></MediaFrame>}
      >
        Write where the tool should go and how fast. Meridian works out what each axis must do to get it there together.
      </StoryChapter>
      <StoryChapter
        overline="Run"
        title="Watch it hold the line"
        points={['Following error under 2 µm', 'Trace any signal at 1 kHz']}
        media={<MediaFrame chrome="window" title="axis-04 · following error" ratio="4 / 3" label="Following error over one cycle"><Artwork kind="chart" fill /></MediaFrame>}
      >
        The runtime executes the plan on a fixed clock and reports how closely each axis followed it, cycle by cycle.
      </StoryChapter>
    </FeatureStory>
  ),
};

/** The same pattern for a consumer product, with a device as the picture. */
export const WithDevices: Story = {
  render: (args) => (
    <FeatureStory {...args} align="center" overline="How it works" title="Three small habits that change the week">
      <StoryChapter
        title="Put it in once"
        media={<div style={{ display: 'grid', justifyItems: 'center' }}><DeviceFrame label="Today, with swimming up next" style={{ inlineSize: '15rem' }}><Artwork kind="phone" /></DeviceFrame></div>}
      >
        Add swimming on Thursdays and everyone who needs to know, knows. No group chat required.
      </StoryChapter>
      <StoryChapter
        title="See who has got it"
        points={['Each pickup has a name on it', 'Swap with one tap']}
        media={<MediaFrame ratio="4 / 3" label="The week view, with a name on each event"><Artwork kind="week" fill /></MediaFrame>}
      >
        Every event has an owner. When plans change, hand it over and Tandem tells them.
      </StoryChapter>
    </FeatureStory>
  ),
};
