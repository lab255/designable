'use client';

import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { I18nProvider } from 'react-aria-components';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { ArmedAction } from '../../machine';
import { MessagesProvider, Stack, type Messages } from '../../react';
import { AgentProvider, useAgent } from '../core/AgentProvider';
import { createScriptedAgent } from '../core/script';
import { createAgentStore } from '../core/store';
import { AgentSources } from '../sources/AgentSources';
import { MachineProposal } from './MachineProposal';

export default { title: 'Agent/MachineProposal', component: MachineProposal };
const german: Messages = {
  agentTarget: { current: 'Aktuell', suggestedValue: 'Vorgeschlagen', lower: value => value + ' niedriger',
    limits: range => 'Betriebsbereich ' + range },
  agentMachine: { proposed: 'Vorgeschlagen', high: 'Oberer Alarm', low: 'Unterer Alarm', process: 'Istwert',
    interlocks: 'Freigaben', review: 'Am Gerät prüfen', dismiss: 'Verwerfen', rejected: 'Verworfen', applied: 'Bestätigt' },
  interlockList: { met: 'Erfüllt', summary: (n, total, locale) => n.toLocaleString(locale) + ' von ' + total.toLocaleString(locale) + ' erfüllt' },
  agentSources: { label: 'Quellen' },
  armedAction: {
    arm: 'Freigeben', disarm: 'Sperren', armed: 'Freigegeben', disarmed: 'Gesperrt', expired: 'Abgelaufen · Gesperrt',
    duration: (seconds, locale) => 'für ' + seconds.toLocaleString(locale) + ' Sekunden. Mit Escape abbrechen.',
  },
};

type Mode = 'pending' | 'manual' | 'blocked' | 'german';
function Screen({ mode }: { mode: Mode }) {
  const { proposals, confirmOnScreen, changes } = useAgent();
  const [review, setReview] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const de = mode === 'german';
  const record = changes.get('heat')!;
  return <Stack gap="lg" lang={de ? 'de' : 'en'} style={{ inlineSize: '29rem', maxInlineSize: '100%' }}>
    <MachineProposal tag="TIC-204" proposal={proposals[0]!} alarms={{ high: 225, low: 195 }}
      process={{ value: { value: 219.5, unit: '°C' }, quality: de ? 'Gut' : 'Good' }}
      interlocks={[{ id: 'flow', label: de ? 'Kühlwasserfluss' : 'Cooling water flow',
        state: mode === 'blocked' ? 'blocked' : 'met' }]}
      sources={<AgentSources sources={[{ kind: 'chart', id: 'trend', title: de ? 'Temperaturverlauf · 08:17' : 'Temperature trend · 08:17' }]} />}
      onReview={() => { flushSync(() => setReview(true)); return heading.current; }} />
    {review && <div>
      <h3 ref={heading}>{de ? 'Sollwert prüfen' : 'Review setpoint'}</h3>
      <ArmedAction label={de ? '205 °C übernehmen' : 'Apply 205 °C'} isDisabled={record.status !== 'suggested'}
        onAction={() => {
          heading.current?.focus();
          void confirmOnScreen(record.change.id);
        }} />
    </div>}
  </Stack>;
}

function Sample({ mode }: { mode: Mode }) {
  const [sample] = useState(() => {
    const de = mode === 'german';
    const before = { value: 215, unit: '°C' };
    let value = before;
    const adapter = createScriptedAgent([{ type: 'propose', proposal: {
      id: 'zone', risk: 'physical', finding: de ? 'Die Schmelzetemperatur steigt seit 08:17 Uhr.' :
        'Melt temperature has risen steadily since 08:17.',
      changes: [{ id: 'heat', label: de ? 'Zone 3' : 'Barrel zone 3', action: 'setpoint', target: 'line/zone3',
        before, after: { value: 205, unit: '°C' }, limits: { low: 190, high: 230, unit: '°C' } }],
    } }]);
    const store = createAgentStore({ purpose: 'machine', actions: { setpoint: 'physical' }, adapter, now: adapter.now });
    let blocked = false;
    store.scopes.set('line', {
      read: () => value,
      check: () => mode === 'manual' ? 'Zone 3 is in manual.' : blocked ? 'Cooling water flow is blocked.' : undefined,
      apply: async c => { value = { value: Number(c.after.value), unit: '°C' }; },
    });
    return { store, ready: store.send('Why is zone 3 running hot?').then(() => { blocked = mode === 'blocked'; }) };
  });
  const [ready, setReady] = useState(false);
  useEffect(() => { void sample.ready.then(() => setReady(true)); }, [sample]);
  return ready && <I18nProvider locale={mode === 'german' ? 'de-DE' : 'en-GB'}>
    <MessagesProvider messages={mode === 'german' ? german : undefined}>
      <AgentProvider store={sample.store}><Screen mode={mode} /></AgentProvider>
    </MessagesProvider>
  </I18nProvider>;
}

function example(mode: Mode): StoryObj {
  const de = mode === 'german';
  return {
    render: () => <Sample mode={mode} />,
    play: async ({ canvasElement, globals }) => {
      if (globals.kits === 'all') return;
      const canvas = within(canvasElement);
      const dismiss = await canvas.findByRole('button', { name: de ? 'Verwerfen' : 'Dismiss' });
      const review = canvas.queryByRole('button', { name: de ? 'Am Gerät prüfen' : 'Review on screen' });
      await userEvent.tab();
      if (globals.purpose !== 'machine' || globals.language !== 'technical') {
        await expect(review).toBeNull();
        await expect(dismiss).toHaveFocus();
      } else if (mode === 'manual' || mode === 'blocked') {
        await expect(review).toBeDisabled();
        await expect(dismiss).toHaveFocus();
      } else {
        await expect(review).toHaveFocus();
        await userEvent.keyboard('{Enter}');
        const title = await canvas.findByRole('heading', { name: de ? 'Sollwert prüfen' : 'Review setpoint' });
        await waitFor(() => expect(title).toHaveFocus());
        await userEvent.tab();
        await expect(canvas.getByRole('button', { name: de ? /Freigeben/ : /Arm Apply/ })).toHaveFocus();
      }
    },
  };
}
export const Pending = example('pending');
export const OutOfDate = example('manual');
export const Blocked = example('blocked');
export const German = example('german');
