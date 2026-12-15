import { BarChart, AreaChart, EmptyState, Icon, Link, Segment, SegmentedControl, Tab, TabList, TabPanel, Tabs, Text } from '@able.online/design/react';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { Panel, PanelSkeleton } from '../ui/bits';
import { useQueryParam } from '../app/router';
import { all, byId } from '../app/store';
import { moneyWhole, number, percent } from '../data/format';
import { DAY, NOW } from '../data/seed';
import { RANGES, usePeriod } from './Overview';

export function ReportsPage() {
  const [tab, setTab] = useQueryParam('tab', 'sales');
  const [range, setRange] = useQueryParam('range', '28');
  const days = Number(range in RANGES ? range : '28');
  const period = usePeriod(days);
  useTitle({ sales: 'Sales', delivery: 'Delivery', customers: 'Customers' }[tab] ?? 'Sales', 'Reports');

  const byCategory = new Map<string, number>();
  for (const o of period.now) for (const l of o.lines) {
    const category = byId('products', l.sku)?.category ?? 'Other';
    byCategory.set(category, (byCategory.get(category) ?? 0) + l.qty * l.price);
  }
  const categories = [...byCategory].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const total = [...byCategory.values()].reduce((a, b) => a + b, 0);
  const recent = all('shipments').filter((s) => s.dispatched > NOW - days * DAY);
  const carriers = [...new Set(recent.map((s) => s.carrier))].map((name) => {
    const list = recent.filter((s) => s.carrier === name);
    return { name, total: list.length, trouble: list.filter((s) => s.status === 'delayed' || s.status === 'exception').length };
  }).sort((a, b) => b.total - a.total);
  const worst = [...carriers].sort((a, b) => b.trouble - a.trouble)[0];
  const byCustomer = new Map<string, { value: number; count: number }>();
  for (const o of period.now) {
    const entry = byCustomer.get(o.customerId) ?? { value: 0, count: 0 };
    byCustomer.set(o.customerId, { value: entry.value + o.total, count: entry.count + 1 });
  }
  const top = [...byCustomer].sort((a, b) => b[1].value - a[1].value).slice(0, 10);

  return (
    <Screen id="reports" what="reports" skeleton={<PanelSkeleton label="reports" lines={9} />} header={
      <PageHeader title="Reports" actions={
        <SegmentedControl aria-label="Period" value={String(days)} onChange={(value) => setRange(value)}>
          {Object.entries(RANGES).map(([id, label]) => <Segment key={id} value={id}>{label}</Segment>)}
        </SegmentedControl>
      } />
    }>
      {(screen) => screen.empty ? <EmptyState icon={<Icon name="chart" />} title="Not enough to report on yet">Reports fill in after your first week of orders.</EmptyState> : (
        <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(String(key), { replace: true })}>
          <TabList aria-label="Reports"><Tab id="sales">Sales</Tab><Tab id="delivery">Delivery</Tab><Tab id="customers">Customers</Tab></TabList>
          <TabPanel id="sales">
            <div className="ws-Stack">
              <section className="ws-Panel ws-ChartPanel" aria-label="Order value">
                <AreaChart title={`Orders were worth ${moneyWhole(period.value)}`} formatValue={moneyWhole} labels={period.buckets.map((b) => b.label)} series={[{ name: 'Order value', values: period.buckets.map((b) => b.value) }]} />
              </section>
              <section className="ws-Panel ws-ChartPanel" aria-label="Categories">
                {screen.partial ? <RegionError what="sales by category" onRetry={screen.retry} /> : (
                  <BarChart title={categories[0] ? `${categories[0][0]} made up ${percent(Math.round((categories[0][1] / total) * 100))} of sales` : 'Sales by category'} formatValue={moneyWhole} labels={categories.map(([name]) => name)} series={[{ name: 'Sales', values: categories.map(([, value]) => Math.round(value)) }]} />
                )}
              </section>
            </div>
          </TabPanel>
          <TabPanel id="delivery">
            <section className="ws-Panel ws-ChartPanel" aria-label="Carriers">
              {screen.partial ? <RegionError what="carrier figures" onRetry={screen.retry} /> : (
                <BarChart title={worst?.trouble ? `${worst.name} has the most parcels delayed or stopped` : 'No parcels are delayed'} labels={carriers.map((c) => c.name)}
                  series={[{ name: 'Shipments', values: carriers.map((c) => c.total) }, { name: 'Delayed or stopped', values: carriers.map((c) => c.trouble) }]} />
              )}
            </section>
          </TabPanel>
          <TabPanel id="customers">
            <Panel title="Ten largest customers">
              <ol className="ws-Rows">
                {top.map(([id, { value, count }]) => (
                  <li key={id}><span className="ws-Two"><Link href={`/customers/${id}`}>{byId('customers', id)!.name}</Link><Text as="span" role="footnote" tone="secondary">{byId('customers', id)!.sector}</Text></span><Text as="span" tone="secondary">{number(count)} {count === 1 ? 'order' : 'orders'}</Text><span className="ws-number">{moneyWhole(value)}</span></li>
                ))}
              </ol>
            </Panel>
          </TabPanel>
        </Tabs>
      )}
    </Screen>
  );
}
