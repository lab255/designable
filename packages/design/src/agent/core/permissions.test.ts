import { describe, expect, it } from 'vitest';
import { modesFor, permission } from './permissions';
import type { AgentCallRecord, AgentGrant, AgentMode, AgentTool, RiskClass } from './types';

const risks: RiskClass[] = ['view', 'draft', 'reversible', 'consequential', 'irreversible', 'physical'];
const modes: AgentMode[] = ['ask', 'assist', 'auto'];
const call: AgentCallRecord = {
  id: '1', turnId: '1', sessionId: '1', tool: 'move', source: { kind: 'app' }, executes: 'app',
  status: 'forming', changes: [], startedAt: 0, risk: 'reversible', effect: 'write', targets: ['orders/1'],
};
const tool: AgentTool = { name: 'move', title: 'Move', description: '', input: {}, risk: 'reversible',
  effect: 'write', undo: async () => {} };
const policy = { auto: { scopes: ['orders'] } };

const matrix = {
  product: [
    'run preview preview preview refuse refuse',
    'run run ask ask handoff refuse',
    'run run run ask handoff refuse',
  ],
  marketing: [
    'run preview preview handoff refuse refuse',
    'run run ask handoff refuse refuse',
    'run run ask handoff refuse refuse',
  ],
  machine: [
    'ask preview preview preview refuse handoff',
    'ask ask ask ask refuse handoff',
    'ask ask ask ask refuse handoff',
  ],
};
for (const purpose of ['product', 'marketing', 'machine'] as const) {
  describe(purpose, () => {
    modes.forEach((mode, row) => {
      risks.forEach((risk, col) => {
        it(mode + ' / ' + risk, () => {
          const result = permission({ ...call, risk }, mode, purpose, [], policy, undefined, { ...tool, risk });
          expect(result.previewOnly ? 'preview' : result.decision).toBe(matrix[purpose][row]!.split(' ')[col]);
        });
      });
      it(mode + ' runs read and preview tools', () => {
        for (const effect of ['read', 'preview'] as const)
          expect(permission({ ...call, effect }, mode, purpose, [], {}, undefined, { ...tool, effect }).decision).toBe('run');
      });
    });
    it('offers safe modes', () => {
      expect(modesFor(purpose)).toEqual(purpose === 'product' ? modes : modes.slice(0, 2));
      expect(modesFor(purpose, modes, { blocked: 'Alarm' })).toEqual(['ask']);
    });
  });
}
it('requires an explicit Auto scope for every target and Undo', () => {
  for (const targets of [[], ['orders/1', 'billing/2']])
    expect(permission({ ...call, targets }, 'auto', 'product', [], policy, undefined, tool).decision).toBe('ask');
  expect(permission(call, 'auto', 'product', [], {}, undefined, tool).decision).toBe('ask');
  expect(permission(call, 'auto', 'product', [], policy, undefined, { ...tool, undo: undefined }).decision).toBe('ask');
});
it('matches grants by tool, caller, scope and duration', () => {
  const grant: AgentGrant = { id: 'a', tool: 'move', scope: 'orders', duration: 'conversation' };
  const check = (g: AgentGrant, c = call) => permission(c, 'assist', 'product', [g], policy, undefined, tool);
  expect(check(grant).decidedBy).toBe('grant');
  expect(check({ ...grant, duration: 'always' }).decision).toBe('run');
  for (const patch of [{ tool: 'edit' }, { scope: 'billing' }, { caller: 'Desktop' }])
    expect(check({ ...grant, ...patch }).decision).toBe('ask');
  const external = { ...call, caller: { name: 'Desktop', via: 'mcp' } as const };
  expect(check(grant, external).decision).toBe('ask');
  const bound = { ...grant, caller: 'Desktop', sessionId: external.sessionId };
  expect(check({ ...grant, caller: 'Desktop' }, external).decision).toBe('ask');
  expect(check(bound, external).decision).toBe('run');
  expect(check(bound, { ...external, sessionId: 'other' }).decision).toBe('ask');
  expect(check({ ...bound, duration: 'always' }, external).decision).toBe('ask');
  expect(permission(call, 'assist', 'product', [grant], { grantable: () => false }, undefined, tool).decision).toBe('ask');
  expect(permission(call, 'ask', 'product', [grant], {}, undefined, tool).previewOnly).toBe(true);
});

it('honours an explicit grant in Auto even outside its unattended scopes', () => {
  const grant: AgentGrant = { id: '1', tool: 'move', scope: 'orders', duration: 'conversation' };
  expect(permission(call, 'auto', 'product', [grant], { auto: { scopes: ['billing'] } }, undefined, tool))
    .toMatchObject({ decision: 'run', decidedBy: 'grant' });
});

it('only gates a held remote call, regardless of a same-named local tool', () => {
  const remote = { ...call, executes: 'remote' as const };
  expect(permission(remote, 'ask', 'product', [], { blocked: 'Offline' }, undefined, tool).decision).toBe('run');
  expect(permission({ ...remote, hold: 'done-elsewhere' }, 'assist', 'product', [], {}, { decision: 'ask' }).decision).toBe('run');
  expect(permission({ ...remote, hold: 'held' }, 'assist', 'product', []).decision).toBe('ask');
});
