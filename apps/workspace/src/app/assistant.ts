'use client';

import { createContext } from 'react';
import {
  createScriptedAgent, type AgentActions, type AgentAdapter, type AgentEvent,
  type AgentStore, type AgentValue,
} from '@able.online/design/agent';
import { byId, all, save, toasts, update, isOffline } from './store';
import { DAY, FIXED_FAILED, NOW } from '../data/seed';
import { plural, shortDate } from '../data/format';
import type { Order } from '../data/types';

export const DraftScope = createContext('');
export const documentName = 'PO-2291.pdf';
export const planPrompt = 'Re-plan the late Rotterdam orders.';
export const addressPrompt = 'Check the delivery address.';
export const fillPrompt = 'Fill this order from the attached PDF.';
export const addressTarget = 'orders/' + FIXED_FAILED + '/postcode';
export const planTarget = (id: string) => 'orders/' + id + '/dispatch';

export function prompts(path: string) {
  if (path === '/orders/new') return [fillPrompt];
  if (path === '/orders/' + FIXED_FAILED) return [addressPrompt];
  return path === '/orders' ? [planPrompt] : [];
}

// Each row is one decision, including a warehouse move and its new promise.
function dispatch(o: Order, patch?: Partial<Order>): AgentValue {
  const { warehouse, promised, service, status } = { ...o, ...patch };
  return {
    value: JSON.stringify({ warehouse, promised, service, status }),
    display: [warehouse, shortDate(promised), service].join(' · '),
  };
}

function read(target: string): AgentValue {
  const o = byId('orders', target.split('/')[1]);
  if (!o) return { value: null };
  return target === addressTarget
    ? { value: JSON.stringify([o.address, o.issue, o.status]), display: o.address.postcode }
    : dispatch(o);
}

function plan(run: string): AgentEvent[] {
  const late = all('orders').filter(o => o.warehouse === 'Rotterdam' && o.promised < NOW &&
    ['confirmed', 'picking'].includes(o.status) && o.service === 'Standard').slice(0, 3);
  if (!late.length) return [{ type: 'text', delta: 'No late standard deliveries in Rotterdam need a new plan.' }];
  const changes = late.map((o, i) => ({
    id: run + o.id, action: 'dispatch', target: planTarget(o.id), label: 'Dispatch · ' + o.id,
    before: dispatch(o), after: dispatch(o, i === 0 ? { warehouse: 'Gdańsk', promised: NOW + 2 * DAY } :
      i === 1 ? { promised: NOW + DAY } : { service: 'Express' }),
    reason: ['Gdańsk has stock for the next sailing.', 'Space on tomorrow’s departure.', 'Express costs an extra €18.40.'][i],
  }));
  return [
    { type: 'step', id: 'read', label: 'Read late orders', status: 'done' },
    { type: 'step', id: 'stock', label: 'Checked stock and departures', status: 'done' },
    { type: 'propose', proposal: { id: run, changes, risk: 'reversible',
      finding: plural(changes.length, 'late Rotterdam order') + ' can ship sooner.' } },
  ];
}

const fills = () => [
  ['customerId', 'Customer', 'C-1006', byId('customers', 'C-1006')!.name],
  ['name', 'Company or person', byId('customers', 'C-1006')!.name],
  ['line1', 'Street and number', '14 Wharf Street'],
  ['city', 'Town or city', 'Bristol'],
  ['reference', 'Customer’s reference', 'PO-2291'],
  ['VLV-1000', 'DN15 valves', '2', '2 × DN15'],
  ['VLV-1001', 'DN20 valves', '4', '4 × DN20'],
] as const;

function fill(scope: string, run: string): AgentEvent[] {
  const events: AgentEvent[] = [{ type: 'text', delta: 'I filled the blank fields from PO-2291.pdf. Check the last letter of the postcode against the original.' }];
  for (const [key, label, value, display] of fills()) events.push({ type: 'act', change: {
    id: run + key, action: 'fill', target: scope + '/' + key, label,
    before: { value: '', display: 'Empty' }, after: { value, display }, reason: 'Filled from ' + documentName,
  } });
  events.push({ type: 'propose', proposal: {
    id: run, risk: 'draft', finding: 'BS1 4D? The scan is unclear.',
    changes: [{ id: run + 'postcode', action: 'fill', target: scope + '/postcode', label: 'Postcode',
      before: { value: '', display: 'Empty' }, after: { value: 'BS1 4DJ' }, reason: 'Low confidence. Check the last letter.' }],
  } });
  return events;
}

// The script factory receives text only. Bind the local file context per turn.
export function assistant(scope: string, store: AgentStore): AgentAdapter {
  return {
    send(input, ctx) {
      const run = crypto.randomUUID();
      const path = location.pathname;
      const reply = (delta: string): AgentEvent[] => [{ type: 'text', delta }];
      function script(): AgentEvent[] {
        if (path === '/orders/new') {
          if (!ctx.context.some(c => c.target === scope)) return reply('Include the current draft to fill its fields.');
          if (!ctx.context.some(c => c.file?.name === documentName))
            return reply('Attach PO-2291.pdf to try the sample purchase order. Files stay on this device.');
          const draft = store.scopes.get(scope);
          if (!draft) return reply('The order form is unavailable.');
          const customer = draft.read(scope + '/customerId').value;
          if (customer && customer !== 'C-1006') return reply('This order belongs to another customer. Start a blank order to use the sample.');
          // Preserve the person's edits, including on a second pass through the same PDF.
          return fill(scope, run).filter(event => {
            const change = event.type === 'act' ? event.change : event.type === 'propose' ? event.proposal.changes[0] : null;
            return !change || draft.read(change.target).value === '';
          });
        }
        if (path === '/orders/' + FIXED_FAILED) {
          const o = byId('orders', FIXED_FAILED)!;
          if (o.issue !== 'address' || o.address.postcode !== 'BS1 4') return reply('There is no incomplete postcode to correct.');
          return [{ type: 'propose', proposal: {
            id: run, risk: 'reversible', finding: 'The carrier could not match this address.',
            changes: [{ id: run + 'postcode', action: 'correct', label: 'Postcode · ' + o.id, target: addressTarget,
              before: read(addressTarget), after: { value: JSON.stringify([{ ...o.address, postcode: 'BS1 4DJ' }, null, 'picking']), display: 'BS1 4DJ' },
              reason: 'The delivery note lists BS1 4DJ. Correcting the postcode returns this order to picking.' }],
          } }];
        }
        if (path === '/orders' && /rotterdam|late|plan/i.test(input.text)) return plan(run);
        return reply('Open Orders to re-plan late shipments, or New order to fill a draft from PO-2291.pdf.');
      }
      return createScriptedAgent(script()).send(input, ctx);
    },
  };
}

export function orderActions(store: AgentStore): AgentActions {
  const transact: NonNullable<AgentActions['applyBatch']> = async (changes, direction) => {
    const undo = direction === 'undo';
    const title = plural(changes.length, 'order') + (undo ? ' restored' : ' updated');
    const patches = new Map<string, Partial<Order>>();
    await save(title, () => {
      if (isOffline() || new URLSearchParams(location.search).get('demo') === 'denied')
        throw Error('Check your connection and editing access.');
      for (const c of changes) {
        const id = c.target.split('/')[1]!;
        const expected = undo ? c.after : c.before;
        const next = undo ? c.before : c.after;
        if (location.pathname === '/orders/' + id + '/edit') throw Error('Finish editing the order first.');
        if (read(c.target).value !== expected.value || patches.has(id)) throw Error(id + ' changed. Check the order again.');
        if (c.target === addressTarget) {
          const [address, issue, status] = JSON.parse(String(next.value));
          patches.set(id, { address, issue, status });
        } else {
          const { warehouse, promised, service, status } = JSON.parse(String(next.value));
          if (status !== byId('orders', id)?.status) throw Error(id + ' has moved on.');
          patches.set(id, { warehouse, promised, service });
        }
      }
      update('orders', [...patches.keys()], o => patches.get(o.id)!);
    });
    toasts.add({ title, status: 'success', action: undo ? undefined : {
      label: 'Undo', onPress: async () => {
        if (!await store.undo(changes.map(c => c.id))) toasts.add({ title: 'Check the current order before undoing.', status: 'warning' });
      },
    } }, { timeout: 8000 });
  };
  return { read, check: c => location.pathname === '/orders/' + c.target.split('/')[1] + '/edit'
    ? 'Finish editing the order first.' : undefined, apply: c => transact([c], 'apply'), undo: c => transact([c], 'undo'), applyBatch: transact };
}
