import type { Meta, StoryObj } from '@storybook/react-vite';
import { TexturePage } from '../../foundations/__fixtures__/TexturePage';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Artwork } from '../media/Artwork';
import { DeviceFrame, MediaFrame } from '../media/MediaFrame';
import { meridian, MeridianMark, Spacer, Stage } from '../__fixtures__/brands';
import { Tilt } from '../tilt/Tilt';
import { SiteHeader } from '../site-header/SiteHeader';
import { Hero } from './Hero';

const meta = {
  title: 'Marketing/Sections/Hero',
  component: Hero,
  args: {
    overline: 'Meridian Runtime 4',
    title: ['Motion control,', 'to the microsecond.'],
    lead: 'A deterministic runtime for machine builders. Plan the move once, and every axis arrives together, on every machine you ship.',
    actions: (
      <>
        <ButtonLink href="#start" variant="solid" size="large" iconEnd={<Icon name="arrow-right" data-flip="" />}>Start building</ButtonLink>
        <ButtonLink href="#docs" variant="outline" size="large">Read the docs</ButtonLink>
      </>
    ),
    note: 'Free for up to four axes. No card needed.',
  },
  argTypes: { layout: { control: 'inline-radio', options: ['centered', 'split', 'zoom'] } },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof Hero>;

export default meta;
type Story = StoryObj<typeof meta>;

const shot = (
  <MediaFrame chrome="browser" title="meridian.example/fleet" ratio="16 / 9" elevation="floating" label="The Meridian fleet view: every axis on one timeline">
    <Artwork kind="dashboard" fill />
  </MediaFrame>
);

/** Everything on the centre line. The parts arrive in order as the page paints; the picture drifts a little as the hero leaves. */
export const Centered: Story = {
  args: { layout: 'centered', media: shot },
};

/** Words and picture side by side when there is room, stacked when there is not. */
export const Split: Story = {
  args: {
    layout: 'split',
    overline: 'New: two homes, one week',
    title: ['The calendar', 'your family', 'actually reads.'],
    lead: 'Pickups, practice, dinner at Gran’s. Tandem keeps the whole household in step, and tells the right person at the right time.',
    actions: (
      <>
        <ButtonLink href="#get" variant="solid" size="large">Get Tandem free</ButtonLink>
        <ButtonLink href="#how" variant="link" iconEnd={<Icon name="arrow-right" data-flip="" />}>See how it works</ButtonLink>
      </>
    ),
    note: 'Free for one household, for good.',
    media: (
      <Tilt style={{ inlineSize: 'min(100%, 17rem)' }}>
        <DeviceFrame label="Tandem on a phone: this week at a glance"><Artwork kind="phone" /></DeviceFrame>
      </Tilt>
    ),
  },
};

/** Words only: for a page whose product is not a picture. */
export const TextOnly: Story = {
  args: { layout: 'centered', note: undefined },
};

/**
 * The section pins and the picture, half as large again at first, settles
 * into place as you scroll. In a product kit the pin is half as long; in a
 * machine kit, and under reduced motion, there is no pin and no zoom.
 */
export const Zoom: Story = {
  parameters: { layout: 'fullscreen' },
  args: { layout: 'zoom', media: shot, mediaRatio: 1.62, note: undefined },
  decorators: [(Story) => <><Story /><Spacer size="100vh">The page carries on from here.</Spacer></>],
};

/** The texture reaches behind the sticky header. In technical kits the twelve columns take the grid's place. */
export const Texture: Story = {
  args: { texture: 'grid', media: shot },
  render: args => (
    <TexturePage texture={{ kind: 'dots', page: false }}>
      <SiteHeader brand={<MeridianMark />} brandHref="#top" items={meridian.nav} />
      <Hero {...args} />
    </TexturePage>
  ),
};
