'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import { expect, userEvent, waitFor } from 'storybook/test';
import { Button, MessagesProvider, Stack, Surface, Text, type Messages } from '../../react';
import { ArmedAction, Readout, TrendChart } from '../../machine';
import { machineNumbers } from '../../machine/shared';
import { AgentPane, AgentProvider, AgentTarget, createScriptedAgent, useAgent, useAgentScope, type AgentTool } from '../index';
import { call, frames, keyboard, layout, pane, Stage, turn, useFrame, type Story } from './__fixtures__/stage';

export default { title: 'Agent/Journeys/Barrel', globals: { purpose: 'machine', language: 'technical' } };
const german: Messages = {
  agentCall: { request: (_, title) => 'Vorschlag · ' + title },
  agentMachine: { review: 'Am Bildschirm prüfen', stale: 'Veraltet', dismiss: 'Verwerfen', dismissed: 'Verworfen',
    reviewing: 'Prüfung am Bildschirm', applied: 'Vom Bediener übernommen', ready: 'Bereit zur Prüfung' },
  agentTarget: { proposed: 'Vorgeschlagen', lower: v => v + ' niedriger' },
  agentPreview: { review: v => v + ' am Bildschirm prüfen', current: 'Aktuell', suggested: 'Vorschlag', dismiss: 'Verwerfen' },
  agentSources: { label: 'Quellen' }, armedAction: { arm: 'Freigeben' },
};
const samples: [number,number][] = [215,214,215,215,215,216,217,218,219].map((v,i) => [(493+i)*60000,v]);
const point = 'line/setpoint';
const temp = (value: number) => ({ value, unit: '°C' });

function setup(de: boolean, live: boolean) {
  const numbers = machineNumbers(de ? 'de' : 'en');
  const format = (v: number) => numbers.display(String(v)) + ' °C';
  const plant = { current: 215, manual: false };
  const prompt = de ? 'Warum ist Zone 3 zu heiß?' : 'Why is zone 3 running hot?';
  const stale = de ? 'Zone 3 ist im Handbetrieb.' : 'Zone 3 is in manual.';
  const read = (id: string) => temp(id === point ? plant.current : 225 - plant.current);
  const tool: AgentTool<number> = {
    name: 'set_setpoint', title: de ? 'Sollwert' : 'Setpoint', description: 'Review the draft on the operator screen.',
    input: { type: 'number', enum: [205,210] }, risk: 'physical', effect: 'write',
    describe: v => de ? 'Zone 3 auf ' + format(v) + ' einstellen' : 'Set zone 3 to ' + format(v),
    preview: v => [
      { id: point, target: point, label: de ? 'Zone 3 · Sollwert' : 'Barrel zone 3 · Setpoint', before: read(point), after: temp(v) },
      { id: 'margin', target: 'line/margin', label: de ? 'Abstand zum Alarm' : 'Margin to high alarm', before: read('line/margin'), after: temp(225-v) },
    ],
    check: () => plant.manual ? stale : undefined,
    handoff: (_, { callId }) => sample.review(callId),
  };
  const adapter = createScriptedAgent(({ text }) => text !== prompt ? [
    { type: 'text', delta: de ? 'TIC-204 ist im normalen Bereich.' : 'TIC-204 is within its operating range.' },
  ] : [
    { type: 'note', text: de ? 'Trend wird gelesen…' : 'Reading the trend…' }, { wait: 1200 },
    { type: 'text', delta: de ? 'Seit 08:17 stieg die Schmelzetemperatur um 4 °C. ' :
      'Melt temperature has risen 4 °C since 08:17 while screw speed held. ' }, { wait: 1200 },
    { type: 'text', delta: de ? 'Zone 3 heizt über Bedarf.' : 'Zone 3 is heating above demand.' },
    { type: 'source', source: { id: 'trend', kind: 'chart', title: de ? 'Temperaturverlauf' : 'Melt trend', target: 'line/trend' } },
    { type: 'source', source: { id: 'event', kind: 'record', title: de ? 'Heizanforderung · 08:16:48' : 'Heating request · 08:16:48',
      detail: de ? 'Zum Ereignisprotokoll' : 'Go to Event log', target: 'events/heat' } },
    { wait: 2000 }, ...call('options','present_options',{ title: de ? 'Zwei Sollwerte für Zone 3' : 'Two setpoints for zone 3',
      recommended: '205', options: [205,210].map(input => ({ id: String(input), label: format(input), calls: [{ tool: tool.name, input }] })) },1600), turn,
  ], { realtime: live, onRespond: ([result]) => [{ wait: 900 }, { type: 'text', delta: plant.manual ?
    de ? stale : "Zone 3 is in manual, so I've withdrawn that. Ask again when it is back in automatic." :
    result?.children?.some(c => c.status === 'done') ? de ? 'Zone 3 ist auf ' + format(plant.current) + ' eingestellt.' :
      'Zone 3 is at ' + format(plant.current) + '. Melt temperature should settle in about six minutes.' :
      de ? 'Sollwert unverändert.' : 'The setpoint is unchanged.' }] });
  const sample = { plant, read, format, tool, adapter, prompt, stale, review: (_id: string) => {} };
  return sample;
}
function Device({ sample: s, frame, de, manual }: Props & { sample: ReturnType<typeof setup> }) {
  const a = useAgent();
  const [id, setId] = useState('');
  const heading = useRef<HTMLHeadingElement>(null);
  const event = useRef<HTMLDivElement>(null);
  const [log, showLog] = useState(false);
  const [open, setOpen] = useState(true);
  s.review = setId;
  useAgentScope('line', { read: s.read });
  useAgentScope('events', { reveal: async () => {
    showLog(true);
    await new Promise(requestAnimationFrame);
    return { status: 'shown', node: event.current! };
  } });
  useLayoutEffect(() => { if (id) heading.current?.focus(); }, [id]);
  const review = a.store.call(id);
  const proposed = Number(review?.input);
  const candidate = a.marks.get(point)?.change?.after.value;
  function apply() {
    const active = a.store.call(id);
    if (!active?.inReview || active.status !== 'handoff' || active.error || s.plant.manual ||
      s.plant.current !== active.changes[0]?.before.value || active.input !== proposed) return;
    s.plant.current = proposed;
    a.completeHandoff(id, 'done');
  }
  function invalidate() { s.plant.manual = true; a.completeHandoff(id, { outOfDate: s.stale }); }
  const guard = useRef<HTMLDivElement>(null);
  const root = useFrame(frame, s.adapter.advance, n => {
    if (n === 2) { void a.send(s.prompt); s.adapter.advance(3000); }
    if (n === 3) s.adapter.advance(3500);
    if (n === 4) void a.applyOption('options','205');
    // Drive the same two operator keys when reproducing a still.
    if (n === 5) {
      if (manual) invalidate();
      else {
        const buttons = guard.current?.querySelectorAll('button');
        buttons?.[0]?.click();
        queueMicrotask(() => buttons?.[1]?.click());
      }
    }
    if (n === 6) s.adapter.advance(1000);
  });
  return <div ref={root} data-stage="" style={layout} lang={de ? 'de' : 'en'}>
    <Stack as="main" gap="lg" style={{ minBlockSize: manual ? '65rem' : '58rem', minInlineSize: 0 }}>
      <Text as="h1" role="title1">{de ? 'Zone 3' : 'Barrel zone 3'}</Text>
      <h2 className="able-visually-hidden">{de ? 'Messwerte' : 'Process values'}</h2>
      <Button onPress={() => setOpen(true)}>Assist</Button>
      <Readout label={de ? 'Schmelze' : 'Melt temperature'} value={219} unit="°C" limits={[190,225]} setpoint={s.plant.current} />
      <TrendChart label={de ? 'Temperaturverlauf' : 'Melt trend'} unit="°C" samples={samples} limits={[190,225]}
        overlay={plot => <>
          <AgentTarget id="line/trend" label={de ? 'Anstieg seit 08:17' : 'Rising since 08:17'} region={{ from: plot.x(497*60000), to: 1 }} />
          {a.marks.get(point)?.state === 'preview' && typeof candidate === 'number' && plot.line(candidate, 'Preview')}
        </>} />
      {log && <div tabIndex={-1} ref={event}>08:16:48 · Heating request · Zone 3</div>}
      {review && review.status !== 'done' && <AgentTarget id={point} label={s.tool.title} ghost="none">
        <Surface><Stack>
          <h2 tabIndex={-1} ref={heading}>{de ? 'Sollwert prüfen' : 'Review setpoint'}</h2>
          <Text role="title2">{s.format(s.plant.current)} → {s.format(proposed)}</Text>
          <Text>{de ? 'Kühlwasserfluss bestätigt' : 'Cooling water flow confirmed'} · 190–225 °C</Text>
          {manual && <span role="status" style={{ minBlockSize: '2lh' }}>{review.outOfDate}</span>}
          <ArmedAction ref={guard} label={(de ? 'Übernehmen ' : 'Apply ') + s.format(proposed)} isDisabled={review.status !== 'handoff' || !!review.error} onAction={apply} />
          {manual && <Button onPress={invalidate}>Simulate manual mode</Button>}
          <Button onPress={() => { a.completeHandoff(id,'dismissed'); setId(''); }}>{de ? 'Abbrechen' : 'Cancel'}</Button>
        </Stack></Surface>
      </AgentTarget>}
      {review?.status === 'done' && <span role="status">{de ? 'Zone 3 geändert auf ' : 'Barrel zone 3 changed to '}{s.format(s.plant.current)}</span>}

    </Stack>
    <div style={pane}><AgentPane placement="region" label="Assist" isOpen={open} onOpenChange={setOpen}
      prompts={[s.prompt, de ? 'Warum ist TIC-204 heiß?' : 'Why is TIC-204 hot?']} /></div>
  </div>;
}
type Props = { frame: number; de: boolean; manual: boolean };
function Sample({ live, ...props }: Props & { live: boolean }) {
  const [sample] = useState(() => setup(props.de,live));
  return <I18nProvider locale={props.de ? 'de' : 'en'}><MessagesProvider messages={props.de ? german : {}}>
    <AgentProvider modes={['assist']} adapter={sample.adapter} tools={[sample.tool]}><Device sample={sample} {...props} /></AgentProvider>
  </MessagesProvider></I18nProvider>;
}
function story(de = false, manual = false): Story {
  return {
    ...frames(1,2,3,4,5,6),
    render: ({ frame }) => <Stage frame={frame}>{live => <Sample {...{ live, frame, de, manual }} />}</Stage>,
    play: async ({ args, globals, canvasElement }) => {
      if (args.frame || globals.kits === 'all') return;
      const { press, body, advance } = keyboard(canvasElement);
      await press(de ? /Warum ist Zone/ : /Why is zone/);
      await advance(7);
      (await body.findByRole('radio', { name: /205/ })).focus();
      await userEvent.keyboard('{ArrowRight}{ArrowLeft}');
      await press(de ? /205.*am Bildschirm/ : /Review 205/);
      await waitFor(() => expect(body.getByRole('heading', { name: de ? 'Sollwert prüfen' : 'Review setpoint' })).toHaveFocus());
      if (manual) {
        await press('Simulate manual mode');
        await advance();
        await expect(body.getByRole('button', { name: /^Arm/ })).toBeDisabled();
      } else {
        await press(de ? /^Freigeben/ : /^Arm/);
        await press(de ? /^Übernehmen/ : /^Apply/);
        await advance();
        await body.findByText(de ? /geändert auf/ : /changed to 205/);
      }
    },
  };
}
export const LowerSetpoint = story();
export const ManualMode = story(false,true);
export const German = story(true);
