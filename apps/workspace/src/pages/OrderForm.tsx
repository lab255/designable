'use client';

import { AgentMarker, AgentTarget, useAgent, useAgentActions, type AgentActions, type AgentChange } from '@able.online/design/agent';
import { DraftScope, documentName } from '../app/assistant';
import { useCallback, useContext, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  Banner, Breadcrumb, Breadcrumbs, Button, ButtonLink, ComboBox, Form, FormSection, Icon, Link, ListBoxItem, NumberField, Radio, RadioGroup,
  Select, Text, TextField,
} from '@able.online/design/react';
import { PageHeader, Screen, useTitle } from '../ui/Screen';
import { PanelSkeleton } from '../ui/bits';
import { focusWhenDrawn } from '../app/focus';
import { useUnsavedGuard } from '../app/Shell';
import { navigate, useRoute } from '../app/router';
import { add, all, byId, done, save, update, useData } from '../app/store';
import { amount, money, plural } from '../data/format';
import { DAY, ME, NOW } from '../data/seed';
import type { Address, Order, OrderLine } from '../data/types';
import { NotFound } from './NotFound';

interface Draft {
  customerId: string | null;
  reference: string;
  address: Address;
  service: Order['service'];
  note: string;
  lines: OrderLine[];
}
const COUNTRIES = ['United Kingdom', 'Ireland', 'Netherlands', 'Belgium', 'Poland', 'Denmark'];

/** A pattern per country, and an example that shows it. */
const POSTCODES: Record<string, { test: RegExp; example: string }> = {
  'United Kingdom': { test: /^[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}$/i, example: 'BS1 4DJ' },
  Ireland: { test: /^[A-Z]\d[\dW] ?[A-Z\d]{4}$/i, example: 'T12 X704' },
  Netherlands: { test: /^\d{4} ?[A-Z]{2}$/i, example: '3011 BN' },
  Belgium: { test: /^\d{4}$/, example: '2018' },
  Poland: { test: /^\d{2}-\d{3}$/, example: '80-331' },
  Denmark: { test: /^\d{4}$/, example: '6700' },
};

const blank: Draft = { customerId: null, reference: '', address: { name: '', line1: '', city: '', postcode: '', country: 'United Kingdom' }, service: 'Standard', note: '', lines: [] };

export function OrderForm({ id }: { id?: string }) {
  useData();
  const order = byId('orders', id);
  const { query } = useRoute();
  useTitle(id ? `Edit ${id}` : 'New order', 'Orders');
  if (id && !order) return <NotFound what={`order ${id}`} back={{ href: '/orders', label: 'All orders' }} />;
  const header = (
    <PageHeader
      breadcrumbs={<Breadcrumbs>
        <Breadcrumb><Link href="/orders">Orders</Link></Breadcrumb>
        {id ? <Breadcrumb><Link href={`/orders/${id}`}>{id}</Link></Breadcrumb> : null}
        <Breadcrumb><Link>{id ? 'Edit' : 'New order'}</Link></Breadcrumb>
      </Breadcrumbs>}
      title={id ? `Edit ${id}` : 'New order'}
    />
  );
  return (
    <Screen id={`edit-${id ?? 'new'}`} what={id ? 'this order' : 'the order form'} header={header} skeleton={<PanelSkeleton label="order form" lines={8} />}>
      {() => <Fields order={order} focus={query.get('focus')} prefill={query.get('customer')} />}
    </Screen>
  );
}

const fieldKey = (target: string) => target.split('/')[1]!;
const addressKeys = ['name', 'line1', 'city', 'postcode'] as const;

function fieldValue(draft: Draft, key: string): string {
  if (key === 'customerId') return draft.customerId ?? '';
  if (key === 'reference') return draft.reference;
  const address = addressKeys.find(k => k === key);
  if (address) return draft.address[address];
  return draft.lines.filter(l => l.sku === key).map(l => l.qty).join(',');
}

function Filled({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  const scope = useContext(DraftScope);
  const { store } = useAgent();
  if (!scope) return children;
  const id = scope + '/' + name;
  const r = store.target(id);
  return <AgentTarget id={id} label={label} onBlur={event => {
    // Tab can leave via the marker. Keep the review open while focus is in its popover.
    if (r?.status === 'applied' && !event.currentTarget.contains(event.relatedTarget) &&
      !event.relatedTarget?.closest('.able-AgentMarker-review')) store.review(r.change.id);
  }} style={{ scrollMarginBlock: '7rem' }}>
    {children}
    {r && <Text as="span" role="footnote" tone="secondary">{r.status === 'applied'
      ? 'Filled from ' + documentName : r.change.reason}</Text>}
  </AgentTarget>;
}

function Fields({ order, focus, prefill }: { order: Order | undefined; focus: string | null; prefill: string | null }) {
  const initial = useMemo<Draft>(() => {
    if (order) return { customerId: order.customerId, reference: order.reference, address: order.address, service: order.service, note: order.note, lines: order.lines };
    const customer = byId('customers', prefill);
    return customer ? { ...blank, customerId: customer.id, address: { ...blank.address, name: customer.name, city: customer.city, country: customer.country } } : blank;
    // The draft starts from the record once; later changes are the user's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [noLines, setNoLines] = useState(false);
  const saved = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial) && !saved.current;
  useUnsavedGuard(dirty);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const setAddress = (patch: Partial<Address>) => setDraft((d) => ({ ...d, address: { ...d.address, ...patch } }));
  const postcode = POSTCODES[draft.address.country]!;
  const products = useMemo(() => all('products').filter((p) => p.status !== 'discontinued'), []);
  const total = draft.lines.reduce((sum, l) => sum + l.qty * l.price, 0);

  useEffect(() => {
    if (focus) form.current?.querySelector<HTMLInputElement>(`[name="${focus}"]`)?.focus();
  }, [focus]);

  const scope = useContext(DraftScope);
  const { store, changes, show, reject, review } = useAgent();
  const [notice, setNotice] = useState(false);
  const unchecked = [...changes.values()].filter(r => scope && r.change.target.startsWith(scope + '/') &&
    !r.reviewed && r.status === 'applied');
  const current = useRef(draft);
  current.current = draft;
  const write = useCallback((c: AgentChange, undo: boolean) => {
    const key = fieldKey(c.target);
    const d = current.current;
    if (busy || !scope || fieldValue(d, key) !== (undo ? c.after : c.before).value)
      throw Error('This field has changed. Check it before continuing.');
    const value = String((undo ? c.before : c.after).value);
    const address = addressKeys.find(k => k === key);
    let next: Draft;
    if (address) next = { ...d, address: { ...d.address, [address]: value } };
    else if (key === 'customerId') next = { ...d, customerId: value || null };
    else if (key === 'reference') next = { ...d, reference: value };
    else {
      const product = products.find(p => p.id === key);
      if (!product) throw Error('This item is no longer available.');
      const lines = d.lines.filter(l => l.sku !== key);
      if (value) lines.push({ sku: key, qty: Number(value), price: product.price });
      next = { ...d, lines };
    }
    current.current = next;
    setDraft(next);
  }, [busy, scope, products]);
  const actions = useMemo<AgentActions>(() => ({
    read: target => ({ value: fieldValue(current.current, fieldKey(target)) }),
    apply: async c => write(c, false), undo: async c => write(c, true),
  }), [write]);
  useAgentActions(scope || 'edit-order', actions);
  useEffect(() => { if (scope) store.refresh(); }, [store, scope, draft]);
  const bypass = useRef(false);
  const submit = async () => {
    const anyway = bypass.current;
    bypass.current = false;
    if (unchecked.length && !anyway) {
      setNotice(true);
      focusWhenDrawn(() => document.getElementById('check-fills'));
      return;
    }
    if (!draft.lines.length) {
      setNoLines(true);
      form.current?.querySelector<HTMLInputElement>('[data-add-line] input')?.focus();
      return;
    }
    setBusy(true);
    setProblem(null);
    const { customerId, ...rest } = draft;
    try {
      if (order) {
        const fixed = order.issue === 'address';
        const { result: undo, queued } = await save(`Changes to ${order.id}`, () => update('orders', [order.id], {
          ...rest, total: Math.round(total * 100) / 100, ...(fixed ? { issue: null, status: 'picking' as const } : {}),
        }));
        saved.current = true;
        navigate(`/orders/${order.id}`, { force: true });
        done(fixed ? `${order.id} corrected and back in picking` : `${order.id} saved`, undo, queued ? 'Saved on this device. It will be sent when you are back online.' : undefined);
      } else {
        const id = `MP-${58232 + all('orders').filter((o) => Number(o.id.slice(3)) > 58231).length}`;
        const { result: undo, queued } = await save(`New order ${id}`, () => add('orders', [{
          ...rest, id, customerId: customerId!, ownerId: ME, status: 'confirmed', issue: null, channel: 'Phone', total: Math.round(total * 100) / 100,
          warehouse: rest.address.country === 'Poland' ? 'Gdańsk' : ['United Kingdom', 'Ireland'].includes(rest.address.country) ? 'Bristol' : 'Rotterdam',
          placed: NOW, promised: NOW + 3 * DAY,
        }]));
        saved.current = true;
        unchecked.forEach(r => review(r.change.id));
        navigate(`/orders/${id}`, { force: true });
        done(`${id} created`, () => { undo(); navigate('/orders'); }, queued ? 'Saved on this device. It will be sent when you are back online.' : undefined);
      }
    } catch {
      setProblem('The server did not accept the change. Everything you entered is still here, so you can try again.');
      setBusy(false);
      focusWhenDrawn(() => document.getElementById('save-problem'));
    }
  };

  return (
    <Form ref={form} className="ws-Form" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      {problem && <div id="save-problem" tabIndex={-1}><Banner tone="danger" title="Your changes are not saved">{problem}</Banner></div>}
      {!order && (
        <FormSection title="Customer">
          <Filled name="customerId" label="Customer"><ComboBox label="Customer" isRequired name="customer" selectedKey={draft.customerId} placeholder="Type a company name" errorMessage="Choose the customer this order is for."
            defaultItems={all('customers').filter((c) => c.status === 'active')} onSelectionChange={(key) => {
              const customer = byId('customers', key ? String(key) : null);
              set({ customerId: customer?.id ?? null });
              if (customer) setAddress({ name: customer.name, city: customer.city, country: customer.country });
            }}>
            {(c) => <ListBoxItem id={c.id} textValue={c.name}>{c.name}</ListBoxItem>}
          </ComboBox></Filled>
        </FormSection>
      )}
      <FormSection title="Delivery address" description={order?.issue === 'address' ? 'The carrier could not match this address. The postcode looks incomplete.' : undefined}>
        <Filled name="name" label="Company or person"><TextField label="Company or person" name="name" autoComplete="organization" isRequired value={draft.address.name} onChange={(name) => setAddress({ name })} errorMessage="Enter who the parcel is for." /></Filled>
        <Filled name="line1" label="Street and number"><TextField label="Street and number" name="line1" autoComplete="address-line1" isRequired value={draft.address.line1} onChange={(line1) => setAddress({ line1 })} errorMessage="Enter the street and number." /></Filled>
        <div className="ws-Form-row">
          <Filled name="postcode" label="Postcode"><TextField label="Postcode" name="postcode" autoComplete="postal-code" isRequired value={draft.address.postcode} onChange={(value) => {
            const suggestion = store.target(scope + '/postcode');
            if (suggestion?.status === 'suggested') reject(suggestion.change.id);
            setAddress({ postcode: value });
          }}
            description={`For example, ${postcode.example}`} validate={(v) => (v && !postcode.test.test(v.trim()) ? `Enter a full postcode, like ${postcode.example}.` : null)}
            errorMessage={({ validationDetails }) => (validationDetails.valueMissing ? `Enter a postcode, like ${postcode.example}.` : `This postcode is incomplete. Enter it in full, like ${postcode.example}.`)} /></Filled>
          <Filled name="city" label="Town or city"><TextField label="Town or city" name="city" autoComplete="address-level2" isRequired value={draft.address.city} onChange={(city) => setAddress({ city })} errorMessage="Enter the town or city." /></Filled>
        </div>
        <Select label="Country" name="country" selectedKey={draft.address.country} onSelectionChange={(key) => setAddress({ country: String(key) })}>
          {COUNTRIES.map((c) => <ListBoxItem key={c} id={c}>{c}</ListBoxItem>)}
        </Select>
      </FormSection>
      <FormSection title="Dispatch">
        <RadioGroup label="Service" value={draft.service} onChange={(service) => set({ service: service as Order['service'] })}>
          <Radio value="Standard" description="Two to four working days">Standard</Radio>
          <Radio value="Express" description="Next working day if ordered before 14:00">Express</Radio>
          <Radio value="Collection" description="The customer picks it up from the trade counter">Collection</Radio>
        </RadioGroup>
        <Filled name="reference" label="Customer’s reference"><TextField label="Customer’s reference" name="reference" isRequired value={draft.reference} onChange={(reference) => set({ reference })} errorMessage="Enter the customer’s PO number." /></Filled>
        <TextField label="Delivery instructions" name="note" necessityIndicator="optional" rows={2} value={draft.note} onChange={(note) => set({ note })} description="Printed on the label." />
      </FormSection>
      <FormSection title="Items">
        {draft.lines.length > 0 && (
          <ul className="ws-Lines">
            {draft.lines.map((line, i) => {
              const name = byId('products', line.sku)?.name ?? line.sku;
              return (
                <AgentTarget as="li" key={line.sku + i} id={scope + '/' + (draft.lines.findIndex(l => l.sku === line.sku) === i ? line.sku : i)}
                  label={name} marker="none">

                  <span className="ws-Two"><span>{name}</span><Text as="span" role="footnote" tone="secondary">{line.sku}, €{amount(line.price)} each</Text>
                    {scope && draft.lines.findIndex(l => l.sku === line.sku) === i && store.target(scope + '/' + line.sku) &&
                      <Text as="span" role="footnote">Filled from {documentName} <AgentMarker id={scope + '/' + line.sku} /></Text>}
                  </span>
                  <NumberField aria-label={`Quantity of ${name}`} minValue={1} maxValue={999} value={line.qty} onChange={(qty) => set({ lines: draft.lines.map((l, j) => (j === i ? { ...l, qty: qty || 1 } : l)) })} />
                  <span className="ws-number ws-Lines-amount">{amount(line.qty * line.price)}</span>
                  <Button variant="ghost" iconOnly aria-label={`Remove ${name}`} onPress={() => {
                    set({ lines: draft.lines.filter((_, j) => j !== i) });
                    requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('[data-add-line] input')?.focus());
                  }}><Icon name="close" /></Button>
                </AgentTarget>
              );
            })}
          </ul>
        )}
        <div data-add-line="">
          <ComboBox key={draft.lines.length} label="Add a product" placeholder="Type a name or code" defaultItems={products} isInvalid={noLines && !draft.lines.length}
            errorMessage="Add at least one product." onSelectionChange={(key) => {
              const product = byId('products', key ? String(key) : null);
              if (!product) return;
              setNoLines(false);
              set({ lines: [...draft.lines, { sku: product.id, qty: 1, price: product.price }] });
              requestAnimationFrame(() => [...(form.current?.querySelectorAll<HTMLInputElement>('.ws-Lines input') ?? [])].at(-1)?.focus());
            }}>
            {(p) => <ListBoxItem id={p.id} textValue={`${p.name} ${p.id}`}>{p.name}</ListBoxItem>}
          </ComboBox>
        </div>
        <div className="ws-Lines-total" aria-live="polite"><span>{plural(draft.lines.length, 'item')}, before tax</span><strong className="ws-number">{money(total)}</strong></div>
      </FormSection>
      {notice && unchecked.length > 0 && <div id="check-fills" tabIndex={-1} role="group" aria-label="Check assistant entries" style={{ scrollMarginBlock: '8rem' }}>
        <Banner tone="info" title={plural(unchecked.length, 'unchecked field') + ' filled by the assistant'}>
          <Button onPress={() => void show(unchecked[0]!.change.target)}>Check fields</Button>
          <Button onPress={() => {
            bypass.current = true;
            form.current?.requestSubmit();
            bypass.current = false;
          }}>Submit anyway</Button>
        </Banner>
      </div>}
      <div className="ws-ActionBar">
        <Button type="submit" variant="solid" isPending={busy}>{order ? 'Save changes' : 'Create order'}</Button>
        <ButtonLink href={order ? `/orders/${order.id}` : '/orders'}>Cancel</ButtonLink>
        <Text as="span" role="callout" tone="secondary" aria-live="polite">{dirty ? 'Unsaved changes' : ''}</Text>
      </div>
    </Form>
  );
}
