import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { meridian, Stage, tandem } from '../__fixtures__/brands';
import { PricingTable, type BillingPeriod } from '../pricing/PricingTable';
import { ComparisonTable } from './ComparisonTable';

const meta = {
  title: 'Marketing/Sections/ComparisonTable',
  component: ComparisonTable,
  args: {
    title: 'Compare the plans',
    lead: 'Everything in Meridian, line by line.',
    caption: 'Meridian plans compared',
    plans: meridian.compare.plans,
    groups: meridian.compare.groups,
    padding: 'compact',
    onPlanChange: fn(),
    stickyOffset: '0px',
  },
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof ComparisonTable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Three plans. With room, every plan is a column; without, one plan at a time. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const table = within(canvasElement).getAllByRole('table', { name: 'Meridian plans compared' })[0]!;
    await expect(within(table).getAllByRole('rowheader').length).toBeGreaterThan(0);
    const row = within(table).getByRole('row', { name: /Control plane on your premises/ });
    // Included and not included are words, not only glyphs.
    await expect(within(row).getAllByRole('img', { name: /^(Included|Not included)$/ }).length).toBeGreaterThan(0);
  },
};

export const TwoPlans: Story = {
  args: { title: 'Which one is for you?', lead: undefined, align: 'center', width: 'narrow', caption: 'Tandem plans compared', currency: 'GBP', ...tandem.compare },
};

function PricingAndComparison() {
  const [period, setPeriod] = useState<BillingPeriod>('yearly');
  return (
    <>
      <PricingTable title="Pay for the axes you run" plans={meridian.plans} padding="compact" labels={{ saving: 'Save 17%' }} onPeriodChange={setPeriod} />
      <ComparisonTable title="Compare the plans" caption="Meridian plans compared" padding="compact" stickyOffset="0px" period={period} {...meridian.compare} />
    </>
  );
}

/** Under a `PricingTable`: pass its period on, and the two never disagree about a price. */
export const WithPricing: Story = {
  render: () => <PricingAndComparison />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', { name: 'Meridian plans compared' });
    await expect(within(table).getByRole('columnheader', { name: /Line/ })).toHaveTextContent('$15');
    await userEvent.click(canvas.getByRole('radio', { name: 'Monthly' }));
    await expect(within(table).getByRole('columnheader', { name: /Line/ })).toHaveTextContent('$18');
  },
};

/** Four plans need more room, and switch with a Select where there is none: four segments would be cut short on a phone. */
export const FourPlans: Story = {
  args: {
    plans: [meridian.compare.plans[0]!, { id: 'workshop', name: 'Workshop', price: '$8', unit: 'per axis', action: { label: 'Start a trial', href: '#workshop' } }, ...meridian.compare.plans.slice(1)],
    groups: meridian.compare.groups.map((group) => ({ ...group, rows: group.rows.map((row) => ({ ...row, values: { ...row.values, workshop: row.values.bench } })) })),
  },
};

/** On a phone: one plan, and a control that swaps it, by keyboard. */
export const OnePlanAtATime: Story = {
  decorators: [(Story) => <div style={{ inlineSize: 'min(100%, 24rem)', marginInline: 'auto' }}><Story /></div>],
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const table = canvas.getByRole('table', { name: 'Meridian plans compared' });
    // The featured plan first, and the others are out of the table altogether.
    await expect(within(table).getByRole('columnheader', { name: /Line/ })).toBeVisible();
    await expect(within(table).queryByRole('columnheader', { name: /Plant/ })).not.toBeInTheDocument();
    await expect(within(table).getByRole('row', { name: /Response time/ })).toHaveTextContent('One business day');

    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Line' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(args.onPlanChange).toHaveBeenLastCalledWith('plant');
    await expect(within(table).getByRole('columnheader', { name: /Plant/ })).toBeVisible();
    await expect(within(table).getByRole('row', { name: /Response time/ }).querySelector('[data-shown]')).toHaveTextContent('One hour');
  },
};
