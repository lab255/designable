import type { Meta, StoryObj } from '@storybook/react-vite';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Stage } from '../__fixtures__/brands';
import { FAQ, FAQItem } from './FAQ';

const meta = {
  title: 'Marketing/Sections/FAQ',
  component: FAQ,
  args: { title: 'Questions, answered', children: null },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof FAQ>;

export default meta;
type Story = StoryObj<typeof meta>;

const questions = (
  <>
    <FAQItem id="hardware" question="Which hardware does Meridian run on?">
      Any controller with an ARM Cortex-A or x86‑64 processor and a real-time Linux kernel. We test every release on the twelve boards listed in the documentation.
    </FAQItem>
    <FAQItem id="existing" question="Can I keep my existing drives?">
      Yes. Meridian speaks EtherCAT, CANopen and step/direction, which covers most drives made in the last fifteen years.
    </FAQItem>
    <FAQItem id="offline" question="What happens if the network goes down?">
      Nothing. The runtime never depends on the network to move a machine. Telemetry is buffered and sent when the connection returns.
    </FAQItem>
    <FAQItem id="safety" question="Is it certified for safety functions?">
      The safety core is certified to IEC 61508 SIL 3. The Plant plan includes the evidence pack your assessor will ask for.
    </FAQItem>
    <FAQItem id="trial" question="What does the trial include?">
      Everything in the Line plan for thirty days, on as many axes as you like. No card is needed to start.
    </FAQItem>
  </>
);

/** With room, the title stands beside the questions and stays while they scroll. The first answer starts open. */
export const Default: Story = {
  args: {
    index: '06',
    overline: 'FAQ',
    lead: 'The things machine builders ask before they start.',
    actions: <ButtonLink href="#contact" variant="link" iconEnd={<Icon name="arrow-right" data-flip="" />}>Ask an engineer</ButtonLink>,
    defaultExpanded: ['hardware'],
    children: questions,
  },
};

/** Centred, in a narrow column. */
export const Centered: Story = {
  args: { align: 'center', width: 'narrow', children: questions },
};
