'use client';

import { createContext } from 'react';
import {
  createScriptedAgent, createScriptedSession, type AgentAdapter, type AgentChange, type AgentResult,
  type AgentStore, type AgentTimeline, type AgentTool, type AgentValue,
} from '@able.online/design/agent';
import { byId, all, save, update, isOffline } from './store';
import { DAY, FIXED_FAILED, NOW, WAREHOUSES } from '../data/seed';
import { plural, shortDate } from '../data/format';
import type { Order } from '../data/types';

export const DraftScope = createContext('');
export const documentName = 'PO-2291.pdf';
export const planPrompt = 'Re-plan the late Rotterdam orders.';
export const addressPrompt = 'Check the delivery address.';
export const fillPrompt = 'Fill this order from the attached PDF.';
export const addressTarget = 'orders/' + FIXED_FAILED + '/postcode';
export const planTarget = (id: string) => 'orders/' + id;
const comparePrompt = 'What are my options for MP-58121?';
export function prompts(path: string) {
  if (path === '/orders/new') return [fillPrompt];
  if (path === '/orders/' + FIXED_FAILED) return [addressPrompt];
  return path === '/orders' ? [planPrompt, comparePrompt] : [];
}

const columns = ['warehouse','promised','service'] as const;
type Plan = { order: string; warehouse?: Order['warehouse']; days?: number; service?: Order['service'] };
const patch = (input: Plan): Partial<Order> => ({
  ...(input.warehouse && { warehouse: input.warehouse }),
  ...(input.days && { promised: NOW + DAY * input.days }),
  ...(input.service && { service: input.service }),
});
function value(o: Order, key: string): AgentValue {
  if (key === 'postcode') return { value: JSON.stringify([o.address, o.issue, o.status]), display: o.address.postcode };
  const column = columns.find(k => k === key);
  if (!column) return { value: null };
  return { value: JSON.stringify([o[column], o.status]), display: column === 'promised' ? shortDate(o.promised) : String(o[column]) };
}
export function readOrder(target: string) {
  const [,id,key] = target.split('/');
  const o = byId('orders', id);
  return o ? value(o,key!) : { value: null };
}
function writable() {
  if (isOffline() || new URLSearchParams(location.search).get('demo') === 'denied')
    throw Error('Check your connection and editing access.');
}
async function commit(changes: readonly AgentChange[], undo = false) {
  if (!changes.length) throw Error('The order already has these values.');
  const id = changes[0]!.target.split('/')[1]!;
  await save((undo ? 'Restore ' : 'Update ') + id, () => {
    writable();
    if (location.pathname === '/orders/' + id + '/edit') throw Error('Finish editing the order first.');
    const fields: Partial<Order> = {};
    for (const c of changes) {
      if (c.target.split('/')[1] !== id || readOrder(c.target).value !== (undo ? c.after : c.before).value)
        throw Error(id + ' changed. Check the order again.');
      const next = JSON.parse(String((undo ? c.before : c.after).value));
      if (c.target === addressTarget) [fields.address, fields.issue, fields.status] = next;
      else Object.assign(fields, { [c.target.split('/')[2]!]: next[0] });
    }
    update('orders', [id], fields);
  });
}

const late = () => all('orders').filter(o => o.warehouse === 'Rotterdam' && o.promised < NOW &&
  ['confirmed','picking'].includes(o.status) && o.service === 'Standard');
const dispatch: AgentTool<Plan> = {
  name: 'reschedule_order', title: 'Reschedule order', description: 'Reschedule an active order. Days are relative to 12 November.',
  risk: 'reversible', effect: 'write',
  input: { type: 'object', additionalProperties: false, required: ['order'], properties: {
    order: { type: 'string', pattern: '^MP-[0-9]+$' }, days: { type: 'integer', minimum: 1, maximum: 30 },
    warehouse: { type: 'string', enum: WAREHOUSES }, service: { type: 'string', enum: ['Standard','Express'] },
  } },
  targets: p => p.order ? Object.keys(patch(p as Plan)).map(k => planTarget(p.order!) + '/' + k) : [],
  describe: p => 'Reschedule ' + p.order + (p.service === 'Express' ? ' · adds €18.40' : ''),
  preview(p) {
    const o = byId('orders',p.order);
    if (!o || !['confirmed','picking'].includes(o.status)) throw Error('This order is no longer available for dispatch.');
    const next = { ...o, ...patch(p) };
    return columns.flatMap(key => {
      const target = planTarget(o.id) + '/' + key;
      return next[key] === o[key] ? [] : [{ id: target, target, label: key[0]!.toUpperCase() + key.slice(1),
        before: value(o,key), after: value(next,key) }];
    });
  },
  async run(p, { changes }) { await commit(changes); return 'Moved ' + p.order + ' to ' + changes.map(c => c.after.display).join(' · '); },
  async undo(_, { changes }) { await commit(changes,true); },
};
const correct: AgentTool = {
  name: 'correct_postcode', title: 'Correct postcode', description: 'Restore the missing postcode on MP-58214 from the delivery note.',
  risk: 'reversible', effect: 'write', input: { type: 'object', properties: {}, additionalProperties: false },
  targets: () => [addressTarget], describe: () => 'Correct the postcode on ' + FIXED_FAILED,
  preview() {
    const o = byId('orders', FIXED_FAILED)!;
    if (o.issue !== 'address' || o.address.postcode !== 'BS1 4') throw Error('There is no incomplete postcode to correct.');
    return [{ id: addressTarget, target: addressTarget, label: 'Postcode', before: readOrder(addressTarget),
      after: value({ ...o, address: { ...o.address, postcode: 'BS1 4DJ' }, issue: null, status: 'picking' }, 'postcode') }];
  },
  async run(_, { changes }) { await commit(changes); return 'Corrected the delivery address'; },
  async undo(_, { changes }) { await commit(changes,true); },
};
const email: AgentTool<{ orders: string[] }> = {
  name: 'notify_customers', title: 'Email customers', description: 'Simulate sending the new dates to customers.',
  risk: 'consequential', effect: 'write', input: { type: 'object', required: ['orders'], additionalProperties: false,
    properties: { orders: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'string', pattern: '^MP-[0-9]+$' } } } },
  describe: p => 'Email ' + plural(p.orders.length,'customer'),
  consequence: p => 'Quayside will email the new delivery dates for ' + p.orders.join(', ') + '.',
  async run(p) {
    writable();
    if (p.orders.some(id => !byId('orders',id))) throw Error('Check the order numbers.');
    return 'Simulated delivery to ' + plural(p.orders.length,'customer');
  },
};
export const orderTools: AgentTool[] = [dispatch, correct, email, {
  name: 'find_late_orders', title: 'Finding late orders', description: 'List active late standard orders in Rotterdam.',
  input: { type: 'object', properties: {}, additionalProperties: false }, risk: 'view', effect: 'read',
  run: async () => late().map(o => ({ order: o.id, promised: shortDate(o.promised) })),
}, {
  name: 'compare_dispatch_options', title: 'Compare dispatch options', description: 'Preview a dispatch plan. Use present_options with reschedule_order to offer choices.',
  risk: 'view', effect: 'preview', input: dispatch.input, preview: p => dispatch.preview!(p as Plan),
}];

export const fillDeclaration = {
  name: 'fill_order_form', title: 'Fill order form', description: 'Fill blank fields from the sample PO-2291.pdf.',
  risk: 'draft', effect: 'write', input: { type: 'object', additionalProperties: false,
    required: ['document'], properties: { document: { const: documentName } } },
} as const;

export const fills = () => [
  ['customerId', 'Customer', 'C-1006', byId('customers', 'C-1006')!.name],
  ['name', 'Company or person', byId('customers', 'C-1006')!.name],
  ['line1', 'Street and number', '14 Wharf Street'],
  ['city', 'Town or city', 'Bristol'],
  ['reference', 'Customer’s reference', 'PO-2291'],
  ['VLV-1000', 'DN15 valves', '2', '2 × DN15'],
  ['VLV-1001', 'DN20 valves', '4', '4 × DN20'],
] as const;

const turn = { type: 'turn.end', reason: 'tool_use' } as const;
function call(id: string, tool: string, input: unknown, wait = 450): AgentTimeline {
  return [{ type: 'call.start', id, tool, executes: 'app' }, { type: 'call.input', id, fragment: JSON.stringify(input) },
    { wait }, { type: 'call.ready', id, input }];
}
function reply(delta: string): AgentTimeline { return [{ type: 'text', delta }]; }
const friday = (order: string) => ({ order, warehouse: 'Gdańsk', days: 2 });
const thursday = (order: string) => ({ order, days: 1 });
function compare(order: string): AgentTimeline {
  return [{ type: 'note', text: 'Checking sailings…' }, { wait: 850 },
    { type: 'call.start', id: 'rates', tool: 'Sailings', executes: 'remote', hold: 'done-elsewhere', risk: 'view',
      effect: 'read', source: { kind: 'mcp', server: 'Carrier rates' } },
    { type: 'call.result', id: 'rates', output: 'Looked up 3 sailings' }, { wait: 800 },
    ...call('options','present_options',{ title: 'Three ways to ship ' + order, recommended: 'express', options: [
      { id: 'fri', label: 'Gdańsk · Fri', summary: 'Carriage €42.00', calls: [{ tool: dispatch.name, input: friday(order) }] },
      { id: 'express', label: 'Express · Thu', summary: 'Carriage €60.40', calls: [{ tool: dispatch.name, input: { ...thursday(order), service: 'Express' } }] },
    ] }), turn];
}

export function assistant(scope: string, store: AgentStore): AgentAdapter {
  let notify = false;
  let allOrders = false;
  function respond(results: readonly AgentResult[]): AgentTimeline | undefined {
    const first = results[0];
    if (first?.id === 'find') {
      const ids = (first.output as { order: string }[] | undefined)?.map(o => o.order) ?? [];
      if (!ids.length) return reply('No late standard deliveries in Rotterdam need a new plan.');
      const batch = allOrders ? ids : ids.slice(0,3);
      return [{ type: 'text', delta: plural(batch.length,'late Rotterdam order') + ' can ship sooner. ' }, { wait: 850 },
        { type: 'text', delta: 'Gdańsk has stock for the first one. The others can leave tomorrow.' }, { wait: 750 },
        ...batch.flatMap((order,i) => call(order,dispatch.name,i === 0 ? friday(order) :
          i === 2 && !allOrders ? { order, service: 'Express' } : thursday(order), allOrders ? 150 : 600)), turn];
    }
    if (first?.id.startsWith('MP-')) {
      const orders = results.filter(r => !r.error && !r.denial).map(r => r.id);
      if (notify && orders.length) return [...call('email',email.name,{ orders }), turn];
      return reply(plural(orders.length,'order') + ' rescheduled.' + (results[2]?.denial ? ' ' + results[2].id + ' stays on Standard.' : ''));
    }
    if (first?.id === 'email') return reply(first.error ? 'Understood. No emails were sent.' : 'The demo emails are ready. No real messages were sent.');
    if (first?.id === 'ask') return reply(first.output ? 'Thanks. The order is ready to check.' : 'Please check the postcode before submitting.');
    if (first?.id === 'options') return reply(first.children?.some(c => c.status === 'done') ? 'Dispatch updated.' : 'Nothing changed.');
    if (first?.id === 'fill' && !first.error && store.registry.scopes.get(scope)?.read?.(scope + '/postcode').value === '')
      return [{ type: 'text', delta: 'I filled the blank fields. One I couldn’t read.' },
        ...call('ask','ask_user',{ kind: 'choice', question: 'Is the postcode BS1 4DJ?', target: scope + '/postcode',
          context: 'The last letter is smudged on the scan.', options: ['BS1 4DJ','BS1 4DU'].map(id => ({ id, label: id })) }), turn];
    if (first?.error) return reply(first.error);
  }
  const scripted = createScriptedAgent([], { realtime: true, onRespond: respond });
  let active = scripted;
  return { ...scripted, send(input, ctx) {
    notify = /customer|email/i.test(input.text) || ctx.mode === 'auto' && /\b(every|all)\b/i.test(input.text);
    allOrders = /\b(every|all)\b/i.test(input.text) || ctx.mode === 'auto';
    function script(): AgentTimeline {
      const path = location.pathname;
      if (path === '/orders/new') {
        if (!ctx.context.some(c => c.target === scope)) return reply('Include the current draft to fill its fields.');
        if (!ctx.context.some(c => c.file?.name === documentName)) return reply('Attach PO-2291.pdf to try the sample purchase order. Files stay on this device.');
        return [{ type: 'note', text: 'Reading PO-2291.pdf…' }, { wait: 800 },
          ...call('fill','fill_order_form',{ document: documentName },1000), turn];
      }
      if (path === '/orders/' + FIXED_FAILED) return [{ type: 'note', text: 'Compared with the delivery note' },
        { type: 'text', delta: 'The delivery note lists BS1 4DJ. Correcting the postcode returns this order to picking.' },
        ...call('address',correct.name,{},850), turn];
      if (path === '/orders' && /options|compare/i.test(input.text)) return compare(input.text.match(/MP-\d+/i)?.[0]?.toUpperCase() ?? 'MP-58121');
      if (path === '/orders' && /rotterdam|late|plan/i.test(input.text)) return [...call('find','find_late_orders',{},850),turn];
      return reply('Open Orders to re-plan late shipments, or New order to fill a draft from PO-2291.pdf.');
    }
    active = createScriptedAgent(script(), { realtime: true, onRespond: respond });
    return active.send(input,ctx);
  }, respond: (results,ctx) => active.respond(results,ctx), stop: () => active.stop() };
}

export function connect(store: AgentStore) {
  const session = store.openSession({ caller: { name: 'Claude Desktop', via: 'mcp' } });
  const relay = createScriptedSession([
    { wait: 1200 }, { tool: dispatch.name, input: friday('MP-58153') },
    { wait: 1500 }, { tool: dispatch.name, input: thursday('MP-58130') },
    { wait: 1500 }, { tool: 'ask_user', input: { kind: 'choice', question: 'Email both customers about their new dates?',
      options: [{ id: 'yes', label: 'Yes, email them' }, { id: 'no', label: 'No' }] } },
  ], { realtime: true });
  void relay.play(session).then(async results => {
    if (results.at(-1) === 'yes') await session.call(email.name, { orders: ['MP-58153','MP-58130'] });
  }).catch(() => { /* A denied or disconnected session stops here. */ });
}
