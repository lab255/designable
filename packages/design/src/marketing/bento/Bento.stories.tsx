import type { Meta, StoryObj } from '@storybook/react-vite';
import { Artwork } from '../media/Artwork';
import { MediaFrame } from '../media/MediaFrame';
import { Stage } from '../__fixtures__/brands';
import { Bento, BentoCell } from './Bento';

const meta = {
  title: 'Marketing/Sections/Bento',
  component: Bento,
  args: { children: null },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof Bento>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Unequal cells, the main idea in the widest. Each picture is inset from the sides and runs off the bottom of its cell. */
export const Default: Story = {
  render: (args) => (
    <Bento
      {...args}
      index="03"
      overline="Fleet"
      title="See every machine. Change any of them."
      lead="Telemetry, updates and diagnostics for the whole fleet, from one place."
    >
      <BentoCell span={4} overline="Telemetry" title="Every axis on one timeline" description="Position, torque and following error at a kilohertz, kept for thirteen months.">
        <MediaFrame chrome="window" title="line-3 · press-07" ratio="16 / 10" elevation="flat"><Artwork kind="dashboard" fill /></MediaFrame>
      </BentoCell>
      <BentoCell span={2} overline="Updates" title="Signed, staged, reversible" description="Roll out to one machine, then ten, then all of them.">
        <MediaFrame ratio="16 / 10" elevation="flat"><Artwork kind="rollout" fill /></MediaFrame>
      </BentoCell>
      <BentoCell span={2} overline="Diagnostics" title="The fault, and the second before it" description="A trace is captured around every fault, automatically.">
        <MediaFrame ratio="16 / 10" elevation="flat"><Artwork kind="chart" fill /></MediaFrame>
      </BentoCell>
      <BentoCell span={4} overline="Planning" title="Tune once, deploy everywhere" description="A tuning found on the bench is a file. Review it, version it, ship it to the fleet.">
        <MediaFrame ratio="16 / 10" elevation="flat"><Artwork kind="path" fill /></MediaFrame>
      </BentoCell>
    </Bento>
  ),
};
