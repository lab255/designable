'use client';

import { useEffect, useRef, useState } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, DataGrid, Stack, type DataColumn, type DataGridHandle } from '../../react';
import { AgentProvider, AgentScope, AgentTarget, createScriptedAgent, useAgent, type RevealResult } from '../index';

export default { title: 'Agent/VirtualGrid' };
const rows = Array.from({ length: 2000 }, (_, i) => ({ id: String(i + 1), status: i % 2 ? 'Late' : 'Ready' }));
const columns: DataColumn<(typeof rows)[number]>[] = [
  { id: 'order', label: 'Order', value: r => 'MP-' + r.id },
  { id: 'status', label: 'Status', value: r => r.status },
  { id: 'promised', label: 'Promised', value: () => '12 Nov',
    render: r => <AgentTarget as="span" label={'Promised · MP-' + r.id} id={'orders/' + r.id + '/promised'}>12 Nov</AgentTarget> },
];
const target = 'orders/1640/promised';
const adapter = createScriptedAgent([
  ...[1, 1640, 1999].map(n => ({
    type: 'act' as const, change: { id: String(n), target: 'orders/' + n + '/promised', action: 'reschedule',
      label: 'Promised · MP-' + n, before: { value: '12 Nov' }, after: { value: '14 Nov' } },
  })),
  { type: 'act', change: { id: 'priority', target: 'orders/1640', action: 'prioritise',
    label: 'Priority · MP-1640', before: { value: 'Standard' }, after: { value: 'Express' } } },
]);
function Orders({ hidden }: { hidden?: 'filter' | 'column' }) {
  const grid = useRef<DataGridHandle>(null);
  const agent = useAgent();
  const [result, setResult] = useState<RevealResult>();
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void agent.send('Review dispatch dates.');
  }, [agent.send]);
  return <Stack gap="lg" style={{ font: 'var(--able-text-body)', color: 'var(--able-color-label)', letterSpacing: 'var(--able-text-body-tracking)', inlineSize: '52rem' }}>
    <Button onPress={async () => setResult(await agent.show(target))}>Show MP-1640</Button>
    {result?.status === 'hidden' && <Button onPress={async () => {
      result.unhide();
      await new Promise(requestAnimationFrame);
      setResult(await agent.show(target));
    }}>{result.reason} · Show anyway</Button>}
    {result?.status === 'gone' && <span>{result.reason}</span>}
    <AgentScope id="orders" indexOf={id => Number(id.split('/')[1])}
      reveal={id => grid.current!.reveal(id.split('/')[1]!, id.split('/')[2])}>
      <DataGrid gridRef={grid} label="Orders" selectable={false} rows={rows} pagination pageSizeOptions={[1000]}
        rowProps={row => ({ ...agent.targetAttributes('orders/' + row.id), style: { fontVariantNumeric: 'tabular-nums' } })}
        defaultViewState={{ filters: hidden === 'filter' ? { status: 'Ready' } : {}, hiddenColumns: hidden === 'column' ? ['promised'] : [] }}
        columns={columns} />
    </AgentScope>
  </Stack>;
}
const example = (hidden?: 'filter' | 'column'): StoryObj => ({
  render: () => <AgentProvider actions={{ reschedule: 'reversible', prioritise: 'reversible' }} adapter={adapter}><Orders hidden={hidden} /></AgentProvider>,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const show = canvas.getByRole('button', { name: 'Show MP-1640' });
    show.focus();
    await userEvent.keyboard('{Enter}');
    if (hidden) {
      const unhide = await canvas.findByRole('button', { name: /Show anyway/ });
      unhide.focus();
      await userEvent.keyboard('{Enter}');
    }
    await waitFor(() => {
      const cell = canvasElement.querySelector('[data-agent-target="' + target + '"]')?.closest('[data-grid-column]');
      expect(cell).toHaveFocus();
      expect(cell).toHaveAccessibleDescription(/14 Nov/);
    }, { timeout: 2500 });
    await new Promise(requestAnimationFrame);
    await new Promise(requestAnimationFrame);
    await expect(document.activeElement).toHaveAttribute('data-grid-column', 'promised');
    const row = document.activeElement?.closest('[role=row]');
    await expect(row).toHaveAttribute('data-key', '1640');
    await expect((row as HTMLElement).style.fontVariantNumeric).toBe('tabular-nums');
    await expect(row).toHaveAttribute('data-agent-state', 'suggested');
    await expect(row).toHaveAccessibleDescription(/Priority.*Standard.*Express/);
  },
});
export const Reveal = example();
export const Filtered = example('filter');
export const HiddenColumn = example('column');
