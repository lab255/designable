import { useMemo } from 'react';
import { ButtonLink, EmptyState, Icon, LineChart, Link, Segment, SegmentedControl, StatCard, Text } from '@able.online/design/react';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { Panel, PanelSkeleton, useMedia } from '../ui/bits';
import { useQueryParam } from '../app/router';
import { all, useData } from '../app/store';
import { ago, longDate, moneyShort, moneyWhole, number, percent, shortDate } from '../data/format';
import { issues } from '../data/labels';
import { DAY, NOW, WAREHOUSES } from '../data/seed';
import type { Order, OrderIssue } from '../data/types';
import { customerName, isLate } from './Orders';

export const RANGES = { '7': 'Week', '28': '4 weeks', '84': '12 weeks' } as const;
export type Range = keyof typeof RANGES;

/** Whole-period figures, and the same figures for the period before. */
export function usePeriod(days: number) {
  const version = useData();
  return useMemo(() => {
    const end = NOW;
    const start = end - days * DAY;
    const inside = (at: number, from: number, to: number) => at > from && at <= to;
    const orders = all('orders').filter((o) => o.status !== 'cancelled');
    const shipments = all('shipments');
    const now = orders.filter((o) => inside(o.placed, start, end));
    const before = orders.filter((o) => inside(o.placed, start - days * DAY, start));
    const points = days === 7 ? 7 : days === 28 ? 4 : 6;
    const size = (days * DAY) / points;
    const buckets = Array.from({ length: points }, (_, i) => {
      const from = start + i * size;
      return {
        label: size === DAY ? new Intl.DateTimeFormat('en-GB', { weekday: 'short', timeZone: 'UTC' }).format(from + size) : shortDate(from + size),
        orders: orders.filter((o) => inside(o.placed, from, from + size)).length,
        shipped: shipments.filter((s) => inside(s.dispatched, from, from + size)).length,
        value: Math.round(orders.filter((o) => inside(o.placed, from, from + size)).reduce((sum, o) => sum + o.total, 0)),
      };
    });
    const value = (list: Order[]) => list.reduce((sum, o) => sum + o.total, 0);
    return { now, before, buckets, value: value(now), valueBefore: value(before), version };
  }, [days, version]);
}

export function delta(now: number, before: number): { direction: 'up' | 'down' | 'steady'; label: string } {
  const change = before ? Math.round(((now - before) / before) * 100) : 0;
  return { direction: change > 0 ? 'up' : change < 0 ? 'down' : 'steady', label: `${percent(Math.abs(change))} on the period before` };
}

export function OverviewPage() {
  useTitle('Overview');
  const narrow = useMedia('(max-width: 639px)');
  const [range, setRange] = useQueryParam('range', '28');
  const days = Number(range in RANGES ? range : '28');
  const period = usePeriod(days);
  const orders = all('orders');
  const stuck = orders.filter((o) => o.issue && (o.status === 'failed' || o.status === 'on-hold'));
  const failed = stuck.filter((o) => o.status === 'failed').sort((a, b) => a.promised - b.promised);
  const late = orders.filter(isLate).length;
  const placed = period.buckets.reduce((n, b) => n + b.orders, 0);
  const shipped = period.buckets.reduce((n, b) => n + b.shipped, 0);
  const keeping = shipped >= placed * 0.9;
  const reasons = (Object.keys(issues) as OrderIssue[]).map((issue) => ({ issue, count: stuck.filter((o) => o.issue === issue).length })).sort((a, b) => b.count - a.count);
  const most = Math.max(1, ...reasons.map((r) => r.count));
  const names: Record<OrderIssue, string> = { address: 'Address', payment: 'Payment', customs: 'Customs papers', stock: 'Stock', credit: 'Credit limit' };

  return (
    <Screen id="overview" what="the overview" header={
      <PageHeader title="Overview" meta={longDate(NOW)} actions={
        <SegmentedControl aria-label="Period" value={String(days)} onChange={(value) => setRange(value)}>
          {Object.entries(RANGES).map(([id, label]) => <Segment key={id} value={id}>{label}</Segment>)}
        </SegmentedControl>
      } />
    } skeleton={<div className="ws-Stack"><div className="ws-Stats">{[0, 1, 2, 3].map((i) => <PanelSkeleton key={i} label="figures" lines={3} />)}</div><PanelSkeleton label="charts" lines={8} /></div>}>
      {(screen) => screen.empty ? (
        <EmptyState icon={<Icon name="grid" />} title="Your day starts here" action={<ButtonLink variant="solid" href="/welcome">Set up your workspace</ButtonLink>}>
          Once orders come in, this page shows how many, what is stuck and whether dispatch is keeping up.
        </EmptyState>
      ) : (
        <div className="ws-Overview">
          <section aria-label="Key figures" className="ws-Stats">
            <StatCard label="Orders" value={number(period.now.length)} delta={delta(period.now.length, period.before.length)} />
            <StatCard label="Order value" value={(narrow ? moneyShort : moneyWhole)(period.value)} delta={delta(period.value, period.valueBefore)} />
            <StatCard label="Orders stuck now" value={number(stuck.length)} sparkline={<Link href="/orders?status=attention">See what is stuck</Link>} />
            <StatCard label="Past their promised day" value={number(late)} sparkline={<Link href="/orders?due=late&sort=promised">See late orders</Link>} />
          </section>
          <div className="ws-Split">
            <Panel title="Failed orders" aside={<Link href="/orders?status=failed">All failed</Link>}>
              {failed.length ? (
                <ul className="ws-Rows">
                  {failed.slice(0, 6).map((o) => (
                    <li key={o.id}>
                      <span className="ws-Two"><Link href={`/orders/${o.id}`}>{o.id}</Link><Text as="span" role="footnote" tone="secondary">{customerName(o)}</Text></span>
                      <span className="ws-Rows-reason">{names[o.issue!]}</span>
                      <Text as="span" role="callout" tone="secondary" numeric>{ago(o.placed)}</Text>
                    </li>
                  ))}
                </ul>
              ) : <EmptyState icon={<Icon name="success" />} title="Nothing has failed">Every order since this morning went through.</EmptyState>}
            </Panel>
            <Panel title="Why orders are stuck">
              {screen.partial ? <RegionError what="the breakdown" onRetry={screen.retry} /> : (
                <ul className="ws-Reasons">
                  {reasons.map((r) => (
                    <li key={r.issue}>
                      <Link href={`/orders?issue=${r.issue}`}>{names[r.issue]}</Link>
                      <span className="ws-Reasons-bar" aria-hidden="true"><span style={{ inlineSize: `${(r.count / most) * 100}%` }} /></span>
                      <span className="ws-number">{number(r.count)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
          <section className="ws-Panel ws-ChartPanel" aria-label="Orders and dispatches">
            {screen.partial ? <RegionError what="dispatch figures" onRetry={screen.retry} /> : (
              <LineChart title={keeping ? 'Dispatch is keeping up with orders' : 'Dispatch is falling behind orders'} labels={period.buckets.map((b) => b.label)}
                series={[{ name: 'Ordered', values: period.buckets.map((b) => b.orders) }, { name: 'Dispatched', values: period.buckets.map((b) => b.shipped) }]} />
            )}
          </section>
          <Panel title="Warehouses today">
            <ul className="ws-Rows">
              {WAREHOUSES.map((w) => {
                const open = orders.filter((o) => o.warehouse === w && ['confirmed', 'picking'].includes(o.status));
                const express = open.filter((o) => o.service === 'Express').length;
                return (
                  <li key={w}>
                    <span className="ws-Two"><Link href={`/orders?warehouse=${w.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase()}&status=confirmed`}>{w}</Link><Text as="span" role="footnote" tone="secondary">Cut-off {w === 'Bristol' ? '16:00' : w === 'Rotterdam' ? '17:30' : '15:00'}</Text></span>
                    <span>{number(open.length)} to pick</span>
                    <Text as="span" tone="secondary">{number(express)} express</Text>
                  </li>
                );
              })}
            </ul>
          </Panel>
        </div>
      )}
    </Screen>
  );
}
