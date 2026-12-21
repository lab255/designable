import { createScriptedAgent, type AgentChange, type AgentTool, type AgentTimeline } from '@able.online/design/agent';
import type { Permissive, Sample } from '@able.online/design/machine';
import type { Plant } from './plant';

export const zone = 'line/zone3';
export const outlet = 'line/TIC-204';
export const questions = ['Why is TIC-204 hot?', 'Why is zone 3 running hot?'];
const doorTool = 'find_my_door';
export const findDoor = (access: number): AgentTool => ({
  name: doorTool, title: 'Find my door', description: 'Locate the authenticated parcel.', risk: 'view', effect: 'read',
  input: { type: 'object', properties: {}, additionalProperties: false },
  async run() {
    if (access !== 2 && access !== 3) throw Error('Enter your pickup code first.');
    return 'B12';
  },
});
export function locker() {
  return createScriptedAgent(({ text }) => text === 'Which door is mine?' ? [
    ...call('door',doorTool,{}), turn,
  ] : [{ type: 'text', delta: 'Check the six digits in your pickup message or call for help.' }], {
    realtime: true,
    onRespond: ([result]) => result?.output === 'B12' ? [
      { type: 'source', source: { kind: 'record', id: 'door', title: 'B12', target: 'bank/B12' } },
      { type: 'text', delta: 'B12 is yours. Look for the parcel symbol on the right, four doors down.' },
    ] : [{ type: 'text', delta: 'Enter your pickup code first.' }],
  });
}

export const demand = (p: Shift, id: string) => ({ value: id === zone ? p.barrel ?? 215 : p.target, unit: '°C' });
export const measurement = (p: Shift, id: string) => id === zone ? p.melt ?? 219 : p.temp;
export function meltSamples(p: Shift): Sample[] {
  return p.meltSamples ?? [215,215,215,216,217,218,measurement(p,zone)]
    .map((v,i) => [(p.now - 6 + i) * 1000, v]);
}
export type Shift = Plant & { barrel?: number; melt?: number; meltSamples?: Sample[] };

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

const turn = { type: 'turn.end', reason: 'tool_use' } as const;
function call(id: string, tool: string, input: unknown): AgentTimeline {
  return [{ type: 'call.start', id, tool, executes: 'app' }, { type: 'call.input', id, fragment: JSON.stringify(input) },
    { wait: 200 }, { type: 'call.ready', id, input }];
}
const celsius = (value: number) => ({ value, unit: '°C' });
export const margin = 'line/margin';
export const read = (p: Shift, id: string) => id === margin ? celsius(225 - demand(p,zone).value) : demand(p,id);

export function lineAssistant() {
  let serial = 0;
  const readings = new Map<string, number>();
  function check(p: Shift, c: AgentChange) {
    if (p.alarm) return alarmBlock;
    if (p.disconnected !== null) return 'Controller offline.';
    if (p.bad) return 'Signal lost.';
    if (p.mode !== 'auto') return c.target === zone ? 'Zone 3 is in manual.' : 'TIC-204 is in manual.';
    if (p.step === 1 || p.step === 2) return 'Changeover in progress.';
    if (demand(p, c.target).value !== c.before.value || measurement(p, c.target) !== readings.get(c.id))
      return 'The setpoint or process reading changed.';
    if (c.after.unit !== '°C' || !(c.target === zone ? [205,210] : [66]).includes(Number(c.after.value))) return 'Invalid demand.';
  }
  function tools(current: () => Shift, handoff: (id: string) => void, busy: () => boolean): AgentTool[] {
    const input = { type: 'number', enum: [66,205,210] } as const;
    const set: AgentTool<number> = {
      name: 'set_setpoint', title: 'Review setpoint', risk: 'physical', effect: 'write', input,
      description: 'Offer the operator a setpoint to review on Device.',
      describe: v => 'Set ' + (v === 66 ? 'TIC-204' : 'zone 3') + ' to ' + v + ' °C',
      preview(v) {
        const p = current();
        const target = v === 66 ? outlet : zone;
        const id = 'request-' + ++serial;
        readings.set(id, measurement(p,target));
        const changes = [{ id, target, label: v === 66 ? 'Outlet setpoint' : 'Barrel zone 3 · Setpoint',
          before: demand(p,target), after: celsius(v) }];
        if (target === zone) changes.push({ id: id + '-margin', target: margin, label: 'Margin to high alarm',
          before: read(p,margin), after: celsius(225-v) });
        return changes;
      },
      check: (_, { changes }) => check(current(),changes[0]!) ?? (busy() ? 'Finish or cancel the current edit first.' : undefined),
      handoff: (_, { callId }) => handoff(callId),
    };
    return [set, {
      name: 'compare_setpoints', title: 'Compare setpoints', risk: 'view', effect: 'preview', input,
      description: 'Estimate the margin to the high alarm.', preview: v => set.preview!(Number(v)),
    }, {
      name: 'explain_reading', title: 'Reading the trend', risk: 'view', effect: 'read',
      description: 'Read the current process value.', input: { type: 'string', enum: [zone,outlet] },
      run: async target => measurement(current(),String(target)) + ' °C',
    }];
  }
  function adapter(current: () => Shift) {
    return createScriptedAgent(({ text }) => {
      const barrel = text === questions[1];
      const target = barrel ? zone : outlet;
      const p = current();
      const rise = heatUp(p);
      const events: AgentTimeline = [
        ...call('read','explain_reading',target), turn,
        { type: 'text', delta: barrel ? 'Melt temperature rose 4 °C while screw speed held. Zone 3 is heating above demand.' :
          'The 72 °C heating request took TIC-204 above its 68 °C high limit.' },
        { type: 'source', source: { kind: 'chart', id: barrel ? 'melt' : 'trend', title: barrel ? 'Melt trend' : 'Outlet trend',
          target: barrel ? 'trend/melt' : 'trend/rise' } },
        { type: 'source', source: { kind: 'record', id: 'event', title: 'Heating request · ' + rise?.request.time,
          detail: 'Go to Event log', target: 'events/1' } },
      ];
      if (p.alarm) return [...events, { type: 'text', delta: '\n\nReview the outlet in Device. Ask again after recovery.' }];
      if (p.bad || p.disconnected !== null) return [{ type: 'text', delta: 'Check the signal before reviewing setpoints.' }];
      if (demand(p,target).value <= (barrel ? 205 : 66)) return [...events, { type: 'text', delta: '\n\nNo reduction needed at the current setpoint.' }];
      if (!barrel) return [...events, ...call('outlet','set_setpoint',66),turn];
      return [...events, { wait: 900 }, ...call('compare','present_options',{
        title: 'Two setpoints for zone 3', recommended: '205',
        options: [205,210].map(input => ({ id: String(input), label: input + ' °C', calls: [{ tool: 'set_setpoint', input }] })),
      }), turn];
    }, { realtime: true, onRespond: ([result]) => {
      if (result?.id === 'read') return;
      const change = result?.children?.[0];
      const delta = result?.error ? 'The setpoint was not changed. ' + result.error :
        change?.status === 'done' ? 'Zone 3 is at ' + change.input + ' °C. Melt temperature should settle in about six minutes.' :
        result?.id === 'outlet' ? 'Outlet setpoint applied by operator.' : 'Setpoint unchanged.';
      return [{ type: 'text', delta }];
    } });
  }
  return { check, adapter, tools };
}
