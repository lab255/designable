import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { meridian, Stage, tandem } from '../__fixtures__/brands';
import { PricingTable } from './PricingTable';

const meta = {
  title: 'Marketing/Sections/PricingTable',
  component: PricingTable,
  args: {
    index: '05',
    overline: 'Pricing',
    title: 'Pay for the axes you run',
    lead: 'Start on the bench for nothing. Move to a plan when the machine goes into production.',
    plans: meridian.plans,
    labels: { saving: 'Save 17%' },
    note: 'Prices exclude tax. Billed in US dollars.',
    onPeriodChange: fn(),
  },
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof PricingTable>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Three plans and a billing choice. The choice is a radio group: arrow keys
 * move between monthly and yearly and the prices follow. The featured plan
 * carries the one solid call to action.
 */
export const Default: Story = {};

/** Two plans, centred, starting on monthly. */
export const TwoPlans: Story = {
  args: {
    index: undefined,
    align: 'center',
    title: 'Free for your household. A\u00a0little more for everyone else.',
    lead: undefined,
    plans: tandem.plans,
    currency: 'GBP',
    defaultPeriod: 'monthly',
    labels: { saving: '2 months free' },
    note: 'Cancel whenever you like. Your calendar stays yours.',
    width: 'narrow',
  },
};
