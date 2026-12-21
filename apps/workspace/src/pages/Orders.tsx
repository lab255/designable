'use client';

import { AgentTarget, useAgent } from '@able.online/design/agent';
import { planTarget, readOrder } from '../app/assistant';
import { useMemo, useRef, useState } from 'react';
import {
  Badge, Button, ButtonLink, ComboBox, Dialog, Form, FormActions, Icon, ListBoxItem, Text,
} from '@able.online/design/react';
import { Collection, optionsFrom, optionsOf, type Col, type Filter, type View } from '../ui/Collection';
import { PersonName, Status } from '../ui/bits';
import { all, byId, done, isOffline, save, toasts, update, useData } from '../app/store';
import { amount, ago, plural, shortDate } from '../data/format';
import { issues, orderStatus } from '../data/labels';
import { ME, NOW, WAREHOUSES } from '../data/seed';
import type { Order } from '../data/types';

const customerName = (o: { customerId: string }) => byId('customers', o.customerId)?.name ?? 'Unknown customer';
const isLate = (o: Order) => o.promised < NOW && !['delivered', 'cancelled', 'shipped'].includes(o.status);

function Dispatch({ order, column }: { order: Order; column: 'warehouse' | 'promised' | 'service' }) {
  const { store } = useAgent();
  const id = planTarget(order.id) + '/' + column;
  const cell = useRef<HTMLElement>(null);
  const label = column[0]!.toUpperCase() + column.slice(1) + ' · ' + order.id;
  const retained = column === 'promised' && !isLate(order) && store.target(id)?.state === 'changed' &&
    new URLSearchParams(location.search).get('due') === 'late';
  return <span data-grid-column={column} tabIndex={-1}><AgentTarget as="span" id={id} ref={cell} focusTarget={() => cell.current?.closest<HTMLElement>('td, .ws-List [role=row]') ?? null}
    label={retained ? label + ' · No longer matches Late' : label} title={retained ? 'No longer matches Late' : label}
    className={column === 'promised' && isLate(order) ? 'ws-Late' : undefined}
    style={{ inlineSize: column === 'promised' ? '12ch' : '15ch', maxInlineSize: '100%', verticalAlign: 'middle' }}>
    {column === 'promised' ? shortDate(order.promised) : order[column]}
  </AgentTarget></span>;
}

const columns: Col<Order>[] = [
  { id: 'id', label: 'Order', render: (o) => <span className="ws-Id">{o.id}</span>, sort: (o) => o.id },
  { id: 'customer', label: 'Customer', render: customerName, sort: customerName },
  { id: 'status', label: 'Status', render: (o) => <Status of={orderStatus} value={o.status} />, ranked: true, sort: (o) => Object.keys(orderStatus).indexOf(o.status) },
  { id: 'warehouse', label: 'Warehouse', render: (o) => <Dispatch order={o} column="warehouse" />, sort: (o) => o.warehouse },
  { id: 'owner', label: 'Owner', render: (o) => <PersonName id={o.ownerId} />, sort: (o) => byId('people', o.ownerId)?.name ?? '', from: 1280 },
  { id: 'placed', label: 'Placed', render: (o) => ago(o.placed), date: true, sort: (o) => o.placed, numeric: true, from: 960 },
  { id: 'promised', label: 'Promised', render: o => <Dispatch order={o} column="promised" />, date: true, sort: o => o.promised },
  { id: 'service', label: 'Service', render: o => <Dispatch order={o} column="service" />, sort: o => o.service },
  { id: 'total', label: 'Total, €', render: (o) => amount(o.total), sort: (o) => o.total, numeric: true },
];

const filters: Filter<Order>[] = [
  { key: 'status', label: 'Status', options: [
    { id: 'attention', label: 'Needs attention', test: (o) => o.status === 'failed' || o.status === 'on-hold' },
    ...optionsOf<Order, Order['status']>(orderStatus, (o) => o.status),
  ] },
  { key: 'issue', label: 'Problem', options: [
    { id: 'address', label: 'Address', test: (o) => o.issue === 'address' }, { id: 'payment', label: 'Payment', test: (o) => o.issue === 'payment' },
    { id: 'customs', label: 'Customs papers', test: (o) => o.issue === 'customs' }, { id: 'stock', label: 'Stock', test: (o) => o.issue === 'stock' },
    { id: 'credit', label: 'Credit limit', test: (o) => o.issue === 'credit' },
  ] },
  { key: 'warehouse', label: 'Warehouse', options: optionsFrom<Order>(WAREHOUSES, (o) => o.warehouse) },
  { key: 'owner', label: 'Owner', options: [{ id: 'me', label: 'Me', test: (o) => o.ownerId === ME }, { id: 'others', label: 'Someone else', test: (o) => o.ownerId !== ME }] },
  { key: 'due', label: 'Promised', options: [
    { id: 'late', label: 'Late', test: isLate },
    { id: 'today', label: 'Today', test: (o) => shortDate(o.promised) === shortDate(NOW) },
  ] },
];

const views: View[] = [
  { name: 'Needs attention', query: { status: 'attention' } },
  { name: 'Mine', query: { owner: 'me' } },
  { name: 'Late', query: { due: 'late', sort: 'promised' } },
  { name: 'Ready to pick', query: { status: 'confirmed', sort: 'promised' } },
];

/** Gives several records to one person. Shared by orders and the inbox. */
export function AssignDialog({ count, noun, isOpen, onClose, onAssign }: {
  count: number; noun: string; isOpen: boolean; onClose: () => void; onAssign: (personId: string) => Promise<void> | void;
}) {
  const people = useMemo(() => all('people').filter((p) => p.status === 'active' && p.role !== 'Viewer'), []);
  const [person, setPerson] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <Dialog title={`Assign ${plural(count, noun)}`} isOpen={isOpen} onOpenChange={(open) => { if (!open) { onClose(); setPerson(null); } }}>
      <Form onSubmit={async (event) => {
        event.preventDefault();
        if (!person) return;
        setBusy(true);
        await onAssign(person);
        setBusy(false);
        setPerson(null);
      }}>
        <ComboBox label="Assign to" autoFocus isRequired selectedKey={person} onSelectionChange={(key) => setPerson(key ? String(key) : null)} defaultItems={people}
          errorMessage="Choose a person from the list." description="They are told straight away." menuTrigger="focus">
          {(p) => <ListBoxItem id={p.id} textValue={p.name}>{p.id === ME ? `${p.name} (you)` : p.name}</ListBoxItem>}
        </ComboBox>
        <FormActions>
          <Button type="submit" variant="solid" isPending={busy}>Assign</Button>
          <Button onPress={onClose}>Cancel</Button>
        </FormActions>
      </Form>
    </Dialog>
  );
}

function OrderBulk({ ids, clear }: { ids: string[]; clear: () => void }) {
  const [assigning, setAssigning] = useState(false);
  const release = ids.filter((id) => byId('orders', id)?.status === 'on-hold');
  return (
    <>
      <Button iconStart={<Icon name="user" />} onPress={() => setAssigning(true)}>Assign</Button>
      <Button isDisabled={!release.length} onPress={async () => {
        const undo = update('orders', release, { status: 'confirmed', issue: null });
        clear();
        done(`${plural(release.length, 'order')} released from hold`, undo);
      }}>{release.length ? `Release ${release.length} on hold` : 'Release from hold'}</Button>
      <AssignDialog count={ids.length} noun="order" isOpen={assigning} onClose={() => setAssigning(false)} onAssign={async (person) => {
        const { result: undo, queued } = await save(`Assign ${plural(ids.length, 'order')}`, () => update('orders', ids, { ownerId: person }));
        setAssigning(false);
        clear();
        done(`${plural(ids.length, 'order')} assigned to ${byId('people', person)!.name}`, undo, queued ? 'It will be sent when you are back online.' : undefined);
      }} />
    </>
  );
}

export function OrdersPage() {
  useData();
  return (
    <Collection<Order>
      id="orders" read={readOrder} target={o => planTarget(o.id)} title="Orders" noun="orders" rows={all('orders')} columns={columns} filters={filters} views={views} defaultSort="-placed"
      search={(o) => `${o.id} ${customerName(o)} ${o.reference} ${o.address.city}`} searchLabel="Search by order, customer or PO"
      href={(o) => `/orders/${o.id}`}
      item={(o) => ({ title: <>{customerName(o)}</>, detail: <span style={{ display: 'grid', gap: 'var(--able-space-xs)' }}>
        <span className="ws-Id">{o.id}</span>
        <Dispatch order={o} column="warehouse" /><Dispatch order={o} column="promised" /><Dispatch order={o} column="service" />
      </span>, end: <><span className="ws-number">{amount(o.total)}</span><Status of={orderStatus} value={o.status} /></> })}
      bulk={(ids, clear) => <OrderBulk ids={ids} clear={clear} />}
      fragile={{ column: 'promised', what: 'promised dates' }}
      actions={<ButtonLink variant="solid" href="/orders/new" iconStart={<Icon name="add" />}>New order</ButtonLink>}
      empty={{ icon: 'package', title: 'No orders yet', body: 'Orders from your web shop, EDI, email and phone all land here. Enter the first one to see how it travels.',
        action: <ButtonLink variant="solid" href="/orders/new">New order</ButtonLink> }}
    />
  );
}

/** Runs the fix for an order's problem and offers to undo it. */
export async function resolveIssue(order: Order) {
  if (!order.issue) return;
  const next = order.status === 'failed' ? { status: 'picking' as const, issue: null } : { status: 'confirmed' as const, issue: null };
  try {
    const { result: undo, queued } = await save(`Fix ${order.id}`, () => update('orders', [order.id], next));
    done(`${order.id} is moving again`, undo, queued ? 'It will be sent when you are back online.' : `Now ${orderStatus[next.status].label.toLowerCase()} in ${order.warehouse}.`);
  } catch {
    toasts.add({ status: 'danger', title: `${order.id} was not changed`, description: `${issues[order.issue].verb} did not go through. Try again in a moment.` });
  }
}

export const offlineNote = () => (isOffline() ? 'It will be sent when you are back online.' : undefined);
export { customerName, isLate };
export function LateBadge() {
  return <Badge tone="warning">Late</Badge>;
}
export function Muted({ children }: { children: React.ReactNode }) {
  return <Text as="span" tone="secondary">{children}</Text>;
}
