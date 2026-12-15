import { useState } from 'react';
import {
  Button, ButtonLink, Dialog, Form, FormActions, Icon, Link, ListBoxItem, PropertyList, Select, Text, TextField, Timeline,
} from '@able.online/design/react';
import { Collection, optionsFrom, optionsOf, type Col } from '../ui/Collection';
import { PersonName, Status } from '../ui/bits';
import { add, all, byId, done, save, update, useData } from '../app/store';
import { setQuery, useQueryParam } from '../app/router';
import { ago, amount, dateTime, mediumDate, money, number, percent, plural, shortDate, signed } from '../data/format';
import { customerStatus, importStatus, personStatus, priceListStatus, productStatus, returnStatus, shipmentStatus, supplierStatus } from '../data/labels';
import { ME } from '../data/seed';
import type { AuditEvent, Customer, ImportRun, Person, PriceList, Product, Return, Shipment, Supplier } from '../data/types';
import { customerName } from './Orders';

const Id = ({ children }: { children: string }) => <span className="ws-Id">{children}</span>;
const keys = <K extends string>(o: Record<K, unknown>) => Object.keys(o) as K[];

// --- Customers ------------------------------------------------------------
export function CustomersPage() {
  useData();
  const columns: Col<Customer>[] = [
    { id: 'name', label: 'Customer', render: (c) => <strong className="ws-Name">{c.name}</strong>, sort: (c) => c.name },
    { id: 'status', label: 'Status', render: (c) => <Status of={customerStatus} value={c.status} />, ranked: true, sort: (c) => keys(customerStatus).indexOf(c.status) },
    { id: 'sector', label: 'Sector', render: (c) => c.sector, sort: (c) => c.sector, from: 960 },
    { id: 'city', label: 'City', render: (c) => c.city, sort: (c) => c.city, from: 1120 },
    { id: 'owner', label: 'Account manager', render: (c) => <PersonName id={c.ownerId} />, sort: (c) => byId('people', c.ownerId)!.name, from: 1280 },
    { id: 'orders', label: 'Orders', render: (c) => number(c.orders), sort: (c) => c.orders, numeric: true, from: 800 },
    { id: 'balance', label: 'Balance, €', render: (c) => amount(c.balance), sort: (c) => c.balance, numeric: true },
    { id: 'limit', label: 'Limit, €', render: (c) => number(c.creditLimit), sort: (c) => c.creditLimit, numeric: true, from: 960 },
  ];
  return (
    <Collection<Customer> id="customers" title="Customers" noun="customers" rows={all('customers')} columns={columns} defaultSort="name"
      filters={[
        { key: 'status', label: 'Status', options: optionsOf<Customer, Customer['status']>(customerStatus, (c) => c.status) },
        { key: 'sector', label: 'Sector', options: optionsFrom<Customer>(['Boatbuilding', 'Building services', 'Fishing', 'Offshore energy', 'Ports', 'Retail', 'Ship repair', 'Utilities'], (c) => c.sector) },
        { key: 'country', label: 'Country', options: optionsFrom<Customer>(['United Kingdom', 'Ireland', 'Netherlands', 'Belgium', 'Poland', 'Denmark'], (c) => c.country) },
      ]}
      views={[{ name: 'On credit hold', query: { status: 'on-hold' } }, { name: 'Prospects', query: { status: 'prospect' } }]}
      search={(c) => `${c.name} ${c.id} ${c.city} ${c.sector}`} searchLabel="Search by name or city" href={(c) => `/customers/${c.id}`}
      item={(c) => ({ title: c.name, detail: `${c.sector}, ${c.city}`, end: <Status of={customerStatus} value={c.status} /> })}
      fragile={{ column: 'balance', what: 'balances from accounting' }}
      actions={<ButtonLink variant="solid" href="/imports/new?kind=customers" iconStart={<Icon name="upload" />}>Import customers</ButtonLink>}
      empty={{ icon: 'users', title: 'No customers yet', body: 'Bring your accounts over from a spreadsheet. Orders and prices attach to them.', action: <ButtonLink variant="solid" href="/imports/new?kind=customers">Import customers</ButtonLink> }} />
  );
}

// --- Shipments --------------------------------------------------------------
export function ShipmentsPage() {
  useData();
  return (
    <Collection<Shipment> id="shipments" title="Shipments" noun="shipments" rows={all('shipments')} defaultSort="-dispatched"
      columns={[
        { id: 'id', label: 'Shipment', render: (s) => <Id>{s.id}</Id>, sort: (s) => s.id },
        { id: 'customer', label: 'Customer', render: customerName, sort: customerName },
        { id: 'status', label: 'Status', render: (s) => <Status of={shipmentStatus} value={s.status} />, ranked: true, sort: (s) => keys(shipmentStatus).indexOf(s.status) },
        { id: 'carrier', label: 'Carrier', render: (s) => s.carrier, sort: (s) => s.carrier, from: 960 },
        { id: 'to', label: 'Going to', render: (s) => s.to, sort: (s) => s.to, from: 1280 },
        { id: 'weight', label: 'Weight, kg', render: (s) => s.weight.toFixed(1), sort: (s) => s.weight, numeric: true, from: 1120 },
        { id: 'dispatched', label: 'Dispatched', render: (s) => ago(s.dispatched), date: true, sort: (s) => s.dispatched, numeric: true, from: 800 },
        { id: 'eta', label: 'Expected', render: (s) => shortDate(s.eta), date: true, sort: (s) => s.eta, numeric: true },
      ]}
      filters={[
        { key: 'status', label: 'Status', options: [{ id: 'trouble', label: 'Delayed or stopped', test: (s: Shipment) => s.status === 'delayed' || s.status === 'exception' }, ...optionsOf<Shipment, Shipment['status']>(shipmentStatus, (s) => s.status)] },
        { key: 'carrier', label: 'Carrier', options: optionsFrom<Shipment>(['Norfreight', 'Parcelway', 'Blue Lorry', 'Dockline Express', 'Vandaag Koerier'], (s) => s.carrier) },
        { key: 'from', label: 'From', options: optionsFrom<Shipment>(['Bristol', 'Rotterdam', 'Gdańsk'], (s) => s.from) },
      ]}
      views={[{ name: 'Delayed or stopped', query: { status: 'trouble' } }, { name: 'Out today', query: { status: 'out-for-delivery' } }]}
      search={(s) => `${s.id} ${s.orderId} ${customerName(s)} ${s.to}`} searchLabel="Search by shipment, order or place" href={(s) => `/shipments/${s.id}`}
      item={(s) => ({ title: customerName(s), detail: `${s.id} · ${s.carrier}`, end: <Status of={shipmentStatus} value={s.status} /> })}
      fragile={{ column: 'eta', what: 'expected dates from the carriers' }}
      empty={{ icon: 'truck', title: 'Nothing has shipped yet', body: 'A shipment appears as soon as a warehouse prints its first label.', action: <ButtonLink href="/orders?status=confirmed">See orders ready to pick</ButtonLink> }} />
  );
}

// --- Returns ----------------------------------------------------------------
export function ReturnsPage() {
  useData();
  const decide = (ids: string[], status: 'refunded' | 'declined', clear?: () => void) => {
    const undo = update('returns', ids, { status });
    clear?.();
    done(`${plural(ids.length, 'return')} ${status}`, undo);
  };
  return (
    <Collection<Return> id="returns" title="Returns" noun="returns" rows={all('returns')} defaultSort="-opened"
      columns={[
        { id: 'id', label: 'Return', render: (r) => <Id>{r.id}</Id>, sort: (r) => r.id },
        { id: 'customer', label: 'Customer', render: customerName, sort: customerName },
        { id: 'status', label: 'Status', render: (r) => <Status of={returnStatus} value={r.status} />, ranked: true, sort: (r) => keys(returnStatus).indexOf(r.status) },
        { id: 'reason', label: 'Reason', render: (r) => r.reason, sort: (r) => r.reason, from: 800 },
        { id: 'opened', label: 'Opened', render: (r) => ago(r.opened), date: true, sort: (r) => r.opened, numeric: true, from: 960 },
        { id: 'value', label: 'Value, €', render: (r) => amount(r.value), sort: (r) => r.value, numeric: true },
      ]}
      filters={[
        { key: 'status', label: 'Status', options: optionsOf<Return, Return['status']>(returnStatus, (r) => r.status) },
        { key: 'reason', label: 'Reason', options: optionsFrom<Return>(['Damaged in transit', 'Wrong item', 'Ordered too many', 'Faulty', 'Arrived late'], (r) => r.reason) },
      ]}
      views={[{ name: 'Waiting for a decision', query: { status: 'inspecting' } }, { name: 'New requests', query: { status: 'requested' } }]}
      search={(r) => `${r.id} ${r.orderId} ${customerName(r)} ${r.reason}`} searchLabel="Search by return, order or customer"
      peek={(r) => ({
        title: r.id,
        body: (
          <>
            <PropertyList items={[
              { label: 'Status', value: <Status of={returnStatus} value={r.status} /> },
              { label: 'Customer', value: <Link href={`/customers/${r.customerId}`}>{customerName(r)}</Link> },
              { label: 'Order', value: <Link href={`/orders/${r.orderId}`}>{r.orderId}</Link> },
              { label: 'Item', value: `${r.qty} × ${byId('products', r.sku)?.name ?? r.sku}` },
              { label: 'Reason', value: r.reason }, { label: 'Refund', value: money(r.value) }, { label: 'Opened', value: dateTime(r.opened) },
            ]} />
            {!['refunded', 'declined'].includes(r.status) && (
              <div className="ws-Actions">
                <Button variant="solid" onPress={() => decide([r.id], 'refunded')}>Refund {money(r.value)}</Button>
                <Button onPress={() => decide([r.id], 'declined')}>Decline</Button>
              </div>
            )}
          </>
        ),
      })}
      item={(r) => ({ title: customerName(r), detail: `${r.id} · ${r.reason}`, end: <><span className="ws-number">{amount(r.value)}</span><Status of={returnStatus} value={r.status} /></> })}
      bulk={(ids, clear) => {
        const openIds = ids.filter((id) => !['refunded', 'declined'].includes(byId('returns', id)!.status));
        return <Button isDisabled={!openIds.length} onPress={() => decide(openIds, 'refunded', clear)}>{openIds.length ? `Refund ${openIds.length} open` : 'Refund'}</Button>;
      }}
      empty={{ icon: 'return', title: 'No returns', body: 'When a customer asks to send something back, the request starts here.' }} />
  );
}

// --- Products ---------------------------------------------------------------
const available = (p: Product) => p.onHand - p.reserved;
export function ProductsPage() {
  useData();
  return (
    <Collection<Product> id="products" title="Products" noun="products" rows={all('products')} defaultSort="name"
      columns={[
        { id: 'sku', label: 'Code', render: (p) => <Id>{p.id}</Id>, sort: (p) => p.id },
        { id: 'name', label: 'Product', render: (p) => p.name, sort: (p) => p.name },
        { id: 'status', label: 'Stock', render: (p) => <Status of={productStatus} value={p.status} />, ranked: true, sort: (p) => keys(productStatus).indexOf(p.status) },
        { id: 'category', label: 'Category', render: (p) => p.category, sort: (p) => p.category, from: 1120 },
        { id: 'available', label: 'Available', render: (p) => number(available(p)), sort: available, numeric: true, from: 800 },
        { id: 'margin', label: 'Margin, %', render: (p) => String(Math.round((1 - p.cost / p.price) * 100)), sort: (p) => 1 - p.cost / p.price, numeric: true, from: 1280 },
        { id: 'price', label: 'Price, €', render: (p) => amount(p.price), sort: (p) => p.price, numeric: true },
      ]}
      filters={[
        { key: 'stock', label: 'Stock', options: optionsOf<Product, Product['status']>(productStatus, (p) => p.status) },
        { key: 'category', label: 'Category', options: optionsFrom<Product>(['Valves', 'Pumps', 'Fittings', 'Fasteners', 'Hose & pipe', 'Rigging', 'Sealants', 'Electrical'], (p) => p.category) },
      ]}
      views={[{ name: 'Running low', query: { stock: 'low' } }, { name: 'Out of stock', query: { stock: 'out' } }, { name: 'Valves', query: { category: 'valves' } }]}
      search={(p) => `${p.name} ${p.id} ${p.category}`} searchLabel="Search by name or code"
      peek={(p) => {
        const supplier = byId('suppliers', p.supplierId);
        return {
          title: p.name,
          body: (
            <PropertyList items={[
              { label: 'Code', value: p.id, copyValue: p.id }, { label: 'Stock', value: <Status of={productStatus} value={p.status} /> },
              { label: 'On hand', value: number(p.onHand) }, { label: 'Reserved', value: number(p.reserved) }, { label: 'Available', value: number(available(p)) }, { label: 'Reorder at', value: number(p.reorderAt) },
              { label: 'Price', value: money(p.price) }, { label: 'Cost', value: money(p.cost) },
              { label: 'Supplier', value: supplier && <Link href={`/suppliers?open=${supplier.id}`}>{supplier.name}</Link> }, { label: 'Lead time', value: supplier && plural(supplier.leadDays, 'day') }, { label: 'Updated', value: mediumDate(p.updated) },
            ]} />
          ),
        };
      }}
      item={(p) => ({ title: p.name, detail: `${p.id} · ${number(available(p))} available`, end: <><span className="ws-number">{amount(p.price)}</span>{p.status !== 'active' && <Status of={productStatus} value={p.status} />}</> })}
      fragile={{ column: 'available', what: 'live stock from the warehouses' }}
      actions={<ButtonLink variant="solid" href="/imports/new?kind=products" iconStart={<Icon name="upload" />}>Import products</ButtonLink>}
      empty={{ icon: 'tag', title: 'Your catalogue is empty', body: 'Import a price file from a supplier or a spreadsheet of your own. You choose which column is which.', action: <ButtonLink variant="solid" href="/imports/new?kind=products">Import products</ButtonLink> }} />
  );
}

// --- Suppliers ----------------------------------------------------------------
export function SuppliersPage() {
  useData();
  return (
    <Collection<Supplier> id="suppliers" title="Suppliers" noun="suppliers" rows={all('suppliers')} defaultSort="name"
      columns={[
        { id: 'name', label: 'Supplier', render: (s) => <strong className="ws-Name">{s.name}</strong>, sort: (s) => s.name },
        { id: 'status', label: 'Status', render: (s) => <Status of={supplierStatus} value={s.status} />, ranked: true, sort: (s) => keys(supplierStatus).indexOf(s.status) },
        { id: 'category', label: 'Supplies', render: (s) => s.category, sort: (s) => s.category, from: 960 },
        { id: 'country', label: 'Country', render: (s) => s.country, sort: (s) => s.country, from: 1120 },
        { id: 'lead', label: 'Lead time, days', render: (s) => number(s.leadDays), sort: (s) => s.leadDays, numeric: true, from: 800 },
        { id: 'ontime', label: 'On time, %', render: (s) => number(s.onTime), sort: (s) => s.onTime, numeric: true },
      ]}
      filters={[
        { key: 'status', label: 'Status', options: optionsOf<Supplier, Supplier['status']>(supplierStatus, (s) => s.status) },
        { key: 'category', label: 'Supplies', options: optionsFrom<Supplier>(['Valves', 'Pumps', 'Fittings', 'Fasteners', 'Hose & pipe', 'Rigging', 'Sealants', 'Electrical'], (s) => s.category) },
      ]}
      views={[{ name: 'In review', query: { status: 'review' } }]}
      search={(s) => `${s.name} ${s.category} ${s.country}`} searchLabel="Search by name or country"
      peek={(s) => ({
        title: s.name,
        body: <PropertyList items={[
          { label: 'Status', value: <Status of={supplierStatus} value={s.status} /> }, { label: 'Supplies', value: s.category }, { label: 'Country', value: s.country },
          { label: 'Lead time', value: plural(s.leadDays, 'day') }, { label: 'On time', value: percent(s.onTime) }, { label: 'Open orders', value: number(s.openOrders) },
          { label: 'Contact', value: s.contact }, { label: 'Email', value: <Link href={`mailto:${s.email}`}>{s.email}</Link>, copyValue: s.email },
          { label: 'Products', value: number(all('products').filter((p) => p.supplierId === s.id).length) },
        ]} />,
      })}
      item={(s) => ({ title: s.name, detail: `${s.category}, ${s.country}`, end: <><span className="ws-number">{percent(s.onTime)} on time</span>{s.status !== 'approved' && <Status of={supplierStatus} value={s.status} />}</> })}
      empty={{ icon: 'building', title: 'No suppliers yet', body: 'Suppliers are created when you import a price file that names them.', action: <ButtonLink href="/imports/new?kind=products">Import products</ButtonLink> }} />
  );
}

// --- People -------------------------------------------------------------------
const ROLES: Person['role'][] = ['Admin', 'Operations', 'Sales', 'Warehouse', 'Finance', 'Viewer'];
export function PeoplePage() {
  useData();
  const [invite, setInvite] = useQueryParam('invite');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Person['role']>('Operations');
  const [busy, setBusy] = useState(false);
  const setStatus = (p: Person, status: Person['status']) => done(`${p.name} ${status === 'suspended' ? 'suspended' : 'reactivated'}`, update('people', [p.id], { status }));
  return (
    <>
      <Collection<Person> id="people" title="People" noun="people" rows={all('people')} defaultSort="name"
        columns={[
          { id: 'name', label: 'Name', render: (p) => <PersonName id={p.id} />, sort: (p) => p.name },
          { id: 'role', label: 'Role', render: (p) => p.role, sort: (p) => p.role },
          { id: 'team', label: 'Team', render: (p) => p.team, sort: (p) => p.team, from: 800 },
          { id: 'status', label: 'Status', render: (p) => <Status of={personStatus} value={p.status} />, ranked: true, sort: (p) => p.status },
          { id: 'email', label: 'Email', render: (p) => p.email, sort: (p) => p.email, from: 1280 },
          { id: 'seen', label: 'Last seen', render: (p) => ago(p.lastSeen), date: true, sort: (p) => p.lastSeen, numeric: true, from: 960 },
        ]}
        filters={[
          { key: 'role', label: 'Role', options: optionsFrom<Person>(ROLES, (p) => p.role) },
          { key: 'status', label: 'Status', options: optionsOf<Person, Person['status']>(personStatus, (p) => p.status) },
        ]}
        views={[{ name: 'Admins', query: { role: 'admin' } }, { name: 'Invited', query: { status: 'invited' } }]}
        search={(p) => `${p.name} ${p.email} ${p.team}`} searchLabel="Search by name, email or team"
        peek={(p) => ({
          title: p.name,
          body: (
            <>
              <PropertyList items={[
                { label: 'Role', value: <Select aria-label="Role" selectedKey={p.role} isDisabled={p.id === ME} onSelectionChange={(key) => done(`${p.name} is now ${String(key)}`, update('people', [p.id], { role: key as Person['role'] }))}>{ROLES.map((r) => <ListBoxItem key={r} id={r}>{r}</ListBoxItem>)}</Select> },
                { label: 'Team', value: p.team }, { label: 'Status', value: <Status of={personStatus} value={p.status} /> }, { label: 'Email', value: p.email, copyValue: p.email }, { label: 'Last seen', value: ago(p.lastSeen) },
              ]} />
              {p.id !== ME && <div className="ws-Actions">{p.status === 'suspended' ? <Button onPress={() => setStatus(p, 'active')}>Reactivate</Button> : <Button tone="danger" onPress={() => setStatus(p, 'suspended')}>Suspend access</Button>}</div>}
            </>
          ),
        })}
        item={(p) => ({ title: p.name, detail: `${p.role}, ${p.team}`, end: <Status of={personStatus} value={p.status} /> })}
        actions={<Button variant="solid" iconStart={<Icon name="add" />} onPress={() => setInvite('1')}>Invite a person</Button>}
        empty={{ icon: 'users', title: 'It is just you so far', body: 'Invite the people who take orders, pick them and answer customers.', action: <Button variant="solid" onPress={() => setInvite('1')}>Invite a person</Button> }} />
      <Dialog title="Invite a person" isOpen={!!invite} onOpenChange={(open) => !open && setInvite(null)}>
        <Form onSubmit={async (event) => {
          event.preventDefault();
          setBusy(true);
          const name = email.split('@')[0]!.split(/[._]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
          try {
            const { result: undo, queued } = await save(`Invite ${email}`, () => add('people', [{ id: `u-${all('people').length + 1}`, name, email, role, team: 'Order desk', status: 'invited', lastSeen: 0 }]));
            setQuery({ invite: null });
            setEmail('');
            done(`${email} invited`, undo, queued ? 'The email goes out when you are back online.' : 'The link in the email works for seven days.');
          } catch { /* The dialog stays open with what was typed. */ }
          setBusy(false);
        }}>
          <TextField label="Work email" type="email" autoFocus isRequired autoComplete="off" value={email} onChange={setEmail} errorMessage="Enter an email address, like name@marlowpike.example." />
          <Select label="Role" selectedKey={role} onSelectionChange={(key) => setRole(key as Person['role'])} description={role === 'Viewer' ? 'Can look at everything except settings, and change nothing.' : role === 'Admin' ? 'Can do everything, including settings and people.' : 'Can work on records. Settings stay with admins.'}>
            {ROLES.map((r) => <ListBoxItem key={r} id={r}>{r}</ListBoxItem>)}
          </Select>
          <FormActions><Button type="submit" variant="solid" isPending={busy}>Send invitation</Button><Button onPress={() => setInvite(null)}>Cancel</Button></FormActions>
        </Form>
      </Dialog>
    </>
  );
}

// --- Audit log ------------------------------------------------------------------
export function AuditPage() {
  return (
    <Collection<AuditEvent> id="audit" title="Audit log" noun="events" rows={all('audit')} defaultSort="-at"
      columns={[
        { id: 'action', label: 'What happened', render: (e) => <strong className="ws-Name">{e.action}</strong>, sort: (e) => e.action },
        { id: 'target', label: 'Where', render: (e) => (e.target.startsWith('MP-') ? <Link href={`/orders/${e.target}`}>{e.target}</Link> : e.target), sort: (e) => e.target },
        { id: 'person', label: 'Who', render: (e) => (e.source === 'Rule' ? 'A rule' : <PersonName id={e.personId} />), sort: (e) => byId('people', e.personId)!.name, from: 800 },
        { id: 'area', label: 'Area', render: (e) => e.area, sort: (e) => e.area, from: 960 },
        { id: 'source', label: 'Source', render: (e) => e.source, sort: (e) => e.source, from: 1120 },
        { id: 'at', label: 'When', render: (e) => dateTime(e.at), date: true, sort: (e) => e.at, numeric: true },
      ]}
      filters={[
        { key: 'area', label: 'Area', options: optionsFrom<AuditEvent>(['Orders', 'Catalogue', 'People', 'Settings', 'Imports'], (e) => e.area) },
        { key: 'source', label: 'Source', options: optionsFrom<AuditEvent>(['Web', 'API', 'Rule'], (e) => e.source) },
      ]}
      search={(e) => `${e.action} ${e.target} ${byId('people', e.personId)!.name}`} searchLabel="Search by action, record or person"
      peek={(e) => ({ title: e.action, body: <PropertyList items={[{ label: 'Where', value: e.target }, { label: 'Who', value: e.source === 'Rule' ? 'A rule' : <PersonName id={e.personId} /> }, { label: 'When', value: dateTime(e.at) }, { label: 'Area', value: e.area }, { label: 'Source', value: e.source }, { label: 'Event', value: e.id, copyValue: e.id }]} /> })}
      item={(e) => ({ title: e.action, detail: `${e.target} · ${e.source === 'Rule' ? 'A rule' : byId('people', e.personId)!.name}`, end: <Text as="span" role="footnote" tone="secondary">{ago(e.at)}</Text> })}
      empty={{ icon: 'clock', title: 'Nothing recorded yet', body: 'Every change to an order, a price, a person or a setting is kept here for seven years.' }} />
  );
}

// --- Price lists: a short list ------------------------------------------------------
export function PriceListsPage() {
  useData();
  return (
    <Collection<PriceList> id="price-lists" title="Price lists" noun="price lists" rows={all('priceLists')} defaultSort="status"
      columns={[
        { id: 'name', label: 'Price list', render: (p) => <strong className="ws-Name">{p.name}</strong>, sort: (p) => p.name },
        { id: 'status', label: 'Status', render: (p) => <Status of={priceListStatus} value={p.status} />, ranked: true, sort: (p) => keys(priceListStatus).indexOf(p.status) },
        { id: 'adjustment', label: 'Against trade, %', render: (p) => signed(p.adjustment), sort: (p) => p.adjustment, numeric: true },
        { id: 'currency', label: 'Currency', render: (p) => p.currency, sort: (p) => p.currency, from: 960 },
        { id: 'customers', label: 'Customers', render: (p) => number(p.customers), sort: (p) => p.customers, numeric: true, from: 800 },
        { id: 'valid', label: 'Valid', render: (p) => `${shortDate(p.validFrom)} – ${p.validTo ? mediumDate(p.validTo) : 'no end'}`, date: true, sort: (p) => p.validFrom, from: 1120 },
      ]}
      filters={[{ key: 'status', label: 'Status', options: optionsOf<PriceList, PriceList['status']>(priceListStatus, (p) => p.status) }, { key: 'currency', label: 'Currency', options: optionsFrom<PriceList>(['EUR', 'GBP', 'PLN'], (p) => p.currency) }]}
      views={[{ name: 'In use', query: { status: 'active' } }]} search={(p) => `${p.name} ${p.currency}`} searchLabel="Search by name"
      peek={(p) => ({ title: p.name, body: <PropertyList items={[
        { label: 'Status', value: <Status of={priceListStatus} value={p.status} /> }, { label: 'Against trade', value: `${signed(p.adjustment)}%` }, { label: 'Currency', value: p.currency },
        { label: 'Customers', value: number(p.customers) }, { label: 'Products', value: number(p.products) }, { label: 'Starts', value: mediumDate(p.validFrom) }, { label: 'Ends', value: p.validTo ? mediumDate(p.validTo) : 'No end date' },
      ]} /> })}
      item={(p) => ({ title: p.name, detail: `${p.currency} · ${plural(p.customers, 'customer')}`, end: <><span className="ws-number">{signed(p.adjustment)}%</span><Status of={priceListStatus} value={p.status} /></> })}
      empty={{ icon: 'layers', title: 'Everyone pays the trade price', body: 'Add a price list to give a group of customers their own prices, for a season or for good.' }} />
  );
}

// --- Imports ------------------------------------------------------------------------
export function ImportsPage() {
  useData();
  return (
    <Collection<ImportRun> id="imports" title="Imports" noun="imports" rows={all('imports')} defaultSort="-at"
      columns={[
        { id: 'file', label: 'File', render: (r) => <strong className="ws-Name">{r.file}</strong>, sort: (r) => r.file },
        { id: 'status', label: 'Result', render: (r) => <Status of={importStatus} value={r.status} />, ranked: true, sort: (r) => r.status },
        { id: 'kind', label: 'What', render: (r) => r.kind, sort: (r) => r.kind, from: 800 },
        { id: 'person', label: 'Who', render: (r) => <PersonName id={r.personId} />, sort: (r) => byId('people', r.personId)!.name, from: 1120 },
        { id: 'at', label: 'When', render: (r) => ago(r.at), date: true, sort: (r) => r.at, numeric: true, from: 960 },
        { id: 'rows', label: 'Rows imported', render: (r) => `${number(r.imported)} of ${number(r.rows)}`, sort: (r) => r.imported, numeric: true },
      ]}
      filters={[{ key: 'status', label: 'Result', options: optionsOf<ImportRun, ImportRun['status']>(importStatus, (r) => r.status) }, { key: 'kind', label: 'What', options: optionsFrom<ImportRun>(['Products', 'Customers', 'Orders'], (r) => r.kind) }]}
      search={(r) => `${r.file} ${r.id}`} searchLabel="Search by file name"
      peek={(r) => ({ title: r.file, body: (
        <>
          <PropertyList items={[{ label: 'Result', value: <Status of={importStatus} value={r.status} /> }, { label: 'What', value: r.kind }, { label: 'Rows', value: number(r.rows) }, { label: 'Imported', value: number(r.imported) }, { label: 'Skipped', value: number(r.skipped) }, { label: 'Number', value: r.id, copyValue: r.id }]} />
          <Timeline events={[
            { id: 'b', title: r.status === 'failed' ? 'Stopped: the date column was not a date' : `${plural(r.imported, 'row')} imported`, icon: r.status === 'failed' ? 'danger' : 'check', time: dateTime(r.at + 90_000), dateTime: new Date(r.at + 90_000).toISOString() },
            { id: 'a', title: `Uploaded by ${byId('people', r.personId)!.name}`, icon: 'upload', time: dateTime(r.at), dateTime: new Date(r.at).toISOString() },
          ]} />
        </>
      ) })}
      item={(r) => ({ title: r.file, detail: `${r.kind} · ${ago(r.at)}`, end: <Status of={importStatus} value={r.status} /> })}
      actions={<ButtonLink variant="solid" href="/imports/new" iconStart={<Icon name="upload" />}>Import data</ButtonLink>}
      empty={{ icon: 'upload', title: 'Nothing imported yet', body: 'Bring in products, customers or open orders from a CSV file. You can check every row before it is added.', action: <ButtonLink variant="solid" href="/imports/new">Import data</ButtonLink> }} />
  );
}

