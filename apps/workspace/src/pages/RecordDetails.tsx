import {
  Badge, Breadcrumb, Breadcrumbs, ButtonLink, EmptyState, Icon, Link, ProgressBar, PropertyList, StatCard, Tab, TabList, TabPanel, Tabs, Text, Timeline, type IconName,
} from '@able.online/design/react';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { Panel, PanelSkeleton, PersonName, Status } from '../ui/bits';
import { useQueryParam } from '../app/router';
import { all, byId, useData } from '../app/store';
import { ago, amount, dateTime, mediumDate, money, moneyWhole, number, plural } from '../data/format';
import { customerStatus, orderStatus, shipmentStatus } from '../data/labels';
import { DAY, HOUR, NOW } from '../data/seed';
import { customerName } from './Orders';
import { NotFound } from './NotFound';

export function CustomerDetail({ id }: { id: string }) {
  useData();
  const customer = byId('customers', id);
  const [tab, setTab] = useQueryParam('tab', 'orders');
  useTitle(customer?.name ?? 'Customer not found', 'Customers');
  if (!customer) return <NotFound what={`customer ${id}`} back={{ href: '/customers', label: 'All customers' }} />;
  const orders = all('orders').filter((o) => o.customerId === id);
  const year = orders.filter((o) => o.status !== 'cancelled').reduce((sum, o) => sum + o.total, 0);
  const used = customer.creditLimit ? (customer.balance / customer.creditLimit) * 100 : 0;
  const messages = all('inbox').filter((c) => c.customerId === id);
  return (
    <Screen id={`customer-${id}`} what="this customer" skeleton={<div className="ws-Split"><PanelSkeleton label="customer" lines={8} /><PanelSkeleton label="details" lines={5} /></div>} header={
      <PageHeader
        breadcrumbs={<Breadcrumbs><Breadcrumb><Link href="/customers">Customers</Link></Breadcrumb><Breadcrumb><Link>{customer.name}</Link></Breadcrumb></Breadcrumbs>}
        title={customer.name} status={<Status of={customerStatus} value={customer.status} />} meta={`${customer.sector}, ${customer.city}. Customer since ${mediumDate(customer.since)}`}
        actions={<ButtonLink variant="solid" href={`/orders/new?customer=${id}`} iconStart={<Icon name="add" />}>New order</ButtonLink>} />
    }>
      {(screen) => (
        <div className="ws-Split">
          <div className="ws-Stack">
            <div className="ws-Stats">
              <StatCard label="Orders since April" value={number(orders.length)} />
              <StatCard label="Spent since April" value={moneyWhole(year)} />
              <StatCard label="Average order" value={moneyWhole(orders.length ? year / orders.length : 0)} />
            </div>
            <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(String(key), { replace: true })}>
              <TabList aria-label="Customer sections"><Tab id="orders">Orders <Badge>{orders.length}</Badge></Tab><Tab id="messages">Messages <Badge>{messages.length}</Badge></Tab></TabList>
              <TabPanel id="orders">
                {orders.length ? (
                  <>
                    <ul className="ws-Rows">
                      {orders.slice(0, 10).map((o) => (
                        <li key={o.id}>
                          <span className="ws-Two"><Link href={`/orders/${o.id}`}>{o.id}</Link><Text as="span" role="footnote" tone="secondary">{ago(o.placed)}, {plural(o.lines.length, 'item')}</Text></span>
                          <span className="ws-Rows-end"><Status of={orderStatus} value={o.status} /><span className="ws-number">{amount(o.total)}</span></span>
                        </li>
                      ))}
                    </ul>
                    {orders.length > 10 && <ButtonLink variant="ghost" tone="accent" href={`/orders?q=${encodeURIComponent(customer.name)}`}>See all {orders.length} orders</ButtonLink>}
                  </>
                ) : <EmptyState icon={<Icon name="package" />} title="No orders yet">{customer.name} has not bought anything so far.</EmptyState>}
              </TabPanel>
              <TabPanel id="messages">
                {messages.length ? (
                  <ul className="ws-Rows">{messages.map((c) => (
                    <li key={c.id}><span className="ws-Two"><Link href={`/inbox?status=${c.status}&open=${c.id}`}>{c.subject}</Link><Text as="span" role="footnote" tone="secondary">{c.contact}, {ago(c.updated)}</Text></span><PersonName id={c.assigneeId} /></li>
                  ))}</ul>
                ) : <EmptyState icon={<Icon name="message" />} title="No messages">Anything {customer.name} writes to the order desk shows here.</EmptyState>}
              </TabPanel>
            </Tabs>
          </div>
          <aside className="ws-Aside" aria-label="Customer details">
            <Panel title="Credit">
              {screen.partial ? <RegionError what="credit from accounting" onRetry={screen.retry} /> : (
                <div className="ws-Stack">
                  <ProgressBar label="Credit used" value={Math.min(100, used)} valueLabel={`${Math.round(used)}%`} />
                  <Text role="callout" tone="secondary">{money(customer.balance)} owed against a limit of {moneyWhole(customer.creditLimit)}.{used > 100 ? ' New orders are held until finance releases them.' : ''}</Text>
                </div>
              )}
            </Panel>
            <Panel title="Details">
              <PropertyList items={[
                { label: 'Email', value: customer.email, copyValue: customer.email }, { label: 'Phone', value: customer.phone, copyValue: customer.phone }, { label: 'Country', value: customer.country },
                { label: 'Manager', value: <PersonName id={customer.ownerId} /> }, { label: 'Number', value: customer.id },
              ]} />
            </Panel>
          </aside>
        </div>
      )}
    </Screen>
  );
}

export function ShipmentDetail({ id }: { id: string }) {
  useData();
  const s = byId('shipments', id);
  useTitle(s?.id ?? 'Shipment not found', 'Shipments');
  if (!s) return <NotFound what={`shipment ${id}`} back={{ href: '/shipments', label: 'All shipments' }} />;
  const order = byId('orders', s.orderId)!;
  const events: Array<{ id: string; at: number; title: string; icon: IconName; detail?: string }> = [{ id: 'label', at: s.dispatched - 2 * HOUR, title: 'Label printed', icon: 'tag', detail: s.from }];
  if (s.status !== 'label-created') events.push({ id: 'out', at: s.dispatched, title: `Collected by ${s.carrier}`, icon: 'truck', detail: s.from });
  if (!['label-created'].includes(s.status)) events.push({ id: 'hub', at: Math.min(s.dispatched + 9 * HOUR, NOW), title: 'Sorted at the hub', icon: 'warehouse', detail: 'Utrecht' });
  if (s.status === 'delayed') events.push({ id: 'late', at: Math.min(s.dispatched + 20 * HOUR, NOW), title: 'Running late', icon: 'warning', detail: 'The carrier expects to deliver one working day later than planned.' });
  if (s.status === 'exception') events.push({ id: 'stop', at: Math.min(s.dispatched + 20 * HOUR, NOW), title: 'Stopped at the depot', icon: 'danger', detail: 'Nobody was there to sign for it. The carrier needs a new delivery day.' });
  if (s.status === 'out-for-delivery') events.push({ id: 'van', at: NOW - 2 * HOUR, title: 'Out for delivery', icon: 'truck', detail: s.to });
  if (s.status === 'delivered') events.push({ id: 'done', at: s.eta, title: 'Delivered and signed for', icon: 'check', detail: s.to });
  return (
    <Screen id={`shipment-${id}`} what="this shipment" skeleton={<div className="ws-Split"><PanelSkeleton label="shipment" lines={6} /><PanelSkeleton label="details" lines={5} /></div>} header={
      <PageHeader breadcrumbs={<Breadcrumbs><Breadcrumb><Link href="/shipments">Shipments</Link></Breadcrumb><Breadcrumb><Link>{s.id}</Link></Breadcrumb></Breadcrumbs>}
        title={s.id} status={<Status of={shipmentStatus} value={s.status} />} meta={`${s.carrier}, ${s.from} to ${s.to}`} actions={<ButtonLink href={`/orders/${s.orderId}`}>Open order</ButtonLink>} />
    }>
      {(screen) => (
        <div className="ws-Split">
          <Panel title="Journey">
            {screen.partial ? <RegionError what={`tracking from ${s.carrier}`} onRetry={screen.retry} /> : (
              <Timeline events={events.reverse().map((e) => ({ id: e.id, title: e.title, icon: e.icon, time: dateTime(e.at), dateTime: new Date(e.at).toISOString(), detail: e.detail && <Text as="p" role="callout">{e.detail}</Text> }))} />
            )}
          </Panel>
          <aside className="ws-Aside" aria-label="Shipment details">
            <Panel title="Details">
              <PropertyList items={[
                { label: 'Customer', value: <Link href={`/customers/${s.customerId}`}>{customerName(s)}</Link> }, { label: 'Order', value: <Link href={`/orders/${s.orderId}`}>{s.orderId}</Link> },
                { label: 'Expected', value: `${mediumDate(s.eta)}${s.eta < NOW - DAY && s.status !== 'delivered' ? ', overdue' : ''}` }, { label: 'Parcels', value: number(s.parcels) }, { label: 'Weight', value: `${s.weight.toFixed(1)} kg` }, { label: 'Service', value: order.service },
                { label: 'Tracking', value: s.id.replace('SH-', 'QS7'), copyValue: s.id.replace('SH-', 'QS7') },
              ]} />
            </Panel>
          </aside>
        </div>
      )}
    </Screen>
  );
}
