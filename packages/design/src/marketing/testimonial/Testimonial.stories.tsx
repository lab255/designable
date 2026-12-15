import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stage } from '../__fixtures__/brands';
import { HaldenLogo } from '../__fixtures__/logos';
import { Quote, Testimonial, Testimonials } from './Testimonial';

const meta = {
  title: 'Marketing/Sections/Testimonials',
  component: Testimonial,
  args: { children: null, author: '' },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof Testimonial>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One customer, large. The quotation marks hang outside the text so its edge stays straight. */
export const Featured: Story = {
  args: {
    author: 'Ingrid Solheim',
    role: 'Head of Controls',
    logo: <HaldenLogo />,
    children: 'We replaced three controllers and a decade of ladder logic with Meridian. The line has not missed a cycle since March.',
  },
};

/** Several, as a wall of cards that flows into as many columns as fit. */
export const Wall: Story = {
  render: () => (
    <Testimonials align="center" overline="Families" title="Heard at the school gate">
      <Quote author="Amara Okafor" role="Mum of three, Leeds">I stopped being the family’s memory. That alone was worth it.</Quote>
      <Quote author="Tomás Rivera" role="Dad, two homes">Handover day used to mean six texts and one forgotten PE kit. Now it is just a day.</Quote>
      <Quote author="Priya Nair" role="Grandmother and Thursday pickup">It tells me when I am needed and where to stand. I have not been late once.</Quote>
    </Testimonials>
  ),
};
