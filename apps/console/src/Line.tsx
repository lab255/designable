'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Button, Icon, Inline, Stack, Surface, TextField } from '@able.online/design/react';
import {
  AlarmBanner, ArmedAction, EquipmentTile, InterlockList, PipeLine, ProcedureSteps, Readout, SetpointEditor,
  StatusBar, TankLevel, TrendChart,
} from '@able.online/design/machine';
import { go, focusTitle } from './navigation';
import { initial, record, tick, time, type Plant } from './plant';

const levels = ['/', '/unit', '/device', '/support'];
const names = ['Overview', 'Unit', 'Device', 'Support'];
const sections = ['/support', '/support/events', '/support/alarms', '/support/simulation'];
const labels = ['Changeover', 'Event log', 'Alarm history', 'Simulation'];
const steps = [
  { id: 'finish', label: 'Close batch 418', instruction: 'Check that the receiver is ready. End the batch and cool to 65 °C.' },
  { id: 'verify', label: 'Verify temperature', instruction: 'Wait for 65 °C and confirm the outlet reading.' },
  { id: 'rinse', label: 'Start rinse', instruction: 'Check that the return path is clear. Switch the feed to rinse water.' },
];

export function Line({ path, theme }: { path: string; theme: ReactNode }) {
  const [p, update] = useState<Plant>(() => JSON.parse(sessionStorage.getItem('line4') ?? 'null') ?? initial());
  const [draft, edit] = useState(p.note);
  const [reason, explain] = useState('');
  const [review, propose] = useState<number | null>(null);
  const [notice, announce] = useState('');
  const [filter, search] = useState(new URLSearchParams(location.search).get('q') ?? '');
  useEffect(() => {
    const timer = setInterval(() => update(tick), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => sessionStorage.setItem('line4', JSON.stringify(p)), [p]);
  useEffect(() => {
    propose(null);
    announce('');
    search(new URLSearchParams(location.search).get('q') ?? '');
  }, [path]);
  function filterLog(value: string) {
    search(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set('q', value);
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
  }
  const level = path.startsWith('/support') ? 3 : path.startsWith('/unit') ? 1 : path === '/device' ? 2 : 0;
  const section = Math.max(0, sections.indexOf(path));
  const title = ['Plant overview', 'Blending unit', 'Outlet controller', labels[section]][level];
  const offline = p.disconnected !== null;
  const quality = p.bad ? 'bad' : offline ? 'stale' : 'good';
  const ready = quality === 'good' && p.mode === 'auto';
  const locked = p.step === 1 || p.step === 2;
  const a = p.alarm;
  const unshelve = () => a && change({ alarm: { raised: a.raised, ack: a.ack } }, 'Alarm unshelved', true);
  function change(patch: Partial<Plant>, message: string, alarm = false) {
    update(prev => record({ ...prev, ...patch }, message, alarm ? 'TIC-204' : 'Line 4'));
    announce(message);
  }
  const temperature = <Readout priority="high" label="Outlet" unit="°C" value={p.temp} quality={quality} limits={[60, 68]} setpoint={p.target} />;
  const feed = locked ? 0 : 24;
  const flow = offline ? 'unknown' : locked ? 'stopped' : 'forward';
  const state = offline ? 'offline' : locked ? 'stopped' : 'running';
  const finding = offline ? 'Last outlet samples · stale' : p.bad ? 'Outlet signal lost' :
    a ? 'Outlet above 68 °C since ' + time(a.raised).slice(0, 5) : 'Outlet within limits';
  const trend = <TrendChart priority="high" label={finding} unit="°C" samples={p.samples} limits={[60, 68]} />;
  const alarm = <div className="annunciator" data-active={!!a}>
    {a ? <AlarmBanner alarm={{ id: String(a.raised), source: 'TIC-204', priority: 'high',
      message: quality === 'good' ? 'Outlet above 68 °C' : 'Last known outlet above 68 °C',
      time: time(a.raised), acknowledged: a.ack, shelvedUntil: a.until ? time(a.until) : undefined }}
      onAcknowledge={() => change({ alarm: { ...a, ack: true } }, 'High temperature acknowledged', true)}
      onShelve={level === 1 && p.supervisor && path !== '/unit/shelve' ? () => go('/unit/shelve') : undefined}
      onUnshelve={level === 1 && p.supervisor ? unshelve : undefined} isDisabled={offline} />
      : <p role="status">{quality === 'good' ? 'No active alarms' : 'Alarm status unavailable'}</p>}
    {level === 0 ? <Button iconEnd={<Icon name="arrow-right" />} onPress={() => go('/unit')}>Go to blending unit</Button>
      : <Button iconEnd={<Icon name="arrow-right" />} onPress={() => go('/device')}>Adjust outlet setpoint</Button>}
  </div>;
  const mimic = <Surface className="process" as="section" aria-label="Blending process">
    <div className="process-heading"><h2>{p.step === 3 ? 'Rinse circuit' : 'Blending circuit'}</h2>
      <span className="eyebrow">{offline ? 'Last known state' : locked ? 'Feed stopped' : 'Feed to outlet'}</span>
    </div>
    <div className="mimic">
      <TankLevel label="Buffer B-12" capacity={1000} unit="L" value={740} quality={offline ? 'stale' : 'good'} />
      <PipeLine label="Inlet" flow={flow} />
      <EquipmentTile kind="pump" tag="P-12" label="Feed" state={state} mode="auto">
        <strong>{feed} L/min{offline && ' · stale'}</strong>
      </EquipmentTile>
      <PipeLine label="Blend" flow={flow} />
      <EquipmentTile kind="heater" tag="TIC-204" label="Outlet" state={offline ? 'offline' : p.bad ? 'fault' : 'running'} mode={p.mode}>
        <strong className={!offline && (a || p.bad) ? 'fault' : undefined}>{p.bad ? 'Signal lost' : <>{a && <Icon name="warning" />}{p.temp} °C{offline && ' · stale'}</>}</strong>
      </EquipmentTile>
    </div>
  </Surface>;
  const logs = p.events.filter(e => (section !== 2 || e.source === 'TIC-204') &&
    [e.source, e.message, e.time].join(' ').toLowerCase().includes(filter.trim().toLowerCase()));
  const mode = p.mode === 'auto' ? 'manual' : 'auto';

  return <>
    <header>
      <StatusBar machine="Line 4" state={p.bad ? 'fault' : locked ? 'stopped' : 'running'} mode={p.mode}
        user={p.supervisor ? 'Supervisor' : 'Operator'} clock={time(p.now)} connected={!offline} lastData={offline ? time(p.disconnected!) : undefined} />
      <span className={a && !offline ? 'priority' : 'alarm-count'}>
        {a && <Icon name="danger" />}{offline ? 'Last known · ' : ''}{a ? '1 high' : '0 alarms'}{a?.until && ' · shelved'}
      </span>
    </header>
    <main tabIndex={-1}>
      <div className="content">
        <div className="title"><div>
          <div className="eyebrow">L{level + 1} / {level === 2 ? 'TIC-204' : 'North Works'} · Simulation · <span>{p.step === 3 ? 'Rinse cycle' : locked ? 'Changeover' : 'Batch 418'}</span></div>
          <h1 tabIndex={-1}>{title}</h1>
        </div>
        {level === 3 &&
          <Inline gap="md">{sections.map((route, i) => <Button key={route} aria-current={i === section ? 'page' : undefined}
            variant={i === section ? 'soft' : 'outline'} onPress={() => go(route)}>{labels[i]}</Button>)}</Inline>}
        </div>
        {offline && <div className="fault"><span><span role="alert">Offline · Controls locked</span> · Readings are {p.now - p.disconnected!} s old.</span>
          <Button onPress={() => change({ disconnected: null }, 'Connection restored')}>Reconnect</Button></div>}
        {p.bad && <div role="alert" className="fault">TIC-204 signal lost. Controls locked until restored in Support → Simulation.</div>}
        {a && level >= 2 && <div className="priority" role="status"><Icon name="danger" /> High · {quality === 'good' ? 'Outlet above 68 °C' : 'Last known outlet above 68 °C'} · {a.until ? 'Shelved' : a.ack ? 'Acknowledged' : 'Unacknowledged'}</div>}
        {level <= 1 && <>
          {alarm}
          {a?.reason && <p className="muted">Reason · {a.reason}</p>}
          {path === '/unit/shelve' && a && p.supervisor && !a.until &&
            <Surface className="shelf">
              <TextField label="Reason for shelving" value={reason} onChange={explain} />
              <Button onPress={() => go('/unit')}>Cancel</Button>
              <Button isDisabled={!reason.trim() || offline} onPress={() => {
                change({ alarm: { ...a, until: p.now + 600, reason: reason.trim() } }, 'Shelved 10 min · ' + reason.trim(), true);
                explain(''); go('/unit');
              }}>Save reason</Button>
            </Surface>}
          {level === 0 && <Surface className="metrics" padding="none">
            {temperature}
            <Readout label="Buffer tank" unit="L" value={740} setpoint={740} limits={[200, 950]} quality={offline ? 'stale' : 'good'} />
            <Readout label="Feed rate" unit="L/min" value={feed} setpoint={feed} limits={[0, 32]} quality={offline ? 'stale' : 'good'} />
          </Surface>}
          <div className="columns overview">{mimic}{trend}</div>
          {level === 1 && <Surface className="unit-feedback">
            {temperature}
            <div><h2>Temperature control</h2><p>{offline ? 'Reconnect to verify demand.' : p.bad ? 'Restore the transmitter before adjusting demand.' :
              p.mode === 'manual' ? 'Manual hold. Switch to auto before editing the setpoint.' :
              locked ? 'Changeover controls the setpoint.' : p.target > 68 ? 'Reduce the setpoint to 68 °C or below to clear the alarm.' :
              a ? 'Cooling to the new setpoint.' : 'The setpoint is within the operating range.'}</p>
                {a && !p.supervisor && <p className="muted">Only a supervisor can shelve alarms.</p>}</div>
          </Surface>}
        </>}
        {level === 2 && <div className="columns">
          <Stack gap="md">
            {temperature}
            {review === null ? <SetpointEditor label="Outlet setpoint" value={p.target} unit="°C" min={60} max={75}
              isDisabled={!ready || locked} onConfirm={value => { propose(value); focusTitle(); }} /> :
              <Surface><Stack gap="md"><h2>Review setpoint</h2><p>{p.target} °C → {review} °C</p>
                {review > 68 && <p className="fault">Above high limit. This will trigger an alarm.</p>}
                <Button onPress={() => { propose(null); focusTitle(); }}>Cancel</Button>
                <ArmedAction timeoutMs={30000} label={'Apply ' + review + ' °C'} isDisabled={!ready || locked}
                  onAction={() => { change({ target: review }, 'Setpoint changed to ' + review + ' °C'); propose(null); focusTitle(); }} />
              </Stack></Surface>}
            {!a && ready && <p role="status">Within limits · No active alarms</p>}
          </Stack>
          <Stack gap="md">
            <InterlockList label="Setpoint interlocks" items={[
              { id: 'link', label: 'Controller connected', state: offline ? 'blocked' : 'met' },
              { id: 'pv', label: 'Valid outlet signal', state: offline ? 'unknown' : p.bad ? 'blocked' : 'met' },
              { id: 'auto', label: 'Automatic mode', state: offline ? 'unknown' : p.mode === 'auto' ? 'met' : 'blocked' },
              { id: 'cycle', label: 'Changeover inactive', state: locked ? 'blocked' : 'met' },
            ]} />
            <h2>Control mode</h2>
            {p.supervisor ? <><p>Manual holds the current outlet temperature.</p>
              <ArmedAction timeoutMs={30000} label={'Switch to ' + mode} isDisabled={quality !== 'good' || locked}
                onAction={() => change({ mode }, 'Mode changed to ' + mode)} /></> :
              <p>Ask a supervisor to change mode. Switch roles in Support → Simulation.</p>}
          </Stack>
        </div>}
        {level === 3 && section === 0 && <div className="columns">
          <ProcedureSteps label="Batch to rinse" steps={steps} current={p.step}>
            {p.step === 1 ? <Button isDisabled={!ready || p.temp !== 65}
              onPress={() => { change({ step: 2 }, 'Outlet verified at 65 °C'); focusTitle(); }}>Verify 65 °C</Button> :
              <ArmedAction timeoutMs={30000} label={p.step === 0 ? 'End batch' : 'Start rinse'} isDisabled={!ready || (p.step === 2 && p.temp !== 65)}
                onAction={() => { change({ step: p.step + 1, target: 65 }, p.step === 0 ? 'Batch closed · Cooling' : 'Rinse started'); focusTitle(); }} />}
          </ProcedureSteps>
          <Stack gap="md">{temperature}
            {!ready && <p>Restore the connection, outlet signal and automatic mode to continue.</p>}
            {p.step === 3 && <h2>Changeover complete</h2>}
            <Surface><Stack gap="md">
              <TextField label="Shift handover" rows={3} value={draft} onChange={edit} />
              <Inline justify="between" gap="md"><span className="muted">{draft === p.note ? 'Saved for this shift' : 'Unsaved changes'}</span>
                {draft !== p.note && <Button isDisabled={!draft.trim()} onPress={() => change({ note: draft }, 'Handover saved for this session')}>Save note</Button>}
              </Inline>
            </Stack></Surface>
          </Stack>
        </div>}
        {level === 3 && section === 3 && <Surface><Stack gap="md">
          <Inline justify="between"><h2>Training controls</h2>{theme}</Inline>
          <p>Changes apply only to this simulated shift.</p>
          <div className="service">
            <section><h2>Access</h2><p>{p.supervisor ? 'Supervisor' : 'Operator'} signed in</p>
            <Button onPress={() => change({ supervisor: !p.supervisor }, p.supervisor ? 'Operator signed in' : 'Supervisor signed in')}>
              {p.supervisor ? 'Use operator role' : 'Use supervisor role'}</Button></section>
            <section><h2>Outlet sensor</h2><p>{p.bad ? 'Signal lost' : offline ? 'Unavailable' : 'Signal valid'}</p>
            <Button onPress={() => change({ bad: !p.bad }, p.bad ? 'Signal restored' : 'Outlet signal failed')}>{p.bad ? 'Restore signal' : 'Fail sensor'}</Button></section>
            <section><h2>Controller</h2><p>{offline ? 'Offline' : 'Connected'}</p>
            <Button isDisabled={offline} onPress={() => change({ disconnected: p.now }, 'Communications lost')}>Disconnect</Button></section>
          </div>
          <p>To raise a high alarm again, set the outlet above 68 °C in Device.</p>
        </Stack></Surface>}
        {level === 3 && (section === 1 || section === 2) && <Stack gap="md">
          <Inline gap="md" align="end" className="filter">
            <TextField label="Filter by time, source or message" type="search" value={filter} onChange={filterLog} />
            <Button onPress={() => filterLog('')}>Clear filter</Button>
          </Inline>
          <p role="status">{logs.length ? logs.length + ' records' : 'No matches for “' + filter + '”. Clear the filter to see every record.'}</p>
          <div className="log-heading eyebrow" aria-hidden="true"><span>Time</span><span>Source</span><span>Event</span></div>
          <ol className="log">{logs.map(e => <li key={e.id}><time>{e.time}</time><strong>{e.source}</strong><span>{e.message}</span></li>)}</ol>
        </Stack>}
        <strong className="notice" role="status">{level > 1 ? notice : null}</strong>
      </div>
    </main>
    <nav aria-label="Line screens">{levels.map((route, i) =>
      <Button key={route} aria-current={level === i ? 'page' : undefined} variant={level === i ? 'soft' : 'outline'}
        onPress={() => path === route ? focusTitle() : go(route)}>{names[i]}</Button>)}</nav>
  </>;
}
