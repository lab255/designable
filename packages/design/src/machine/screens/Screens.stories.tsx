'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Grid, Inline, Stack } from '../../react/layout/Layout';
import { Heading, Text } from '../../react/text/Text';
import {
  AlarmBanner, EquipmentTile, EventLog, Gauge, HoldToConfirm, InterlockList,
  PipeLine, ProcedureSteps, Readout, SetpointEditor, SoftKeyBar, Sparkline,
  StatusBar, TankLevel, TrendChart, type Alarm, type Sample,
} from '../index';

export default {
  title: 'Machine/Screens',
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta;

const clock = (t: number) => new Date(52329000 + 1000 * t).toISOString().slice(11, 19);
function useClock() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const interval = window.setInterval(() => setTick(t => t + 1), 1000);
    return () => window.clearInterval(interval);
  }, []);
  return tick;
}

function history(t: number, base: number, variation: number, phase = 0): Sample[] {
  return Array.from({ length: 60 }, (_, i) => {
    const x = t + i - 59 + phase;
    const offset = Math.sin(x / 7) + Math.sin(x * 1.2) / 4 + Math.cos(x / 2.6) / 3;
    return [52329000 + (x - phase) * 1000, base + variation * offset];
  });
}

const alarm: Alarm = {
  id: 'A-16', source: 'LT-105', message: 'Additive hopper low', priority: 'medium', time: clock(-80),
};

/** A profile view of the material path, from the feed throat to the twin haul-off rolls. */
function ExtruderProfile() {
  return (
    <svg viewBox="0 0 1120 144" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Material flows from the feed hopper through the screw, die, cooling bath and haul-off rolls"
      className="able-MachineDiagram">
      <g fill="var(--able-color-fill-hover)">
        <path d="M64 8h144l-51 54v14h-42V62Z" />
        <path d="M20 76h60v36H20z M80 93h14 M94 76h410v36H94z M504 76l44 13v10l-44 13z" />
        <path d="M604 78v40h286V78M604 85h286" />
        <path d="M654 126v-8m188 8v-8M192 126v-14m228 14v-14" />
      </g>
      <path d="M72 17h128M110 58h52M36 85v18m8-18v18m8-18v18m8-18v18" />
      <path d="M94 94h410m44 0h554m-12-9 12 9-12 9" />
      {Array.from({ length: 15 }, (_, i) => <path key={i} d="M0 80l18 28" transform={'translate(' + (110 + i * 26) + ' 0)'} />)}
      {[212, 286, 360, 434].map(x => <path key={x} transform={'translate(' + x + ' 0)'} d="M0 76V66h58v10m-58 36v10h58v-10" />)}
      {[635, 681, 727, 773, 819].map(x => <path key={x} transform={'translate(' + x + ' 0)'} d="M0 104q10 8 20 0t20 0" />)}
      {[958, 1014].map(x => <g key={x}>
        <circle cx={x} cy="69" r="24" /><circle cx={x} cy="69" r="7" />
        <circle cx={x} cy="111" r="16" /><circle cx={x} cy="111" r="4" />
      </g>)}
      <path className="able-MachineScreen-stems" d="M136 112v32M390 122v22M740 118v26M986 94v50" />
      {[570, 752, 920].map(x => <path key={x} transform={'translate(' + x + ' 0)'} d="M0 87l9 7-9 7" />)}
    </svg>
  );
}

function Plant({ initial = 'Overview' }: { initial?: string }) {
  const t = useClock();
  const [page, setPage] = useState(initial);
  const [acknowledged, acknowledge] = useState(false);
  const [until, shelve] = useState(0);
  const mixer = page === 'Mixer';
  const [speed, setSpeed] = useState(48);
  const [stopped, stop] = useState(false);
  const [ack, setAck] = useState(false);
  const [samples, setSamples] = useState(() => history(-1, 48, 1.4));
  useEffect(() => {
    const now = 52329000 + t * 1000;
    setSamples(old => [...old.filter(([time]) => time < now).slice(-59), [now, stopped ? 0 : speed + Math.sin(t / 3)]]);
  }, [t, speed, stopped]);
  const channels = [
    { label: 'Feed rate', unit: 'kg/h', setpoint: 240, limits: [225, 255], variation: 3 },
    { label: 'Melt pressure', unit: 'bar', setpoint: 148, limits: [135, 160], variation: 1.8 },
    { label: 'Bath temperature', unit: '°C', setpoint: 24, limits: [21, 27], variation: 0.4 },
    { label: 'Line speed', unit: 'm/min', setpoint: 12, limits: [10, 14], variation: 0.1 },
  ] as const;
  return (
    <div className="able-MachineScreen">
      <StatusBar machine={mixer ? 'Mixer 02' : 'Extrusion line 04'} state={mixer && stopped ? 'stopped' : 'running'}
        mode={mixer ? 'manual' : 'auto'} user="Mei Chen" connected clock={clock(t)} />
      <main key={page} aria-label={page}>
        <Stack>
          {mixer ? <AlarmBanner alarm={{ ...alarm, id: 'A-02', source: 'TT-102', message: 'Bearing temperature high', acknowledged: ack }}
            onAcknowledge={() => setAck(true)} /> :
            <AlarmBanner alarm={{ ...alarm, acknowledged, shelvedUntil: until > t ? clock(until) : undefined }}
              onAcknowledge={() => acknowledge(true)} onShelve={(_, minutes) => shelve(t + minutes * 60)}
              onUnshelve={() => shelve(0)} />}
          {page === 'Overview' && <>
            <section className="able-MachinePanel">
              <Inline justify="between" align="baseline">
                <Heading level={1} role="title3">HDPE pipe · 32 mm</Heading>
                <Text role="footnote" mono tone="secondary">Batch 7048 / EX-04</Text>
              </Inline>
              <ExtruderProfile />
              <Grid minColumnWidth="14rem" gap="lg">
                {channels.map(({ label, unit, setpoint, limits, variation }, i) => {
                  const samples = history(t, setpoint, variation, i * 6);
                  return <Stack key={label} gap="sm" className="able-MachineScreen-reading">
                    <Readout {...{ label, unit, setpoint, limits }} value={samples.at(-1)![1]} precision={1} aria-live={i ? 'off' : 'polite'} />
                    <Sparkline {...{ label, unit, samples, limits }} precision={1} />
                  </Stack>;
                })}
              </Grid>
            </section>
            <Grid minColumnWidth="15rem">
              <EquipmentTile tag="M-101" label="Screw drive" kind="motor" mode="auto" state="running">
                <Gauge label="Load" unit="%" value={62 + Math.round(2 * Math.sin(t / 4))} min={0} max={100} normal={[35, 80]} setpoint={65} />
              </EquipmentTile>
              <EquipmentTile tag="H-204" label="Die heater" kind="heater" mode="auto" state="running">
                <Gauge label="Die temperature" unit="°C" value={191 + Math.round(Math.cos(t / 8))} min={150} max={220} normal={[180, 200]} setpoint={190} />
              </EquipmentTile>
              <EquipmentTile tag="P-301" label="Cooling loop" kind="pump" mode="auto" state="running">
                <PipeLine label="Supply" flow="forward" />
                <PipeLine label="Return" flow="reverse" />
              </EquipmentTile>
              <div className="able-MachinePanel">
                <div className="able-MachineRow">
                  <span className="able-MachineLabel">TK-302</span>
                  <span className="able-EquipmentTile-mode">Auto</span>
                </div>
                <TankLevel label="Buffer tank" capacity={500} value={365 + Math.round(4 * Math.sin(t / 8))} unit="L" limits={[80, 450]} />
              </div>
            </Grid>
          </>}
          {page === 'Trends' && <Grid minColumnWidth="28rem">
            {channels.map(({ label, unit, setpoint, limits, variation }, i) =>
              <TrendChart key={label} {...{ label, unit, limits }} precision={1} samples={history(t, setpoint, variation, i * 6)} />)}
          </Grid>}
          {page === 'Events' && <EventLog events={[
            { id: '1', time: clock(-80), source: 'LT-105', message: 'Additive hopper low' },
            { id: '2', time: clock(-240), source: 'EX-04', message: 'Batch 7048 started' },
            { id: '3', time: clock(-318), source: 'H-204', message: 'Die temperature stable' },
          ]} />}
          {mixer && <div className="able-MachineScreen-detail">
            <Stack gap="lg">
              <TrendChart samples={samples} label="Shaft speed" precision={1} unit="rpm" limits={stopped ? undefined : [speed - 3, speed + 3]} />
              <Grid minColumnWidth="14rem">
                <div className="able-MachinePanel" style={{ alignItems: 'center' }}>
                  <Gauge label="Bearing" variant="radial" priority="medium" min={0} max={110} normal={[20, 80]}
                    value={85 + Math.round(2 * Math.sin(t / 3))} unit="°C" />
                </div>
                <InterlockList items={[
                  { id: '1', label: 'Lid closed', state: 'met' },
                  { id: '2', label: 'Local control', state: 'met' },
                  { id: '3', label: 'Bearing cool', state: 'blocked' },
                ]} />
              </Grid>
            </Stack>
            <Stack gap="lg">
              <SetpointEditor label="Shaft speed" unit="rpm" min={10} max={75}
                value={speed} onConfirm={setSpeed} keypad isDisabled={stopped} />
              <HoldToConfirm label="stop mixer" isDisabled={stopped} onConfirm={() => stop(true)} />
            </Stack>
          </div>}
        </Stack>
      </main>
      <SoftKeyBar current={page} keys={['Overview', 'Trends', 'Mixer', 'Events'].map(label =>
        ({ id: label, label, onPress: () => setPage(label) }))} />
    </div>
  );
}

const instructions = [
  { id: 'place', label: 'Place bottle', instruction: 'Centre it upside down over the nozzle and close the lid.' },
  { id: 'wash', label: 'Rinse', instruction: 'Keep the lid closed until the cycle finishes.' },
  { id: 'collect', label: 'Collect bottle', instruction: 'Open the lid and take your bottle.' },
] as const;

function Kiosk() {
  const t = useClock();
  const [page, setPage] = useState('Rinse');
  const [start, setStart] = useState<number>();
  const dial = useRef<HTMLDivElement>(null);
  const elapsed = start == null ? 0 : Math.min(30, t - start);
  const running = start != null && elapsed < 30;
  const step = running ? 1 : start == null ? 0 : 2;
  const remaining = 30 - elapsed;
  return (
    <div className="able-MachineScreen">
      <StatusBar machine="Rinse station 03" state={running ? 'running' : 'ready'} connected clock={clock(t)} />
      <main key={page} aria-label={page}>
        <div className="able-MachineScreen-kiosk">
          <Stack gap="sm">
            <Heading level={1} role="display3">
              {running ? 'Rinsing your bottle' : start != null ? 'Your bottle is ready' : 'Rinse your bottle'}
            </Heading>
            {page === 'Rinse' && <Text tone="secondary">{instructions[step].instruction}</Text>}
          </Stack>
          {page === 'Rinse' ? <>
            {running && <HoldToConfirm label="cancel rinse" onConfirm={() => { setStart(undefined); dial.current?.focus(); }} />}
            <div ref={dial} tabIndex={-1} className="able-MachineScreen-dial" role="status" aria-live="polite" aria-atomic="true" aria-label="Time remaining">
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="46" />
                <circle cx="50" cy="50" r="46" pathLength="100" strokeDasharray={remaining / 30 * 100 + ' 100'} />
              </svg>
              <span><strong>{remaining}</strong> {remaining === 1 ? 'second' : 'seconds'}</span>
            </div>
            {step === 0 && <HoldToConfirm label="start rinse" variant="solid" onConfirm={() => { setStart(t); dial.current?.focus(); }} />}
            {step === 2 && <Button className="able-MachineKey" onPress={() => { setStart(undefined); dial.current?.focus(); }}>Done</Button>}
            <Text role="footnote" tone="secondary">Fresh water · {(8 - elapsed / 30).toFixed(1)} L available</Text>
          </> : <ProcedureSteps label="Rinse cycle" current={step} steps={instructions} />}
        </div>
      </main>
      <SoftKeyBar current={page} keys={['Rinse', 'Instructions'].map(label =>
        ({ id: label, label, onPress: () => setPage(label) }))} />
    </div>
  );
}

export const ExtrusionLine: StoryObj = { render: () => <Plant /> };
export const MixerDetail: StoryObj = { render: () => <Plant initial="Mixer" /> };
export const BottleRinse: StoryObj = { render: () => <Kiosk /> };

const industrial = { language: 'technical', purpose: 'machine' };
export const TechnicalLine: StoryObj = { ...ExtrusionLine, globals: industrial };
export const TechnicalMixer: StoryObj = { ...MixerDetail, globals: industrial };
export const FriendlyRinse: StoryObj = { ...BottleRinse, globals: { language: 'friendly', purpose: 'machine' } };

/** Review a line, inspect its trend history and return to the mimic without losing focus. */
export const LineInspection: StoryObj = {
  render: () => <Plant />,
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement);
    const keyboard = userEvent.setup();
    const status = panel.getByRole('group', { name: 'Machine status' });
    await expect(within(status).getByRole('status')).toHaveTextContent('Running');
    await expect(panel.getByRole('status', { name: 'Buffer tank' })).toHaveTextContent('Capacity 500 L');
    const drive = panel.getByRole('group', { name: 'M-101 Screw drive' });
    await expect(within(drive).getByRole('status', { name: 'Load' })).toHaveTextContent('Set 65');
    await expect(panel.getByRole('img', { name: 'Return, reverse' })).toBeVisible();
    await expect(panel.getByRole('img', { name: /Melt pressure, .*bar/ })).toBeVisible();

    await keyboard.tab();
    await keyboard.tab();
    await keyboard.tab();
    const overview = panel.getByRole('button', { name: 'Overview' });
    await expect(overview).toHaveFocus();
    await keyboard.keyboard('{ArrowRight}{Enter}');
    await expect(panel.getByRole('button', { name: 'Trends' })).toHaveFocus();
    await expect(panel.getByRole('group', { name: 'Melt pressure' })).toBeVisible();
    await keyboard.keyboard('{ArrowLeft}{Enter}');
    await expect(overview).toHaveFocus();
    await expect(panel.getByRole('status', { name: 'Line speed' })).toHaveTextContent('m/min');
  },
};

/** Start a cycle by keyboard, then verify that the timer and the guided sequence advance together. */
export const StartRinse: StoryObj = {
  render: () => <Kiosk />,
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement);
    const keyboard = userEvent.setup();
    await keyboard.tab();
    const start = panel.getByRole('button', { name: 'Hold to start rinse' });
    await expect(start).toHaveFocus();
    await keyboard.keyboard('[Space>]');
    await waitFor(() => expect(start).toHaveAccessibleDescription('Release to confirm'), { timeout: 3500 });
    await keyboard.keyboard('[/Space]');
    await expect(panel.getByRole('heading', { name: 'Rinsing your bottle' })).toBeVisible();
    await expect(panel.getByRole('status', { name: 'Time remaining' })).toHaveAttribute('aria-live', 'polite');
    await expect(panel.getByRole('status', { name: 'Time remaining' })).toHaveFocus();
    await keyboard.tab();
    await keyboard.keyboard('{ArrowRight}{Enter}');
    await expect(panel.getByRole('button', { name: 'Instructions' })).toHaveFocus();
    await expect(panel.getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'step');
  },
};
