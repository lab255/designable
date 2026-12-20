'use client';

import { AgentMarker, AgentDiff, useAgentTarget } from '@able.online/design/agent';
import { useState } from 'react';
import {
  Badge, Banner, Breadcrumb, Breadcrumbs, Button, ButtonLink, Cell, Column, EmptyState, Icon, Link, Menu, MenuItem, MenuTrigger, Popover,
  PropertyList, Row, Skeleton, Tab, Table, TableBody, TableHeader, TabList, TabPanel, Tabs, Text, TextField, Timeline,
} from '@able.online/design/react';
import { PageHeader, Screen, RegionError, useTitle } from '../ui/Screen';
import { Panel, PanelSkeleton, PersonName, Status } from '../ui/bits';
import { useQueryParam } from '../app/router';
import { all, byId, done, save, toasts, update, useData } from '../app/store';
import { ago, amount, dateTime, longDate, money, number, plural } from '../data/format';
import { issues, orderStatus, shipmentStatus } from '../data/labels';
import { HOUR, ME, NOW } from '../data/seed';
import type { Order } from '../data/types';
import { customerName, isLate, LateBadge, resolveIssue } from './Orders';
import { NotFound } from './NotFound';

interface Comment { id: string; who: string; at: number; text: string }
const COMMENTS = 'quayside.comments';
function readComments(id: string): Comment[] {
  try {
    return (JSON.parse(sessionStorage.getItem(COMMENTS) ?? '{}') as Record<string, Comment[]>)[id] ?? [];
  } catch {
    return [];
  }
}

function history(order: Order) {
  const placed = order.placed;
  const events: Array<{ id: string; at: number; title: string; icon: 'package' | 'check' | 'truck' | 'danger' | 'warning' | 'layers' | 'close'; detail?: string }> = [
    { id: 'placed', at: placed, title: `Order placed by ${order.channel === 'EDI' ? 'EDI' : order.channel.toLowerCase()}`, icon: 'package', detail: `Purchase order ${order.reference}` },
    { id: 'stock', at: placed + 2 * 60_000, title: `Stock reserved in ${order.warehouse}`, icon: 'layers' },
  ];
  if (order.status === 'cancelled') events.push({ id: 'cancelled', at: placed + 5 * HOUR, title: 'Cancelled at the customer’s request', icon: 'close' });
  else events.push({ id: 'confirmed', at: placed + 6 * 60_000, title: 'Confirmation sent to the customer', icon: 'check' });
  if (order.issue) events.push({ id: 'issue', at: Math.min(placed + 31 * 60_000, NOW), title: issues[order.issue].title, icon: order.status === 'failed' ? 'danger' : 'warning', detail: issues[order.issue].detail });
  if (['picking', 'shipped', 'delivered'].includes(order.status)) events.push({ id: 'picking', at: Math.min(placed + 2 * HOUR, NOW), title: 'Picking started', icon: 'layers' });
  const shipment = all('shipments').find((s) => s.orderId === order.id);
  if (shipment) events.push({ id: 'shipped', at: shipment.dispatched, title: `Handed to ${shipment.carrier}`, icon: 'truck', detail: `${plural(shipment.parcels, 'parcel')}, ${number(shipment.weight)} kg` });
  if (order.status === 'delivered') events.push({ id: 'delivered', at: order.promised, title: 'Delivered', icon: 'check' });
  return events;
}

export function OrderDetail({ id }: { id: string }) {
  useData();
  const target = 'orders/' + id + '/postcode';
  const address = useAgentTarget(target, { label: 'Delivery address' });
  const order = byId('orders', id);
  const [tab, setTab] = useQueryParam('tab', 'items');
  const [busy, setBusy] = useState(false);
  useTitle(order?.id ?? 'Order not found', 'Orders');
  if (!order) return <NotFound what={`order ${id}`} back={{ href: '/orders', label: 'All orders' }} />;

  const fix = issues[order.issue ?? 'address'];
  const final = ['delivered', 'cancelled'].includes(order.status);
  const header = (
    <PageHeader
      breadcrumbs={<Breadcrumbs><Breadcrumb><Link href="/orders">Orders</Link></Breadcrumb><Breadcrumb><Link>{order.id}</Link></Breadcrumb></Breadcrumbs>}
      title={order.id}
      status={<><Status of={orderStatus} value={order.status} />{isLate(order) && <LateBadge />}</>}
      meta={<>{customerName(order)} · {money(order.total)} · promised {longDate(order.promised)}</>}
      actions={
        <>
          <ButtonLink variant={order.issue ? 'outline' : 'solid'} href={`/orders/${id}/edit`} iconStart={<Icon name="edit" />}>Edit order</ButtonLink>
          <MenuTrigger>
            <Button variant="outline" iconOnly aria-label="More actions"><Icon name="more" /></Button>
            <Popover placement="bottom end">
              <Menu aria-label="More actions" onAction={(key) => {
                if (key === 'mine') done(`${id} is yours now`, update('orders', [id], { ownerId: ME }));
                if (key === 'hold') done(`${id} put on hold`, update('orders', [id], { status: 'on-hold', issue: 'stock' }));
                if (key === 'cancel') done(`${id} cancelled`, update('orders', [id], { status: 'cancelled', issue: null }), 'The customer has not been told yet.');
              }} disabledKeys={[...(order.ownerId === ME ? ['mine'] : []), ...(final || order.status === 'on-hold' ? ['hold'] : []), ...(final || order.status === 'shipped' ? ['cancel'] : [])]}>
                <MenuItem id="mine">Assign to me</MenuItem>
                <MenuItem id="hold">Put on hold</MenuItem>
                <MenuItem id="cancel" tone="danger">Cancel order</MenuItem>
              </Menu>
            </Popover>
          </MenuTrigger>
        </>
      }
    />
  );

  return (
    <Screen id={`order-${id}`} what="this order" header={header} skeleton={<div className="ws-Split"><PanelSkeleton label="order" lines={7} /><PanelSkeleton label="order details" lines={5} /></div>}>
      {(screen) => (
        <>
          {order.issue && (
            <Banner tone={order.status === 'failed' ? 'danger' : 'warning'} title={fix.title} role="status">
              <p>{fix.detail}</p>
              <div className="ws-Banner-actions">
                {order.issue === 'address'
                  ? <ButtonLink variant="solid" href={`/orders/${id}/edit?focus=postcode`}>{fix.verb}</ButtonLink>
                  : <Button variant="solid" isPending={busy} onPress={async () => { setBusy(true); await resolveIssue(order); setBusy(false); }}>{fix.verb}</Button>}
              </div>
            </Banner>
          )}
          <div className="ws-Split">
            <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(String(key), { replace: true })}>
              <TabList aria-label="Order sections">
                <Tab id="items">Items <Badge>{order.lines.length}</Badge></Tab>
                <Tab id="activity">Activity</Tab>
                <Tab id="shipments">Shipments</Tab>
                <Tab id="messages">Messages</Tab>
              </TabList>
              <TabPanel id="items"><Items order={order} /></TabPanel>
              <TabPanel id="activity">{screen.partial ? <RegionError what="the activity feed" onRetry={screen.retry} /> : <Activity order={order} />}</TabPanel>
              <TabPanel id="shipments"><Shipments order={order} /></TabPanel>
              <TabPanel id="messages"><Messages order={order} /></TabPanel>
            </Tabs>
            <aside className="ws-Aside" aria-label="Order details">
              <Panel title="Delivery">
                {screen.partial ? <RegionError what="delivery information" onRetry={screen.retry} /> : (
                  <PropertyList items={[
                    { label: 'Address', rowProps: address.props, action: <AgentMarker id={target} />, value: <address className="ws-Address">{order.address.name}<br />{order.address.line1}<br />{order.address.city} {address.change
                      ? <AgentDiff before={address.change.before} after={address.change.after} applied={address.state === 'applied'} />
                      : order.address.postcode}{order.issue === 'address' && <> <Badge tone="danger">Incomplete</Badge></>}<br />{order.address.country}</address> },
                    { label: 'Service', value: order.service },
                    { label: 'Warehouse', value: order.warehouse },
                    ...(order.note ? [{ label: 'Instructions', value: order.note }] : []),
                  ]} />
                )}
              </Panel>
              <Panel title="Order">
                <PropertyList items={[
                  { label: 'Customer', value: <Link href={`/customers/${order.customerId}`}>{customerName(order)}</Link> },
                  { label: 'Reference', value: order.reference, copyValue: order.reference },
                  { label: 'Placed', value: `${dateTime(order.placed)}, ${order.channel}` },
                  { label: 'Owner', value: <PersonName id={order.ownerId} /> },
                ]} />
              </Panel>
            </aside>
          </div>
        </>
      )}
    </Screen>
  );
}

function Items({ order }: { order: Order }) {
  const carriage = order.total > 500 ? 0 : 18.5;
  const net = order.total - carriage;
  return (
    <div className="ws-Items">
      <Table aria-label="Items" className="ws-Table">
        <TableHeader>
          <Column isRowHeader>Product</Column>
          <Column className="ws-number">Quantity</Column>
          <Column className="ws-number ws-wide">Unit price, €</Column>
          <Column className="ws-number">Amount, €</Column>
        </TableHeader>
        <TableBody>
          {order.lines.map((line, i) => {
            const product = byId('products', line.sku);
            const short = order.issue === 'stock' && i === 0;
            return (
              <Row key={line.sku + i} id={line.sku + i}>
                <Cell>
                  <span className="ws-Two">
                    <Link href={`/products?open=${line.sku}`}>{product?.name ?? line.sku}</Link>
                    <Text as="span" role="footnote" tone="secondary">{line.sku}</Text>
                    {short && <Badge tone="warning">Short by {Math.max(1, Math.ceil(line.qty / 2))}</Badge>}
                  </span>
                </Cell>
                <Cell className="ws-number">{number(line.qty)}</Cell>
                <Cell className="ws-number ws-wide">{amount(line.price)}</Cell>
                <Cell className="ws-number">{amount(line.qty * line.price)}</Cell>
              </Row>
            );
          })}
        </TableBody>
      </Table>
      <dl className="ws-Totals">
        <div><dt>Goods</dt><dd>{money(Math.max(0, net))}</dd></div>
        <div><dt>Carriage</dt><dd>{carriage ? money(carriage) : 'Free'}</dd></div>
        <div data-total=""><dt>Total, before tax</dt><dd>{money(order.total)}</dd></div>
      </dl>
    </div>
  );
}

function Activity({ order }: { order: Order }) {
  const [comments, setComments] = useState(() => readComments(order.id));
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const events = [
    ...history(order).map((e) => ({ ...e, body: e.detail })),
    ...comments.map((c) => ({ id: c.id, at: c.at, title: c.who, icon: 'message' as const, body: c.text })),
  ].sort((a, b) => b.at - a.at);
  return (
    <div className="ws-Activity">
      <form className="ws-Composer" onSubmit={async (event) => {
        event.preventDefault();
        if (!text.trim()) return;
        setBusy(true);
        try {
          await save(`Comment on ${order.id}`, () => {
            const next = [...comments, { id: `c${comments.length}`, who: byId('people', ME)!.name, at: NOW + comments.length, text: text.trim() }];
            setComments(next);
            const stored = JSON.parse(sessionStorage.getItem(COMMENTS) ?? '{}') as Record<string, Comment[]>;
            sessionStorage.setItem(COMMENTS, JSON.stringify({ ...stored, [order.id]: next }));
            setText('');
          });
        } catch {
          toasts.add({ status: 'danger', title: 'Your comment was not posted', description: 'The text is still in the box. Try again in a moment.' });
        }
        setBusy(false);
      }}>
        <TextField label="Add a comment" description="Only people at Marlow & Pike can see comments." rows={2} value={text} onChange={setText} />
        <Button type="submit" isPending={busy} isDisabled={!text.trim()}>Post comment</Button>
      </form>
      <Timeline events={events.map((e) => ({
        id: e.id, title: e.title, icon: e.icon, time: ago(e.at) === 'Just now' ? 'Just now' : dateTime(e.at), dateTime: new Date(e.at).toISOString(),
        detail: e.body && <Text as="p" role="callout">{e.body}</Text>,
      }))} />
    </div>
  );
}

function Shipments({ order }: { order: Order }) {
  const list = all('shipments').filter((s) => s.orderId === order.id);
  if (!list.length) {
    return (
      <EmptyState icon={<Icon name="truck" />} title="Nothing has shipped yet">
        {order.issue ? 'Fix the problem above and picking can start.' : `${order.warehouse} prints the label when picking is finished.`}
      </EmptyState>
    );
  }
  return (
    <ul className="ws-Rows">
      {list.map((s) => (
        <li key={s.id}>
          <span className="ws-Two"><Link href={`/shipments/${s.id}`}>{s.id}</Link><Text as="span" role="footnote" tone="secondary">{s.carrier}, {plural(s.parcels, 'parcel')}</Text></span>
          <Status of={shipmentStatus} value={s.status} />
        </li>
      ))}
    </ul>
  );
}

function Messages({ order }: { order: Order }) {
  const list = all('inbox').filter((c) => c.orderId === order.id);
  if (!list.length) return <EmptyState icon={<Icon name="message" />} title="No messages about this order">When the customer writes about {order.id}, the conversation shows here and in the inbox.</EmptyState>;
  return (
    <ul className="ws-Rows">
      {list.map((c) => (
        <li key={c.id}>
          <span className="ws-Two"><Link href={`/inbox?status=${c.status}&open=${c.id}`}>{c.subject}</Link><Text as="span" role="footnote" tone="secondary">{c.contact}, {ago(c.updated)}</Text></span>
          <PersonName id={c.assigneeId} />
        </li>
      ))}
    </ul>
  );
}

export function HeaderSkeleton() {
  return <Skeleton style={{ inlineSize: '12rem' }} />;
}
