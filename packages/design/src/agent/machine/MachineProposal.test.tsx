// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { createKit } from '../../kit';
import { DesignProvider } from '../../react/provider/DesignProvider';
import { AgentProvider } from '../core/AgentProvider';
import { createAgentStore } from '../core/store';
import { MachineProposal } from './MachineProposal';

afterEach(cleanup);

async function setup() {
  const kit = createKit({ purpose: 'machine', language: 'technical' });
  const store = createAgentStore({ purpose: 'machine', actions: { adjust: 'physical' } });
  const before = { value: 70, unit: '°C' };
  let reason: string | undefined;
  store.scopes.set('zone', { read: () => before, check: () => reason, apply: async () => {} });
  await store.propose({ id: 'outlet', risk: 'physical', finding: 'Cool the outlet', changes: [{
    id: 'c', target: 'zone/outlet', label: 'Outlet', action: 'adjust', before, after: { value: 66, unit: '°C' },
  }] });
  const onReview = vi.fn(() => null);
  // Keep the provider mounted while only the live operator data changes.
  const card = (issue?: string) => {
    reason = issue;
    return <MachineProposal proposal={store.getSnapshot().proposals[0]!} interlocks={[]}
      process={{ value: before, quality: issue ?? 'Good', isInvalid: !!issue }} onReview={onReview} />;
  };
  const ui = render(card(), { wrapper: ({ children }) =>
    <DesignProvider kit={kit}><AgentProvider store={store}>{children}</AgentProvider></DesignProvider> });
  return { store, card, ui };
}

it('allows a setpoint without interlocks and keeps a failed signal check stale after recovery', async () => {
  const { store, card, ui } = await setup();
  const review = ui.getByRole('button', { name: 'Review on screen' });
  expect(review.hasAttribute('disabled')).toBe(false);
  ui.rerender(card('Zone switched to manual.'));
  ui.rerender(card());
  expect(store.getSnapshot().changes.get('c')?.status).toBe('stale');
  expect(review.hasAttribute('disabled')).toBe(true);
  expect(ui.getByText('Zone switched to manual.')).toBeTruthy();
});

it('leaves the dismissal announcement to the store', async () => {
  const { store, ui } = await setup();
  const announce = vi.fn();
  store.announce = announce;
  fireEvent.click(ui.getByRole('button', { name: 'Dismiss' }));
  expect(announce).toHaveBeenCalledOnce();
  expect(ui.getAllByRole('status').some(node => node.textContent?.includes('Dismissed'))).toBe(false);
});

it('shows the supersession reason instead of offering review or dismissal', async () => {
  const { store, ui, card } = await setup();
  const proposal = store.getSnapshot().proposals[0]!;
  await act(async () => {
    await store.propose({ ...proposal, id: 'new', changes: [{ ...proposal.changes[0]!, id: 'replacement' }] });
  });
  ui.rerender(card('Bad signal'));
  expect(ui.getByText(store.strings.superseded)).toBeTruthy();
  expect(ui.queryByRole('button', { name: 'Review on screen' })).toBeNull();
  expect(ui.queryByRole('button', { name: 'Dismiss' })).toBeNull();
});
