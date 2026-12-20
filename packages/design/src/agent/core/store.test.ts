// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAgentStore, isPendingChange } from './store';
import { createScriptedAgent } from './script';
import type { AgentActions, AgentChange, AgentOptions, AgentProposal, AgentValue, RiskClass } from './types';

const change: AgentChange = {
  id: 'date', target: 'orders/12/promised', action: 'move', label: 'Promised date',
  before: { value: 12 }, after: { value: 14 },
};
const second = { ...change, id: 'other', target: 'orders/13/promised' };
const proposal: AgentProposal = { id: 'move', finding: 'Two orders can leave together.', risk: 'view', changes: [change, second] };
function setup(risk: RiskClass = 'reversible', options: Partial<AgentOptions> = {}) {
  const store = createAgentStore({ purpose: 'product', actions: { move: risk }, ...options });
  const values = new Map<string, AgentValue>();
  const actions: AgentActions = {
    read: target => values.get(target) ?? change.before,
    apply: vi.fn(async c => { values.set(c.target, c.after); }),
    undo: vi.fn(async c => { values.set(c.target, c.before); }),
    check: () => undefined,
  };
  store.scopes.set('orders', actions);
  const record = () => store.getSnapshot().changes.get(change.id)!;
  return { store, actions, values, record };
}
afterEach(() => { document.body.replaceChildren(); vi.useRealTimers(); });

describe('application-owned writes', () => {
  it('proposes, accepts, applies, reviews and undoes', async () => {
    const { store, record, values } = setup();
    const history = new Set<string>();
    store.subscribe(() => history.add(record().status));
    await store.act(change);
    expect(record().direct).toBe(false);
    expect(await store.accept(change.id)).toBe(true);
    expect(values.get(change.target)).toEqual(change.after);
    store.review(change.id);
    expect(store.target(change.target)).toBeUndefined();
    expect(await store.undo(change.id)).toBe(true);
    expect([...history]).toEqual(['suggested', 'accepted', 'applying', 'applied', 'undone']);
    expect(values.get(change.target)).toEqual(change.before);
  });
  it('records the final edited value and tells the adapter', async () => {
    const onDecision = vi.fn();
    const { store, record } = setup('draft', { adapter: { ...createScriptedAgent([]), onDecision } });
    const release = store.claim(change.target);
    await store.act(change);
    expect(record().status).toBe('suggested');
    await store.accept(change.id, { edited: { value: 15 } });
    release();
    expect(onDecision).toHaveBeenCalledWith(expect.objectContaining({ edited: true }));
    expect(record().change.after.value).toBe(15);
  });
  it('rejects once and removes the mark', async () => {
    const { store, record } = setup();
    await store.act(change);
    store.reject(change.id);
    expect(await store.accept(change.id)).toBe(false);
    expect(record().status).toBe('rejected');
    expect(store.target(change.target)).toBeUndefined();
  });
  it('checks again on use suggestion, even after a first conflict', async () => {
    const { store, record, values, actions } = setup();
    await store.act(change);
    values.set(change.target, { value: 16 });
    expect(await store.accept(change.id)).toBe(false);
    expect(record().status).toBe('conflict');
    values.set(change.target, { value: 17 });
    expect(await store.accept(change.id, { useSuggestion: true })).toBe(false);
    expect(actions.apply).not.toHaveBeenCalled();
    expect(await store.accept(change.id, { useSuggestion: true })).toBe(true);
    expect(record().change.before.value).toBe(17);
  });
  it.each([12, 18])('withdraws Undo after a later edit to %i', async value => {
    const { store, record, values, actions } = setup('draft');
    await store.act(change);
    values.set(change.target, { value });
    expect(await store.undo(change.id)).toBe(false);
    expect(actions.undo).not.toHaveBeenCalled();
    expect(record().undoUnavailable).toBeTruthy();
    expect(record().status).toBe(value === 12 ? 'rejected' : 'applied');
    expect(store.target(change.target)).toBeUndefined();
  });
  it('allows retry after a failed write', async () => {
    const { store, record, actions } = setup('draft');
    vi.mocked(actions.apply).mockRejectedValueOnce(new Error('Order locked'));
    await store.act(change);
    expect(record()).toMatchObject({ status: 'failed', error: 'Order locked' });
    expect(await store.accept(change.id)).toBe(true);
    expect(record().error).toBeUndefined();
  });
  it('never falls back to a series of individual writes', async () => {
    const { store, actions, record } = setup();
    await store.propose(proposal);
    expect(await store.accept(['date', 'other'])).toBe(false);
    expect(actions.apply).not.toHaveBeenCalled();
    expect(record().status).toBe('failed');
  });
  it('Stop leaves an in-flight batch to finish as one transaction', async () => {
    const adapter = createScriptedAgent([{ type: 'propose', proposal }, { wait: 50 }, { type: 'text', delta: 'Next' }]);
    const { store, actions } = setup('draft', { adapter });
    let commit!: () => void;
    actions.applyBatch = vi.fn(() => new Promise<void>(resolve => { commit = resolve; }));
    const run = store.send('Move both orders');
    await vi.waitFor(() => expect(store.getSnapshot().proposals).toHaveLength(1));
    const applying = store.accept(['date', 'other']);
    store.stop();
    await run;
    expect(store.getSnapshot().run.status).toBe('stopped');
    commit();
    expect(await applying).toBe(true);
    expect(actions.applyBatch).toHaveBeenCalledOnce();
    expect([...store.getSnapshot().changes.values()].map(r => r.status)).toEqual(['applied', 'applied']);
  });
});

describe('eligibility and confirmation', () => {
  it('requires fresh confirmation to undo a consequential action', async () => {
    const { store, actions, record } = setup('draft', { actions: {
      move: { risk: 'consequential', consequence: c => 'Email the customer about ' + c.label },
    } });
    await store.act(change);
    expect(store.consequence('date')).toBe('Email the customer about Promised date');
    expect(store.requiresConfirmation('date')).toBe(true);
    expect(store.canAccept('date')).toBe(true);
    expect(store.canUndo('date')).toBe(store.strings.unavailable);
    expect(await store.accept('date')).toBe(false);
    expect(await store.accept('date', { confirmed: true })).toBe(true);
    expect(store.canUndo('date')).toBe(true);
    expect(await store.undo('date')).toBe(false);
    expect(await store.undo('date', { confirmed: false })).toBe(false);
    expect(actions.undo).not.toHaveBeenCalled();
    expect(await store.undo('date', { confirmed: true })).toBe(true);
    expect(record().status).toBe('undone');
    expect(actions.undo).toHaveBeenCalledOnce();
    expect(store.canUndo('date')).toBe(store.strings.unavailable);
  });
  it('keeps a mixed batch consequential on undo, including a subset', async () => {
    const { store, actions, values } = setup('draft', { actions: {
      move: 'draft', send: { risk: 'consequential', consequence: 'Notifies the carrier' },
    } });
    actions.applyBatch = vi.fn(async (changes, direction) => {
      for (const c of changes) values.set(c.target, direction === 'apply' ? c.after : c.before);
    });
    await store.propose({ ...proposal, changes: [change, { ...second, action: 'send' }] });
    expect(store.consequence('other')).toBe('Notifies the carrier');
    expect(store.requiresConfirmation('date')).toBe(true);
    expect(await store.accept(['date', 'other'], { confirmed: true })).toBe(true);
    expect(await store.undo('date')).toBe(false);
    expect(await store.undo(['date', 'other'])).toBe(false);
    expect(await store.undo(['date', 'other'], { confirmed: true })).toBe(true);
    expect(actions.applyBatch).toHaveBeenCalledTimes(2);
  });
  it('does not mutate the snapshot when checking availability or cache an earlier grant', async () => {
    const { store, actions, values } = setup();
    await store.act(change);
    const snapshot = store.getSnapshot();
    const release = store.claim(change.target);
    expect(store.canAccept('date')).toBe(store.strings.editing);
    release();
    values.set(change.target, { value: 16 });
    expect(store.canAccept('date')).toBe(store.strings.changed);
    expect(store.getSnapshot()).toBe(snapshot);
    store.refresh();
    expect(store.canAccept('date')).toBe(store.strings.changed);
    expect(store.canAccept('date', { useSuggestion: true })).toBe(true);
    expect(await store.accept('date', { useSuggestion: true })).toBe(true);
    expect(store.canUndo('date')).toBe(true);
    store.setOffline(true);
    expect(store.canUndo('date')).toBe(store.strings.offline);
    store.setOffline(false);
    store.options.policy = { restrict: () => ({ reason: 'Read-only access' }) };
    expect(store.canUndo('date')).toBe('Read-only access');
    expect(await store.undo('date', { confirmed: true })).toBe(false);
    expect(actions.undo).not.toHaveBeenCalled();
  });
  it('records a restriction introduced during the write and never offers a forbidden undo', async () => {
    const { store, actions, record } = setup('draft');
    actions.apply = vi.fn(async () => { store.options.policy = { restrict: () => ({ reason: 'Order closed' }) }; });
    await store.act(change);
    expect(record().undoUnavailable).toBe('Order closed');
    expect(store.canUndo('date')).toBe('Order closed');
    expect(await store.undo('date')).toBe(false);
    expect(actions.undo).not.toHaveBeenCalled();
  });
  it('honours current risk, absent undo handlers and operator-only actions', async () => {
    const { store, actions } = setup();
    await store.act(change);
    store.options.actions = { move: 'consequential' };
    expect(store.requiresConfirmation('date')).toBe(true);
    expect(await store.accept('date')).toBe(false);
    delete actions.undo;
    expect(await store.accept('date', { confirmed: true })).toBe(true);
    expect(store.canUndo('date')).toBe(store.strings.unavailable);
    const machine = setup('physical', { purpose: 'machine' }).store;
    await machine.act(change);
    expect(store.canAccept('unknown')).toBe(store.strings.unavailable);
    expect(machine.canAccept('date')).toBe(machine.strings.refused);
    expect(await machine.confirmOnScreen('date')).toBe(true);
    expect(machine.canUndo('date')).toBe(machine.strings.refused);
    expect(await machine.undo('date', { confirmed: true })).toBe(false);
  });
});

describe('batch eligibility', () => {
  it('checks the entire transaction without failing individual records', async () => {
    const { store, actions } = setup();
    await store.propose(proposal);
    const ids = [change.id, second.id] as const;
    const snapshot = store.getSnapshot();
    expect(ids.map(id => store.canAccept(id))).toEqual([true, true]);
    expect(store.canAccept(ids)).toBe(store.strings.atomic);
    expect(store.getSnapshot()).toBe(snapshot);
    expect(store.canAccept([])).toBe(store.strings.refused);
    expect(store.canAccept(['date', 'date'])).toBe(store.strings.refused);
    expect(store.canAccept(['date', 'missing'])).toBe(store.strings.unavailable);
    expect(await store.accept('date')).toBe(true);
    expect(await store.accept('other')).toBe(true);
    expect(ids.map(id => store.canUndo(id))).toEqual([true, true]);
    expect(store.canUndo(ids)).toBe(store.strings.atomic);
    expect(actions.undo).not.toHaveBeenCalled();
  });
  it('refuses cross-scope writes even when both scopes support transactions', async () => {
    const { store, actions } = setup();
    actions.applyBatch = vi.fn(async () => {});
    store.scopes.set('dispatch', { ...actions });
    await store.propose({ ...proposal, changes: [change, { ...second, target: 'dispatch/13' }] });
    expect(store.canAccept(['date', 'other'])).toBe(store.strings.atomic);
    await store.accept('date');
    await store.accept('other');
    expect(store.canUndo(['date', 'other'])).toBe(store.strings.atomic);
    expect(actions.applyBatch).not.toHaveBeenCalled();
  });
  it('matches the result of the confirmed decision or undo in 768 configurations', async () => {
    const risks = ['view', 'draft', 'reversible', 'consequential', 'irreversible', 'physical'] as const;
    const conditions = ['normal', 'offline', 'blocked', 'restricted', 'check', 'editing', 'changed', 'missing'];
    const flags = [false, true];
    let comparisons = 0;
    for (const risk of risks) for (const undo of flags) for (const cross of flags)
    for (const batch of flags) for (const reversible of flags) for (const condition of conditions) {
      const { store, actions, values } = setup(risk, { purpose: risk === 'physical' ? 'machine' : 'product' });
      if (!reversible) delete actions.undo;
      if (batch) actions.applyBatch = async (changes, direction) => {
        for (const c of changes) values.set(c.target, direction === 'apply' ? c.after : c.before);
      };
      if (cross) store.scopes.set('dispatch', actions);
      const other = cross ? { ...second, target: 'dispatch/13' } : second;
      // Seed individually so even a machine or a scope lacking applyBatch has two real records.
      for (const c of [change, other]) {
        await store.propose({ ...proposal, id: c.id, changes: [c] });
        if (undo) {
          if (risk === 'physical') await store.confirmOnScreen(c.id);
          else await store.accept(c.id, { confirmed: true });
        }
      }
      if (condition === 'offline') store.setOffline(true);
      if (condition === 'blocked') store.options.policy = { blocked: 'Changes paused' };
      if (condition === 'restricted') store.options.policy = { restrict: c => c.id === other.id ? { reason: 'Read only' } : undefined };
      if (condition === 'check') actions.check = c => c.id === other.id ? 'Closed' : undefined;
      if (condition === 'editing') store.claim(other.target);
      if (condition === 'changed') values.set(other.target, { value: 17 });
      if (condition === 'missing') store.scopes.delete('orders');
      const ids = [change.id, other.id] as const;
      const initial = store.getSnapshot();
      const answer = undo ? store.canUndo(ids) : store.canAccept(ids);
      expect(store.getSnapshot()).toBe(initial);
      const committed = undo ? await store.undo(ids, { confirmed: true }) :
        await store.decide({ date: 'accept', other: 'accept' }, true);
      expect(answer === true, JSON.stringify({ risk, undo, cross, batch, reversible, condition, answer })).toBe(committed);
      comparisons++;
    }
    expect(comparisons).toBe(768);
  });
});

describe('superseded suggestions', () => {
  it('retires only the overlapping suggestion, never revives it and settles the run', async () => {
    const replacement = { ...change, id: 'later', after: { value: 18 } };
    const adapter = createScriptedAgent([{ type: 'propose', proposal }, { type: 'act', change: replacement }]);
    const { store, record, actions } = setup('reversible', { adapter });
    const liveCounts: number[] = [];
    store.subscribe(() => liveCounts.push([...store.getSnapshot().changes.values()]
      .filter(r => r.change.target === change.target && isPendingChange(r)).length));
    await store.send('Review dates');
    expect(Math.max(...liveCounts)).toBe(1);
    expect(record()).toMatchObject({ status: 'stale', reviewed: true, supersededBy: 'later', error: store.strings.superseded });
    expect(store.target(change.target)?.change.id).toBe('later');
    expect(store.canAccept('date')).toBe(store.strings.superseded);
    expect(await store.accept('date', { useSuggestion: true, confirmed: true })).toBe(false);
    expect(actions.apply).not.toHaveBeenCalled();
    store.reject('later');
    store.refresh();
    expect(store.target(change.target)).toBeUndefined();
    expect(store.getSnapshot().run.status).toBe('waiting');
    expect(store.canAccept('other')).toBe(true);
    store.reject('other');
    expect(store.getSnapshot().run.status).toBe('done');
  });
  it('leaves the original actionable when a replacement is refused or duplicated', async () => {
    const { store, record } = setup();
    await store.act(change);
    const first = record();
    await store.act({ ...change, id: 'other', action: 'unknown' });
    await store.act({ ...change, after: { value: 18 } });
    expect(record()).toBe(first);
    expect(store.canAccept('date')).toBe(true);
  });
  it('cannot resolve or reject a retired irreversible action', async () => {
    const { store, record } = setup('irreversible');
    await store.act(change);
    await store.act({ ...change, id: 'new' });
    expect(store.resolve('date', 'done-by-person')).toBe(false);
    store.reject('date');
    expect(record().status).toBe('stale');
    expect(store.resolve('new', 'done-by-person')).toBe(true);
    expect(store.target(change.target)).toBeUndefined();
  });
});

describe('trust ladder', () => {
  it('records the person’s final step once, without applying or undoing it', async () => {
    const onDecision = vi.fn();
    const adapter = { ...createScriptedAgent([{ type: 'act', change }]), onDecision };
    const { store, actions, record } = setup('irreversible', { adapter, now: () => 42 });
    await store.send('Prepare the order');
    expect(store.getSnapshot().run.status).toBe('waiting');
    expect(await store.accept('date', { confirmed: true })).toBe(false);
    expect(store.resolve('date', 'done-by-person')).toBe(true);
    expect(store.resolve('date', 'done-by-person')).toBe(false);
    store.refresh();
    expect(store.target(change.target)).toBeUndefined();
    expect(record()).toMatchObject({ status: 'applied', reviewed: true, appliedAt: 42,
      resolution: 'done-by-person', direct: false });
    expect(store.getSnapshot().run.status).toBe('done');
    expect(onDecision).toHaveBeenCalledOnce();
    expect(onDecision).toHaveBeenCalledWith(record());
    expect(await store.undo('date')).toBe(false);
    expect(actions.apply).not.toHaveBeenCalled();
    expect(actions.undo).not.toHaveBeenCalled();
  });
  it('only resolves pending irreversible records', async () => {
    const { store } = setup('irreversible');
    expect(store.resolve('date', 'done-by-person')).toBe(false);
    await store.act(change);
    await expect(store.decide({ date: 'reject' })).resolves.toBe(true);
    expect(store.resolve('date', 'done-by-person')).toBe(false);
    const other = setup('reversible').store;
    await other.act(change);
    expect(other.resolve('date', 'done-by-person')).toBe(false);
    await expect(other.decide({ date: 'accept' })).resolves.toBe(true);
  });
  it.each(['view', 'draft', 'reversible', 'consequential', 'irreversible', 'physical'] as const)('checks direct %s against every purpose', async risk => {
    for (const purpose of ['marketing', 'product', 'machine'] as const) {
      const { store, record, actions } = setup(risk, { purpose });
      const forbidden = (purpose === 'marketing' && ['consequential', 'irreversible', 'physical'].includes(risk)) ||
        (purpose === 'product' && risk === 'physical') || (purpose === 'machine' && risk === 'irreversible');
      await store.act(change);
      if (forbidden) {
        expect(store.getSnapshot().messages).toMatchObject([{ role: 'notice' }]);
        expect(store.getSnapshot().changes.size).toBe(0);
        expect(actions.apply).not.toHaveBeenCalled();
      } else {
        const direct = purpose !== 'machine' && (risk === 'view' || risk === 'draft' || (purpose === 'marketing' && risk === 'reversible'));
        expect(record().status).toBe(direct ? 'applied' : 'suggested');
        expect(actions.apply).toHaveBeenCalledTimes(Number(direct));
        if (risk === 'irreversible' || risk === 'physical') expect(await store.accept('date', { confirmed: true })).toBe(false);
      }
    }
  });
  it('recomputes the batch risk, including decisions on just one record', async () => {
    const { store, record } = setup('draft', { actions: { move: 'draft', send: 'consequential' } });
    await store.propose({ ...proposal, changes: [change, { ...second, action: 'send' }] }, true);
    expect(record().risk).toBe('consequential');
    expect(await store.accept('date')).toBe(false);
    expect(await store.accept('date', { confirmed: true })).toBe(true);
  });
  it('requires opt-in for a direct reversible product change', async () => {
    const { store, record } = setup('reversible', { policy: { reversible: 'direct' } });
    await store.act(change);
    expect(record().direct).toBe(true);
  });
  it('refuses unknown and blocked actions', async () => {
    const { store } = setup();
    await store.act({ ...change, action: 'constructor' });
    store.options.policy = { blocked: 'High priority alarm' };
    await store.act(change);
    expect(store.getSnapshot().changes.size).toBe(0);
    expect(store.getSnapshot().messages).toMatchObject([
      { role: 'notice', text: store.strings.refused }, { role: 'notice', text: 'High priority alarm' },
    ]);
  });
  it('checks machine quality again at confirmation and requires a new proposal after a stale reading', async () => {
    const { store, record, actions } = setup('physical', { purpose: 'machine' });
    await store.act(change);
    actions.check = () => 'Interlock open';
    expect(await store.confirmOnScreen('date')).toBe(false);
    expect(record()).toMatchObject({ status: 'stale', error: 'Interlock open' });
    actions.check = () => undefined;
    expect(await store.confirmOnScreen('date')).toBe(false);
    expect(actions.apply).not.toHaveBeenCalled();
  });
  it('never silently reverts a machine change', async () => {
    const { store } = setup('physical', { purpose: 'machine' });
    await store.act(change);
    expect(await store.confirmOnScreen('date')).toBe(true);
    expect(await store.undo('date')).toBe(false);
  });
});

describe('conversation and registry', () => {
  it('continues after refusals and duplicates without linking a proposal twice or losing queued turns', async () => {
    const valid = { ...proposal, changes: [second] };
    const adapter = createScriptedAgent(input => input.text === 'Next' ? [{ type: 'text', delta: 'Ready' }] : [
      { type: 'text', delta: 'Checking' },
      { type: 'act', change: { ...change, action: 'unknown' } },
      { type: 'act', change }, { type: 'act', change },
      { type: 'propose', proposal: valid }, { type: 'propose', proposal: valid },
      { type: 'propose', proposal: { ...proposal, id: 'again' } },
      { type: 'text', delta: ' complete' },
    ]);
    const { store, actions } = setup('draft', { adapter });
    const first = store.send('Move');
    await store.send('Next');
    await first;
    await vi.waitFor(() => expect(store.getSnapshot().messages.at(-1)?.text).toBe('Ready'));
    const { runs, messages, proposals } = store.getSnapshot();
    expect(runs.map(r => r.status)).toEqual(['waiting', 'waiting']);
    expect(messages[1]).toMatchObject({ text: 'Checking complete', status: 'complete', proposalIds: ['date', 'move'] });
    expect(messages.slice(2, 6)).toEqual(Array(4).fill(expect.objectContaining({
      role: 'notice', status: 'complete', runId: runs[0]!.id,
    })));
    expect(new Set(messages.map(m => m.id)).size).toBe(messages.length);
    expect(messages[6]).toMatchObject({ role: 'user', text: 'Next' });
    expect(proposals.map(p => p.id)).toEqual(['date', 'move']);
    expect(actions.apply).toHaveBeenCalledOnce();
  });
  it('registers a mounted row and restores its mark on remount', async () => {
    const { store } = setup();
    const id = change.target;
    const row = document.createElement('div');
    row.tabIndex = -1;
    document.body.append(row);
    const attrs = store.targetAttributes(id);
    expect(attrs['data-agent-state']).toBe('idle');
    const detach = attrs.ref(row);
    await store.act(change);
    expect(store.targetAttributes(id)).toMatchObject({
      ref: attrs.ref, 'data-agent-target': id, 'data-agent-state': 'suggested',
    });
    detach?.();
    expect(store.registry.nodes.has(id)).toBe(false);
    const remount = store.targetAttributes(id).ref(row);
    expect(await store.show(id)).toMatchObject({ status: 'shown', node: row });
    expect(store.targetAttributes(id)['data-agent-located']).toBe(true);
    row.blur();
    expect(await store.accept(change.id)).toBe(true);
    row.focus();
    row.blur();
    expect(store.targetAttributes(id)['data-agent-state']).toBe('idle');
    remount?.();
    expect(store.registry.nodes.has(id)).toBe(false);
  });
  it('queues offline, streams deterministically, stops and drains', async () => {
    const adapter = createScriptedAgent(input => [
      { type: 'step', id: 's', label: 'Reading orders', status: 'running' },
      { type: 'text', delta: input.text }, { wait: 50 }, { type: 'text', delta: ' done' },
    ]);
    const { store } = setup('draft', { adapter, offline: true });
    await store.send('First');
    await store.send('Second');
    await store.send('Third');
    store.cancel('user-3');
    expect(store.getSnapshot().runs).toHaveLength(0);
    store.setOffline(false);
    await vi.waitFor(() => expect(store.getSnapshot().messages[1]?.text).toBe('First'));
    store.stop();
    await vi.waitFor(() => expect(store.getSnapshot().messages.at(-1)).toMatchObject({ text: 'Second', status: 'streaming' }));
    adapter.advance(50);
    await vi.waitFor(() => expect(store.getSnapshot().run.status).toBe('done'));
    expect(store.getSnapshot().messages.map(m => m.text)).toEqual(['First', 'First', 'Second', 'Second done']);
    expect(store.getSnapshot().runs.map(r => r.status)).toEqual(['stopped', 'done']);
  });
  it('preserves streamed text after a failure', async () => {
    const { store } = setup('draft', { adapter: createScriptedAgent([{ type: 'text', delta: 'Partial' }, { type: 'error', message: 'Offline' }]) });
    await store.send('Read');
    expect(store.getSnapshot().run).toMatchObject({ status: 'failed', error: 'Offline' });
    expect(store.getSnapshot().messages.at(-1)).toMatchObject({ text: 'Partial', status: 'failed' });
  });
  it('protects focus, retains marks across unmount and waits for reveal', async () => {
    const { store } = setup('draft');
    const input = document.createElement('input');
    document.body.append(input);
    const detach = store.registerAgentTarget(change.target, input);
    input.focus();
    await store.act(change);
    detach();
    input.remove();
    expect(store.target(change.target)?.status).toBe('suggested');
    const show = store.show(change.target);
    const next = document.createElement('input');
    document.body.append(next);
    store.registerAgentTarget(change.target, next);
    expect(await show).toMatchObject({ status: 'shown', node: next });
    expect(document.activeElement).toBe(next);
    expect(store.getSnapshot().located).toBe(change.target);
    next.blur();
    expect(store.getSnapshot().located).toBeUndefined();
  });
  it('reports a filter and a registration timeout without stealing focus', async () => {
    vi.useFakeTimers();
    const { store } = setup();
    store.registry.scopes.set('orders', { reveal: () => ({ status: 'hidden', reason: 'Status', unhide() {} }) });
    expect(await store.show(change.target)).toMatchObject({ status: 'hidden' });
    store.registry.scopes.clear();
    const waiting = store.show(change.target);
    await vi.advanceTimersByTimeAsync(1000);
    expect(await waiting).toMatchObject({ status: 'gone' });
  });
});

describe('changing conditions', () => {
  it('never turns an ordinary acceptance into a guarded physical gesture', async () => {
    const { store, actions } = setup('physical', { purpose: 'machine' });
    await store.act(change);
    const extra = { confirmed: true, operator: true };
    expect(await store.accept('date', extra)).toBe(false);
    expect(actions.apply).not.toHaveBeenCalled();
  });

  it('keeps a proposal stale after a machine reconnects', async () => {
    const { store, record } = setup('physical', { purpose: 'machine', offline: true });
    await store.act(change);
    store.setOffline(false);
    expect(record().status).toBe('stale');
    expect(await store.confirmOnScreen('date')).toBe(false);
  });

  it('does not dispatch a second write while a target is in flight', async () => {
    const { store, actions } = setup();
    await store.propose({ ...proposal, changes: [change] });
    let complete!: () => void;
    actions.apply = vi.fn(() => new Promise<void>(resolve => { complete = resolve; }));
    const writing = store.accept(change.id);
    await store.propose({ ...proposal, id: 'another', changes: [{ ...change, id: 'duplicate' }] });
    expect(await store.accept('duplicate')).toBe(false);
    complete();
    expect(await writing).toBe(true);
    expect(actions.apply).toHaveBeenCalledOnce();
  });

  it('applies stricter per-user restrictions at confirm time', async () => {
    const { store, actions } = setup();
    await store.act(change);
    store.options.policy = { restrict: () => ({ reason: 'Read-only access' }) };
    expect(await store.accept(change.id)).toBe(false);
    expect(actions.apply).not.toHaveBeenCalled();
  });

  it('returns a conflict to a suggestion when the value comes back', async () => {
    const { store, values, record } = setup();
    await store.propose({ ...proposal, changes: [change] });
    values.set(change.target, { value: 13 });
    store.refresh();
    expect(record().status).toBe('conflict');
    values.set(change.target, change.before);
    store.refresh();
    expect(record()).toMatchObject({ status: 'suggested', current: undefined });
    expect(await store.accept(change.id)).toBe(true);
  });

  it('stops even when the adapter ignores its signal', async () => {
    const { store } = setup();
    store.options.adapter = { async *send() { yield { type: 'text', delta: 'a' } as const; await new Promise(() => {}); } };
    const run = store.send('Go');
    await new Promise(resolve => setTimeout(resolve, 0));
    store.stop();
    await run;
    expect(store.getSnapshot().run.status).toBe('stopped');
    expect(store.getSnapshot().messages.at(-1)).toMatchObject({ text: 'a', status: 'stopped' });
  });
});
