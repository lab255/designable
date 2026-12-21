'use client';

import { AgentTarget, useAgent, useAgentScope, useAgentTools, type AgentTool } from '@able.online/design/agent';
import { DraftScope, documentName, fillDeclaration, fills } from '../app/assistant';
import { useContext, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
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
  return scope ? <AgentTarget id={scope + '/' + name} label={label}>{children}</AgentTarget> : children;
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
  const { store, marks, calls, show } = useAgent();
  const filled = [...marks].filter(([id, mark]) => scope && id.startsWith(scope + '/') && mark.state === 'changed');
  const nextField = useRef(0);
  const current = useRef(draft);
  current.current = draft;
  const read = (target: string) => ({ value: fieldValue(current.current, fieldKey(target)) });
  useAgentScope(scope || 'edit-order', { read });
  useAgentTools(!scope ? [] : [{
    ...fillDeclaration,
    targets: () => fills().map(([key]) => scope + '/' + key),
    preview() {
      const request = store.getSnapshot().messages.findLast(m => m.role === 'user' && m.status === 'complete');
      if (!request?.context?.some(item => item.target === scope) ||
          !request.context.some(item => item.file?.name === documentName))
        throw Error('Attach the sample purchase order and include the current draft.');
      const d = current.current;
      if (d.customerId && d.customerId !== 'C-1006') throw Error('Start a blank order to use the sample.');
      return fills().flatMap(([key,label,value,display]) => {
        const target = scope + '/' + key;
        const before = read(target);
        // Preserve earlier edits. A reference still being typed belongs in the
        // store's claimed-field path, where the person can use or skip it.
        const typing = key === 'reference' && store.registry.nodes.get(target)?.contains(document.activeElement);
        return before.value && !typing ? [] : [{ id: target, target, label, before, after: { value, display } }];
      });
    },
    async run(_, { changes }) {
      // Stage the entire draft before committing any part of this call.
      const d = current.current;
      if (busy || saved.current || d.customerId && d.customerId !== 'C-1006')
        throw Error('Check the current order before continuing.');
      const next = { ...d, address: { ...d.address }, lines: [...d.lines] };
      for (const c of changes) {
        const key = fieldKey(c.target);
        if (!c.target.startsWith(scope + '/') || read(c.target).value !== c.before.value)
          throw Error('This field has changed. Check it before continuing.');
        const value = String(c.after.value);
        const address = addressKeys.find(k => k === key);
        if (address) next.address[address] = value;
        else if (key === 'customerId') next.customerId = value;
        else if (key === 'reference') next.reference = value;
        else {
          const product = products.find(p => p.id === key);
          if (!product) throw Error('This item is no longer available.');
          next.lines.push({ sku: key, qty: Number(value), price: product.price });
        }
      }
      current.current = next;
      setDraft(next);
      return plural(changes.length, 'field') + ' filled';
    },
  } satisfies AgentTool]);
  useEffect(() => { if (scope) store.refresh(); }, [store, scope, draft]);
  const answer = calls.findLast(c => c.tool === 'ask_user' && c.targets?.includes(scope + '/postcode'));
  useEffect(() => {
    if (answer?.status === 'done' && typeof answer.output === 'string' && !current.current.address.postcode)
      setAddress({ postcode: answer.output });
  }, [answer]);
  const submit = async () => {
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
                <li key={line.sku + i}>
                  <AgentTarget as="span" className="ws-Two" style={{ paddingInlineEnd: 'var(--able-hit-target)' }} id={scope + '/' + (draft.lines.findIndex(l => l.sku === line.sku) === i ? line.sku : i)}
                  label={name}>

                    <span>{name}</span><Text as="span" role="footnote" tone="secondary">{line.sku}, €{amount(line.price)} each</Text>
                  </AgentTarget>
                  <NumberField aria-label={`Quantity of ${name}`} minValue={1} maxValue={999} value={line.qty} onChange={(qty) => set({ lines: draft.lines.map((l, j) => (j === i ? { ...l, qty: qty || 1 } : l)) })} />
                  <span className="ws-number ws-Lines-amount">{amount(line.qty * line.price)}</span>
                  <Button variant="ghost" iconOnly aria-label={`Remove ${name}`} onPress={() => {
                    set({ lines: draft.lines.filter((_, j) => j !== i) });
                    requestAnimationFrame(() => form.current?.querySelector<HTMLInputElement>('[data-add-line] input')?.focus());
                  }}><Icon name="close" /></Button>
                </li>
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
      <div className="ws-ActionBar" data-new-order={scope ? '' : undefined}>
        <Button type="submit" variant="solid" isPending={busy}>{order ? 'Save changes' : 'Create order'}</Button>
        <ButtonLink href={order ? `/orders/${order.id}` : '/orders'}>Cancel</ButtonLink>
        <Text as="span" role="callout" tone="secondary" aria-live="polite">{dirty ? 'Unsaved changes' : ''}</Text>
        {scope && <Button variant="link" size="small" isDisabled={!filled.length}
          style={{ visibility: filled.length ? 'visible' : 'hidden' }}
          onPress={() => void show(filled[nextField.current++ % filled.length]![0])}>
          {plural(filled.length, 'field')} filled by Assistant</Button>}
      </div>
    </Form>
  );
}
