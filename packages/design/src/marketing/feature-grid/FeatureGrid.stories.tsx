import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stage } from '../__fixtures__/brands';
import { Feature, FeatureGrid } from './FeatureGrid';

const meta = {
  title: 'Marketing/Sections/FeatureGrid',
  component: FeatureGrid,
  args: { children: null },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof FeatureGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Six parallel points. Ruled cells in a technical kit; cards in a friendly one. */
export const Default: Story = {
  render: (args) => (
    <FeatureGrid
      {...args}
      index="01"
      overline="Runtime"
      title="Built to keep its deadline"
      lead="Every part of Meridian exists to make one promise true: the move you planned is the move the machine makes."
    >
      <Feature icon="clock" title="Hard real time">An 8 kHz loop with jitter under four microseconds, measured on the hardware you ship.</Feature>
      <Feature icon="chart" title="Planned ahead">Jerk-limited trajectories solved before the first step, with 512 segments of look-ahead.</Feature>
      <Feature icon="shield" title="Safe by construction">Safe torque off, safe stop and safely limited speed, certified to SIL 3.</Feature>
      <Feature icon="layers" title="One codebase">The same runtime on the bench controller and on the plant floor. Nothing is ported.</Feature>
      <Feature icon="globe" title="Fleet aware">Signed updates staged across a thousand machines, with a rollback that takes ninety seconds.</Feature>
      <Feature icon="code" title="Open interfaces">EtherCAT, CANopen and step/direction out of the box, and a C API for everything else.</Feature>
    </FeatureGrid>
  ),
};

/** Four across, without icons or a header: a strip of reassurances. */
export const FourAcross: Story = {
  render: (args) => (
    <FeatureGrid {...args} columns={4} padding="compact" aria-label="Why families choose Tandem">
      <Feature title="Private by default">Your calendar is yours. We never sell it and we cannot read it.</Feature>
      <Feature title="Works with what you have">Brings in Google, Apple and Outlook calendars, and keeps them in step.</Feature>
      <Feature title="On every device">Phone, tablet, laptop and the old iPad on the fridge.</Feature>
      <Feature title="No adverts, ever">Tandem is paid for by the families who use it.</Feature>
    </FeatureGrid>
  ),
};
