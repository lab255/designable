import { createScriptedAgent, type AgentChange, type AgentEvent } from '@able.online/design/agent';
import type { Permissive } from '@able.online/design/machine';
import type { Plant } from './plant';

export const zone = 'line/zone3';
export const outlet = 'line/TIC-204';
export const questions = ['Why is TIC-204 hot?', 'Why is zone 3 running hot?'];
export const locker = createScriptedAgent([
  { type: 'text', delta: 'B12 is yours. Look for the parcel symbol on the right, four doors down.' },
]);

export const demand = (p: Shift, id: string) => ({ value: id === zone ? p.barrel ?? 215 : p.target, unit: '°C' });
export const measurement = (p: Shift, id: string) => id === zone ? p.melt ?? 219 : p.temp;
export type Shift = Plant & { barrel?: number; melt?: number };

// The training log and the trend use the same UTC simulation clock.
export function heatUp(p: Shift) {
  const request = p.events.find(e => e.id === '1');
  const alarm = p.events.find(e => e.id === '2');
  if (!request || !alarm) return;
  const ms = (clock: string) => clock.split(':').reduce((total, part) => total * 60 + Number(part), 0) * 1000;
  return { request, alarm, from: ms(request.time), to: ms(alarm.time) };
}

export function interlocks(p: Shift): Permissive[] {
  const offline = p.disconnected !== null;
  return [
    { id: 'link', label: 'Controller connected', state: offline ? 'blocked' : 'met' },
    { id: 'pv', label: 'Valid signal', state: offline ? 'unknown' : p.bad ? 'blocked' : 'met' },
    { id: 'auto', label: 'Automatic mode', state: offline ? 'unknown' : p.mode === 'auto' ? 'met' : 'blocked' },
    { id: 'cycle', label: 'Changeover inactive', state: p.step === 1 || p.step === 2 ? 'blocked' : 'met' },
  ];
}

export const alarmBlock = 'High alarm active. Assist can explain readings only.';

export function lineAssistant() {
  let serial = 0;
  const readings = new Map<string, number>();
  function check(p: Shift, c: AgentChange) {
    if (p.alarm) return alarmBlock;
    if (p.disconnected !== null) return 'Out of date. Controller offline.';
    if (p.bad) return 'Out of date. Signal lost.';
    if (p.mode !== 'auto') return c.target === zone ? 'Out of date: zone 3 is in manual.' : 'Out of date: TIC-204 is in manual.';
    if (p.step === 1 || p.step === 2) return 'Out of date. Changeover in progress.';
    if (demand(p, c.target).value !== c.before.value || measurement(p, c.target) !== readings.get(c.id))
      return 'Out of date. The setpoint or process reading changed.';
    if (c.after.unit !== '°C' || c.after.value !== (c.target === zone ? 205 : 66)) return 'Invalid demand.';
  }
  function adapter(p: Shift) {
    return createScriptedAgent(({ text }) => {
      const barrel = text === questions[1];
      const target = barrel ? zone : outlet;
      const before = demand(p, target);
      const value = barrel ? 205 : 66;
      const id = 'request-' + ++serial;
      const events: AgentEvent[] = [];
      if (barrel) {
        events.push({ type: 'text', delta: 'Zone 3 peaked at 219 °C after the 08:17 heat-up. Check melt temperature against the 225 °C alarm.' });
      } else {
        const rise = heatUp(p);
        events.push({ type: 'text', delta: 'The 72 °C heating request took TIC-204 above its 68 °C high limit. See the trend on Overview and the heating request in the event log.' },
          { type: 'source', source: { kind: 'chart', id: 'trend', title: 'Outlet trend · Overview' } });
        if (rise) events.push({ type: 'source', source: { kind: 'record', id: 'event', title: 'Heating request · ' + rise.request.time } });
      }
      if (p.alarm) return [...events, { type: 'text', delta: '\n\n' + alarmBlock + ' Review the outlet in Device. Ask again after recovery.' }];
      if (before.value <= value) return [...events, { type: 'text', delta: '\n\nNo reduction needed at the current setpoint.' }];
      readings.set(id, measurement(p, target));
      events.push({ type: 'propose', proposal: {
        id, risk: 'physical', finding: barrel ? 'Reduce barrel heat while the melt is above demand.' : 'Keep the outlet below the 68 °C high alarm.',
        reason: barrel ? 'A 205 °C target leaves 20 °C below the alarm threshold.' : 'A 66 °C target leaves 2 °C of margin.',
        changes: [{ id, target, action: 'setpoint', label: barrel ? 'Barrel zone 3' : 'Outlet setpoint',
          before, after: { value, unit: '°C' }, limits: { low: barrel ? 190 : 60, high: barrel ? 230 : 75, unit: '°C' } }],
      } });
      return events;
    });
  }
  return { check, adapter };
}
