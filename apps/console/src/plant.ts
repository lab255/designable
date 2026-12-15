import type { MachineEvent, Mode, Sample } from '@able.online/design/machine';

export const time = (seconds: number) => new Date(seconds * 1000).toISOString().slice(11, 19);
const start = 8 * 3600 + 17 * 60;
const history = [65,65,65.2,65,64.9,65,65.1,65,65,65.3,65.4,66,66.8,68,69,70,70.3,71,71.3,71.7,72,72,72];

export interface Plant {
  now: number;
  mode: Mode;
  supervisor: boolean;
  disconnected: number | null;
  bad: boolean;
  target: number;
  temp: number;
  samples: Sample[];
  alarm: { raised: number; ack: boolean; until?: number; reason?: string } | null;
  step: number;
  note: string;
  events: MachineEvent[];
}

export function initial(): Plant {
  return {
    now: start, mode: 'auto', supervisor: false, disconnected: null, bad: false,
    target: 72, temp: 72, step: 0, note: 'Batch 418 · Check the outlet temperature before switching to the rinse cycle.',
    samples: history.map((value, i) => [(start + i - history.length + 1) * 1000, value]),
    alarm: { raised: start - 8, ack: false },
    events: [
      { id: '2', time: time(start - 8), source: 'TIC-204', message: 'High temperature raised · above 68 °C' },
      { id: '1', time: time(start - 12), source: 'Line 4', message: 'Heating target set to 72 °C' },
      { id: '0', time: '08:00:00', source: 'Line 4', message: 'Batch 418 started' },
    ],
  };
}

export function record(p: Plant, message: string, source = 'Line 4'): Plant {
  return { ...p, events: [{ id: String(p.events.length), time: time(p.now), source, message }, ...p.events] };
}

// One simulated second per tick. The transmitter approaches demand by at most 1 °C/s.
export function tick(previous: Plant): Plant {
  const now = previous.now + 1;
  let p = { ...previous, now };
  if (p.alarm?.until && p.alarm.until <= now) {
    p.alarm = { ...p.alarm, until: undefined, reason: undefined };
    p = record(p, 'Shelf expired', 'TIC-204');
  }
  if (p.disconnected !== null) return p;
  if (!p.bad && p.mode === 'auto') p.temp += Math.max(-1, Math.min(1, p.target - p.temp));
  p.samples = [...p.samples.slice(-59), [now * 1000, p.bad ? null : p.temp]];
  if (!p.bad && p.temp > 68 && !p.alarm) {
    p.alarm = { raised: now, ack: false };
    return record(p, 'High temperature raised · above 68 °C', 'TIC-204');
  }
  if (!p.bad && p.temp <= 68 && p.alarm) {
    p.alarm = null;
    return record(p, 'Temperature recovered · alarm cleared', 'TIC-204');
  }
  return p;
}
