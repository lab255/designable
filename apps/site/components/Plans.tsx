'use client';

import { useState } from 'react';
import { useKit } from '@able.online/design/react';
import { ComparisonTable, PricingTable, type BillingPeriod, type ComparisonGroup } from '@able.online/design/marketing';

/** Feature, then what Shelf, Store and Estate offer. */
type Line = [feature: string, shelf: string | boolean, store: string | boolean, estate: string | boolean];

const lines: Array<{ title: string; rows: Line[] }> = [
  { title: 'Readings', rows: [['Reading interval', '15 min', '5 min', '5 min'], ['History kept', '90 days', '5 years', 'As long as you need'], ['Fills in after an outage', true, true, true]] },
  { title: 'Alerts', rows: [['App and email', true, true, true], ['Phone calls', false, true, true], ['People in the order', '2', '10', 'Unlimited'], ['Early warning', false, true, true]] },
  { title: 'Records and audit', rows: [['Monthly record', true, true, true], ['Signed, with checksum', false, true, true], ['Yearly calibration', '£12 a tag', 'Included', 'Included, on site'], ['Audit log', false, false, true]] },
  { title: 'Running it', rows: [['Sites', '1', '10', 'Unlimited'], ['Readings API and webhooks', false, true, true], ['Single sign-on', false, false, true], ['Support', 'By email', 'Same day', 'Named contact']] },
];

const compare: ComparisonGroup[] = lines.map(({ title, rows }) => ({ title, rows: rows.map(([feature, shelf, store, estate]) => ({ feature, values: { shelf, store, estate } })) }));

/** The plans and the table under them, which always quote the same billing period. */
export function Plans() {
  const kit = useKit();
  const [period, setPeriod] = useState<BillingPeriod>('yearly');
  return (
    <>
      <PricingTable
        texture={kit.web.texture?.page === false || undefined}
        aria-labelledby="plans"
        padding="none"
        className="tw-Plans"
        currency="GBP"
        defaultPeriod="yearly"
        onPeriodChange={setPeriod}
        labels={{ yearly: 'Annual', saving: 'Save 17%' }}
        note="Prices exclude VAT. Tags are £39 each, once. Annual plans are billed for the year in advance."
        plans={[
          { id: 'shelf', name: 'Shelf', description: 'For a single café, clinic or lab bench.', price: 'Free', unit: 'for up to 3 tags', features: ['A reading every 15 minutes', 'App and email alerts', '90 days of history', 'A monthly record'], action: { label: 'Start with Shelf', href: '/contact?plan=shelf' } },
          { id: 'store', name: 'Store', description: 'For sites that are inspected, and stock that matters.', price: { monthly: 6, yearly: 5 }, unit: 'per tag / month', featuresLabel: 'Everything in Shelf, and', features: ['A reading every 5 minutes', 'Early warning and phone calls', 'Signed records, kept 5 years', 'Yearly calibration', 'Readings API and webhooks'], action: { label: 'Request a demo', href: '/contact?plan=store' }, featured: true, badge: 'Most sites' },
          { id: 'estate', name: 'Estate', description: 'For groups, hospitals and regulated networks.', price: 'Custom', unit: 'annual agreement', featuresLabel: 'Everything in Store, and', features: ['Unlimited sites', 'Single sign-on and audit log', 'Calibration at your site', 'A named person to call'], action: { label: 'Talk to us', href: '/contact?plan=estate' } },
        ]}
      />
      <ComparisonTable
        index="01"
        overline="Compare"
        title="Every plan, line by line"
        caption="What each Tarnwell plan includes"
        groups={compare}
        currency="GBP"
        period={period}
        plans={[
          { id: 'shelf', name: 'Shelf', price: 'Free', action: { label: 'Start', href: '/contact?plan=shelf' } },
          { id: 'store', name: 'Store', price: { monthly: 6, yearly: 5 }, unit: 'per tag / month', action: { label: 'Request a demo', href: '/contact?plan=store' }, featured: true },
          { id: 'estate', name: 'Estate', price: 'Custom', action: { label: 'Talk to us', href: '/contact?plan=estate' } },
        ]}
      />
    </>
  );
}
