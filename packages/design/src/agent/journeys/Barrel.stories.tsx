'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { I18nProvider } from 'react-aria-components';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button, MessagesProvider, Stack, Surface, Text, type Messages } from '../../react';
import { HoldToConfirm, Readout, SetpointEditor } from '../../machine';
import { AgentProvider, AgentSources, AgentTarget, MachineProposal, createAgentStore, createScriptedAgent, useAgent } from '../index';

export default { title: 'Agent/Journeys/Barrel' };

const german: Messages = {
  machineValue: {
    set: (v, unit) => 'Soll ' + v + ' ' + unit,
    limits: (low, high) => 'Grenzen ' + low + ' – ' + high,
  },
  machineInput: {
    increase: 'Erhöhen', decrease: 'Senken', confirm: 'Bestätigen', cancel: 'Abbrechen',
    range: (low, high, unit) => 'Bereich ' + low + ' bis ' + high + ' ' + unit,
    invalid: (low, high, unit) => 'Wert zwischen ' + low + ' und ' + high + ' ' + unit + ' eingeben.',
    current: (v, unit) => 'Aktuell ' + v + ' ' + unit, draft: (v, unit) => 'Entwurf ' + v + ' ' + unit,
    lower: (v, unit) => 'Untergrenze ' + v + ' ' + unit, upper: (v, unit) => 'Obergrenze ' + v + ' ' + unit,
  },
  holdToConfirm: {
    hold: label => 'Halten und ' + label, release: 'Zum Bestätigen loslassen', cancel: 'Abbrechen',
    confirm: label => label + ' bestätigen', keyboard: 'Eingabetaste, dann Tab zum Bestätigen',
    duration: (seconds, locale) => seconds.toLocaleString(locale) + ' s halten',
    armed: seconds => 'Innerhalb von ' + seconds + ' s mit Tab bestätigen oder mit Escape abbrechen',
  },
  agentTarget: { proposed: 'Vorgeschlagen', applying: 'Wird übernommen', was: 'Vorher', now: 'Jetzt',
    describe: (state, label, before, after) => state + '. ' + label + '. Aktuell ' + before + ', vorgeschlagen ' + after + '.',
    changed: (before, after) => 'Von ' + before + ' auf ' + after + ' geändert.', hint: 'Details am Gerät prüfen.',
    current: 'Aktuell', suggestedValue: 'Vorgeschlagen', lower: v => v + ' niedriger', limits: v => 'Betriebsbereich ' + v },
  agentMachine: { proposed: 'Vorgeschlagen', high: 'Oberer Alarm', process: 'Istwert', interlocks: 'Freigaben',
    review: 'Am Gerät prüfen', dismiss: 'Verwerfen', applied: 'Bestätigt' },
  interlockList: { met: 'Erfüllt', summary: (n, total) => n + ' von ' + total + ' erfüllt' },
  agentSources: { label: 'Quellen' },
};

function setup(de: boolean) {
  let current = { value: 215, unit: '°C' };
  let manual = false;
  const adapter = createScriptedAgent([
    { type: 'source', source: { id: 'trend', kind: 'chart', title: de ? 'Temperaturverlauf · 08:17' : 'Melt trend · 08:17' } },
    { type: 'source', source: { id: 'event', kind: 'record', title: de ? 'Ereignisprotokoll · Heizung ein' : 'Event log · Heater enabled' } },
    { type: 'propose', proposal: {
      id: 'heat', risk: 'physical', finding: de ? 'Seit 08:17 steigt die Schmelzetemperatur.' : 'Melt temperature has risen since 08:17.',
      reason: de ? 'Die Heizung schaltete sich kurz vor dem Anstieg ein.' : 'The heater came on just before the rise. Lower demand to leave more margin below the alarm.',
      changes: [{ id: 'lower', target: 'line/zone3', label: de ? 'Zone 3' : 'Barrel zone 3', action: 'setpoint',
        before: current, after: { value: 205, unit: '°C' }, limits: { low: 190, high: 230, unit: '°C' } }],
    } },
  ]);
  const store = createAgentStore({ purpose: 'machine', actions: { setpoint: 'physical' }, now: adapter.now, adapter });
  store.scopes.set('line', {
    read: () => current,
    check: () => manual ? 'Out of date: zone 3 is in manual.' : undefined,
    apply: async c => {
      if (manual || current.value !== c.before.value || c.after.value !== 205) throw Error('Check the controller.');
      current = { value: 205, unit: '°C' };
    },
  });
  return { store, ready: store.send(de ? 'Warum ist Zone 3 zu heiß?' : 'Why is zone 3 running hot?'),
    changeMode: () => { manual = true; store.refresh(); } };
}

function Device({ de, simulate }: { de: boolean; simulate?: () => void }) {
  const { store, messages, proposals, changes, confirmOnScreen } = useAgent();
  const [review, setReview] = useState(false);
  const [checked, setChecked] = useState<boolean>();
  const heading = useRef<HTMLHeadingElement>(null);
  const status = changes.get('lower')!.status;
  const disabled = status !== 'suggested';
  const value = Number(store.scopes.get('line')!.read('line/zone3').value);
  const label = de ? 'Zone 3' : 'Barrel zone 3';
  return <div lang={de ? 'de' : 'en'} style={{ display: 'grid', gap: 'var(--able-space-xl)', inlineSize: '62rem',
    maxInlineSize: '100%', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,24rem),1fr))' }}>
    <Stack gap="lg">
      <Text as="h1" role="title1">{label}</Text>
      <Surface><Readout label={de ? 'Schmelze' : 'Melt temperature'} value={219} unit="°C" limits={[190, 230]} setpoint={value} /></Surface>
      <AgentTarget id="line/zone3" label={label} marker="none">
        <Stack>
          <Text as="h2" ref={heading} role="title2">{de ? 'Sollwert prüfen' : 'Review setpoint'}</Text>
          {review && !disabled ? <>
            <SetpointEditor label={label} min={190} max={230} unit="°C" value={value} initialDraft={205}
              onCancel={() => setReview(false)} onConfirm={v => setChecked(v === 205)} onChangeCapture={() => setChecked(undefined)}
              onKeyDownCapture={e => { if (e.key !== 'Tab') setChecked(undefined); }}
              onPointerDownCapture={() => setChecked(undefined)} />
            {checked === false && <p role="status">{de ? 'Nur 205 °C sind freigegeben.' : 'Only 205 °C was proposed. Cancel to leave review.'}</p>}
            {simulate && <Button onPress={() => { heading.current?.focus(); simulate(); }}>Simulate manual mode</Button>}
            {checked && <HoldToConfirm label={de ? '205 °C übernehmen' : 'apply 205 °C'}
              onConfirm={() => { heading.current?.focus(); void confirmOnScreen('lower'); }} />}
          </> : <Text numeric>{value} °C</Text>}
        </Stack>
      </AgentTarget>
    </Stack>
    <Stack gap="lg">
      <Text as="h2" role="headline">{messages[0]!.text}</Text>
      <MachineProposal proposal={proposals[0]!} alarms={{ high: 225 }}
        process={{ value: { value: 219, unit: '°C' }, quality: de ? 'Gut' : 'Good' }}
        interlocks={[{ id: 'cooling', label: de ? 'Kühlwasserfluss' : 'Cooling water flow', state: 'met' }]}
        sources={<AgentSources sources={messages[1]!.sources!} />}
        onReview={() => { flushSync(() => setReview(true)); return heading.current; }} />
    </Stack>
  </div>;
}

function Sample({ de, manual }: { de: boolean; manual: boolean }) {
  const [sample] = useState(() => setup(de));
  const [ready, setReady] = useState(false);
  // The script yields only microtasks. Mount the review before the first paint.
  useLayoutEffect(() => { void sample.ready.then(() => flushSync(() => setReady(true))); }, [sample]);
  return ready && <I18nProvider locale={de ? 'de-DE' : 'en-GB'}><MessagesProvider messages={de ? german : undefined}>
    <AgentProvider store={sample.store}><Device de={de} simulate={manual ? sample.changeMode : undefined} /></AgentProvider>
  </MessagesProvider></I18nProvider>;
}

function story(de = false, manual = false): StoryObj {
  return {
    render: () => <Sample de={de} manual={manual} />,
    play: async ({ canvasElement, globals }) => {
      if (globals.kits === 'all') return;
      const canvas = within(canvasElement);
      const operator = globals.purpose === 'machine' && globals.language === 'technical';
      const start = await canvas.findByRole('button', { name: operator ? de ? 'Am Gerät prüfen' : 'Review on screen' : de ? 'Verwerfen' : 'Dismiss' });
      await userEvent.tab();
      await expect(start).toHaveFocus();
      if (!operator) return;
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(canvas.getByRole('heading', { name: de ? 'Sollwert prüfen' : 'Review setpoint' })).toHaveFocus());
      await userEvent.tab();
      const input = canvas.getByRole('spinbutton');
      await expect(input).toHaveFocus();
      await expect(input).toHaveValue('205');
      if (manual) {
        for (let i = 0; i < 3; i++) await userEvent.tab();
        await expect(canvas.getByRole('button', { name: 'Simulate manual mode' })).toHaveFocus();
        await userEvent.keyboard('{Enter}');
        await expect(await canvas.findByText(/Out of date: zone 3/, { selector: 'div[role=status]' })).toBeVisible();
        await expect(start).toBeDisabled();
        return;
      }
      await userEvent.tab();
      await userEvent.keyboard('{Enter}');
      const hold = await canvas.findByRole('button', { name: de ? /Halten.*205/ : /Hold.*205/ });
      for (let i = 0; i < 3; i++) await userEvent.tab();
      await expect(hold).toHaveFocus();
      const operatorKeys = userEvent.setup();
      await operatorKeys.keyboard('[Space>]');
      await waitFor(() => expect(within(hold.parentElement!).getByRole('status')).toHaveTextContent(de ? 'Zum Bestätigen loslassen' : 'Release to confirm'), { timeout: 3500 });
      await operatorKeys.keyboard('[/Space]');
      await waitFor(() => expect(canvasElement.querySelector('[data-agent-change]')).toHaveAttribute('data-state', 'applied'));
    },
  };
}

export const LowerSetpoint = story();
export const ManualMode = story(false, true);
export const German = story(true);
