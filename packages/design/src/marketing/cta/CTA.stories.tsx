import type { Meta, StoryObj } from '@storybook/react-vite';
import { TexturePage } from '../../foundations/__fixtures__/TexturePage';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Stage } from '../__fixtures__/brands';
import { CTA } from './CTA';

const actions = (
  <>
    <ButtonLink href="#start" variant="solid" size="large" iconEnd={<Icon name="arrow-right" data-flip="" />}>Start building</ButtonLink>
    <ButtonLink href="#contact" variant="outline" size="large">Talk to an engineer</ButtonLink>
  </>
);

const meta = {
  title: 'Marketing/Sections/CTA',
  component: CTA,
  args: {
    title: 'Put it on the bench this afternoon',
    lead: 'Flash a controller, wire one axis, and run your first planned move in under an hour.',
    actions,
    note: 'Free for up to four axes.',
  },
  argTypes: {
    layout: { control: 'inline-radio', options: ['band', 'panel'] },
    align: { control: 'inline-radio', options: ['start', 'center'] },
    tone: { control: 'inline-radio', options: ['plain', 'muted', 'inverse'] },
  },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof CTA>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A band across the page, centred. */
export const Default: Story = {};

/** Inverse: a dark band that closes the page. Buttons and text re-solve for the dark ground on their own. */
export const Inverse: Story = { args: { tone: 'inverse' } };

/** Start-aligned: the words on one side, the action across from them. */
export const StartAligned: Story = { args: { align: 'start', tone: 'muted', overline: 'Get started' } };

/** A contained panel, for a page that ends softly. */
export const Panel: Story = {
  args: {
    layout: 'panel',
    tone: 'inverse',
    title: 'A calmer week starts on Sunday night',
    lead: 'Set up your household in five minutes. Everyone else joins with a link.',
    actions: <ButtonLink href="#get" variant="solid" size="large">Get Tandem free</ButtonLink>,
    note: 'Free for one household, for good.',
  },
};

/** Only the closing band asks for the pattern. Its light ink comes from the inverse scheme. */
export const Texture: Story = {
  args: { tone: 'inverse', texture: true },
  render: args => (
    <TexturePage texture={{ kind: 'dots', page: false }}>
      <CTA {...args} />
    </TexturePage>
  ),
};
