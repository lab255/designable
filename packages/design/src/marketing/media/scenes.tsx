import type { CSSProperties, ReactNode } from 'react';
import { Icon, type IconName } from '../../react/icon/Icon';

/*
 * The pictures behind `Artwork`. Each is one moment in an invented product,
 * with the words, figures and states a real screen would have: a machine
 * builder's tools, and a household's calendar. All of it is sample content.
 */

const v = (entries: Record<string, number | string>) => entries as CSSProperties;

/** A curve through `fn`, sampled on a 100 by 100 field where 0 is the bottom. */
function curve(fn: (t: number) => number, steps = 72): string {
  const points: string[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    points.push(`${i === 0 ? 'M' : 'L'}${(t * 100).toFixed(2)} ${(100 - fn(t) * 100).toFixed(2)}`);
  }
  return points.join('');
}

function Curve({ d, area, tone = 'accent', dashed }: { d: string; area?: boolean; tone?: 'accent' | 'quiet'; dashed?: boolean }) {
  return (
    <svg className="able-Artwork-curve" data-tone={tone} data-dashed={dashed || undefined} viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
      {area && <path className="able-Artwork-area" d={`${d}L100 100L0 100Z`} />}
      <path d={d} />
    </svg>
  );
}

function Person({ name, tone }: { name: string; tone: 1 | 2 | 3 | 4 }) {
  return <i className="able-Artwork-person" data-hue={tone}>{name[0]}</i>;
}

/* ------------------------------------------------------------- Fleet ---- */

const throughput = (t: number) => 0.34 + 0.34 * t + 0.09 * Math.sin(t * 13) + 0.05 * Math.sin(t * 31 + 1) - 0.2 * Math.exp(-((t - 0.42) ** 2) / 0.0016);
const sparks = [
  (t: number) => 0.62 + 0.2 * Math.sin(t * 5) + 0.08 * Math.sin(t * 23),
  (t: number) => 0.8 - 0.5 * t + 0.1 * Math.sin(t * 19),
  (t: number) => 0.72 - 0.34 * t + 0.07 * Math.sin(t * 27 + 2),
];
const nav: Array<[IconName, string, number?]> = [
  ['grid', 'Overview'], ['cpu', 'Machines'], ['code', 'Programs'], ['upload', 'Updates'], ['warning', 'Alarms', 2],
];
const machines: Array<[name: string, detail: string, state: string, tone: 'success' | 'info' | 'warning']> = [
  ['Press 07', '4.21 s a cycle', 'Running', 'success'],
  ['Press 08', '4.24 s a cycle', 'Running', 'success'],
  ['Gantry 02', '4.2.0, 64%', 'Updating', 'info'],
  ['Cell 11', 'Guard open', 'Stopped', 'warning'],
  ['Cell 12', '9.80 s a cycle', 'Running', 'success'],
  ['Oven 01', '182 °C, holding', 'Running', 'success'],
  ['Gantry 03', '6.02 s a cycle', 'Running', 'success'],
];

const dashboard = (
  <>
    <div className="able-Artwork-side">
      <span className="able-Artwork-brand"><i className="able-Artwork-logo" /><b>Line control</b></span>
      {nav.map(([icon, label, count], at) => (
        <span key={label} className="able-Artwork-nav" data-active={at === 0 || undefined}>
          <Icon name={icon} /><span>{label}</span>{count && <em>{count}</em>}
        </span>
      ))}
      <span className="able-Artwork-nav able-Artwork-last"><Icon name="settings" /><span>Settings</span></span>
    </div>
    <div className="able-Artwork-main">
      <div className="able-Artwork-top">
        <div><small>Halden, press hall</small><strong>Line 3</strong></div>
        <span className="able-Artwork-range"><span>1 h</span><span data-active="">8 h</span><span>24 h</span></span>
        <span className="able-Artwork-button">Deploy</span>
      </div>
      <div className="able-Artwork-figures">
        {([['Availability', '99.98', '%', '+0.02'], ['Following error', '1.6', 'µm', '−0.3'], ['Cycle time', '4.21', 's', '−0.08']] as const).map(([label, value, unit, delta], at) => (
          <div key={label} className="able-Artwork-card">
            <small>{label}</small>
            <span className="able-Artwork-figure"><b>{value}</b>{unit}</span>
            <span className="able-Artwork-delta">{delta}</span>
            <Curve d={curve(sparks[at]!, 28)} />
          </div>
        ))}
      </div>
      <div className="able-Artwork-lower">
        <div className="able-Artwork-card able-Artwork-grow">
          <span className="able-Artwork-title"><b>Throughput</b><small>parts per hour</small></span>
          <div className="able-Artwork-plot" data-labelled="">
            <span className="able-Artwork-y"><i>600</i><i>400</i><i>200</i><i>0</i></span>
            <div className="able-Artwork-field"><Curve area d={curve(throughput)} /><i className="able-Artwork-dot" style={v({ '--able-_x': 1, '--able-_y': throughput(1) })} /></div>
            <span className="able-Artwork-x"><i>06:00</i><i>08:00</i><i>10:00</i><i>12:00</i><i>14:00</i></span>
          </div>
        </div>
        <div className="able-Artwork-card able-Artwork-list">
          <span className="able-Artwork-title"><b>Machines</b><small>12 on this line</small></span>
          {machines.map(([name, detail, state, tone]) => (
            <span key={name} className="able-Artwork-item"><span><b>{name}</b><small>{detail}</small></span><em data-tone={tone}>{state}</em></span>
          ))}
        </div>
      </div>
    </div>
  </>
);

/* ------------------------------------------------------------- Trace ---- */

const command = (t: number) => {
  const s = Math.min(1, Math.max(0, (t - 0.1) / 0.62));
  return 0.16 + 0.68 * (s * s * s * (s * (s * 6 - 15) + 10));
};
const error = (t: number) => 0.5 + 0.3 * Math.exp(-((t - 0.27) ** 2) / 0.006) * Math.sin(t * 90) + 0.24 * Math.exp(-((t - 0.6) ** 2) / 0.008) * Math.sin(t * 84) + 0.03 * Math.sin(t * 150);

const chart = (
  <>
    <div className="able-Artwork-top">
      <div><small>Axis 04, one move</small><span className="able-Artwork-figure"><b>1.6</b>µm peak error</span></div>
      <span className="able-Artwork-status" data-tone="success">Within limit</span>
    </div>
    <div className="able-Artwork-trace">
      <span className="able-Artwork-title"><b>Position</b><small>planned and measured</small></span>
      <div className="able-Artwork-field">
        <i className="able-Artwork-cursor" />
        <Curve tone="quiet" dashed d={curve((t) => command(t + 0.012))} /><Curve d={curve(command)} />
      </div>
    </div>
    <div className="able-Artwork-trace">
      <span className="able-Artwork-title"><b>Following error</b><small>limit ±2 µm</small><em>164 ms</em></span>
      <div className="able-Artwork-field">
        <i className="able-Artwork-cursor" />
        <i className="able-Artwork-limit" /><Curve d={curve(error, 260)} />
      </div>
    </div>
    <span className="able-Artwork-x"><i>0</i><i>200</i><i>400</i><i>600 ms</i></span>
  </>
);

/* ------------------------------------------------------------ Program ---- */

type Token = string | [kind: 'key' | 'value' | 'note', text: string];
const program: Token[][] = [
  [['note', '# Pick from the belt, place in the press.']],
  [['key', 'from'], ' meridian ', ['key', 'import'], ' Machine, blend'],
  [],
  ['cell = Machine.connect(', ['value', '"press-07"'], ')'],
  ['part = cell.vision.next()'],
  [],
  [['key', 'with'], ' cell.motion(limit=', ['value', '0.8'], ') ', ['key', 'as'], ' move:'],
  ['    move.to(part.above(', ['value', '40'], '))'],
  ['    move.line(part.grip, v=', ['value', '250'], ')'],
  ['    cell.gripper.close()'],
  ['    move.to(press.door, via=blend(', ['value', '12'], '))'],
  ['    move.line(press.seat, v=', ['value', '120'], ')'],
  ['    cell.gripper.open()'],
  [],
  ['plan = cell.plan()'],
  [['key', 'assert'], ' plan.peak_error < ', ['value', '2.0'], '  ', ['note', '# µm']],
  ['cell.run(plan, trace=', ['value', 'True'], ')'],
  [],
  [['key', 'if'], ' cell.parts % ', ['value', '500'], ' == ', ['value', '0'], ':'],
  ['    cell.report(to=', ['value', '"line-3"'], ')'],
  ['    cell.gripper.check()'],
  [],
  [['key', 'def'], ' on_fault(fault):'],
  ['    cell.hold()'],
  ['    cell.keep(fault.trace)'],
  ['    ', ['key', 'return'], ' fault.resume_when_clear()'],
];

const code = (
  <>
    <div className="able-Artwork-code">
      {program.map((line, at) => (
        <span key={at} className="able-Artwork-line" data-active={at === 10 || undefined}>
          <i>{at + 1}</i>
          <span>{line.map((token, index) => typeof token === 'string' ? token : <span key={index} data-kind={token[0]}>{token[1]}</span>)}{at === 10 && <u />}</span>
        </span>
      ))}
    </div>
    <div className="able-Artwork-bar"><span data-tone="success"><Icon name="check" />Plan holds</span><span>0.61 s</span><span>peak 250 mm/s</span></div>
  </>
);

/* --------------------------------------------------------------- Path ---- */

const path = (
  <>
    <svg className="able-Artwork-plan" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" focusable="false">
      <g className="able-Artwork-mesh">
        {Array.from({ length: 33 }, (_, at) => <path key={`x${at}`} d={`M${at * 10} 0V200`} data-major={at % 4 === 0 || undefined} />)}
        {Array.from({ length: 21 }, (_, at) => <path key={`y${at}`} d={`M0 ${at * 10}H320`} data-major={at % 4 === 2 || undefined} />)}
      </g>
      <path className="able-Artwork-part" d="M76 46H232L252 66V154H92L76 138Z" />
      <g className="able-Artwork-holes">
        <circle cx="98" cy="68" r="7" /><circle cx="230" cy="80" r="7" /><circle cx="230" cy="132" r="7" /><circle cx="98" cy="126" r="7" />
        <circle cx="164" cy="100" r="25" /><circle cx="164" cy="100" r="15" />
      </g>
      <path className="able-Artwork-rest" d="M196 120Q188 138 164 138Q126 138 126 100Q126 62 164 62H206Q216 62 216 72V142H108V58H62" />
      <path className="able-Artwork-route" d="M62 172H262V36H196Q202 78 202 100Q202 110 196 120" />
      <g className="able-Artwork-tool"><path d="M196 102V138M178 120H214" /><circle cx="196" cy="120" r="5.5" /></g>
      <g className="able-Artwork-measure"><path d="M76 32H252M76 28V40M252 28V60" /></g>
      <rect className="able-Artwork-plate" x="147" y="26" width="34" height="12" /><text x="164" y="34.6" textAnchor="middle">176.0</text>
      <g className="able-Artwork-tag"><rect x="218" y="104" width="76" height="14" /><text x="223.5" y="113.8">X 120.0  Y 48.5</text></g>
    </svg>
  </>
);

/* ------------------------------------------------------------ Rollout ---- */

const rings: Array<[name: string, detail: string, state: string, tone: 'success' | 'info', dots: number, done: number]> = [
  ['Bench', '1 machine', 'Healthy', 'success', 1, 1],
  ['Line 3', '10 machines', 'Healthy', 'success', 10, 10],
  ['Every site', '1,024 machines', '38%', 'info', 96, 37],
];

const rollout = (
  <>
    <div className="able-Artwork-top">
      <div><small>Release</small><strong>4.2.0</strong></div>
      <span className="able-Artwork-status" data-tone="success"><Icon name="lock" />Signed</span>
    </div>
    {rings.map(([name, detail, state, tone, dots, done]) => (
      <div key={name} className="able-Artwork-ring">
        <span className="able-Artwork-title"><b>{name}</b><small>{detail}</small><em data-tone={tone}>{state}</em></span>
        <span className="able-Artwork-dots">{Array.from({ length: dots }, (_, at) => <i key={at} data-done={at < done || undefined} />)}</span>
      </div>
    ))}
    <div className="able-Artwork-undo"><Icon name="return" /><b>Roll back to 4.1.3</b><small>90 s</small></div>
  </>
);

/* --------------------------------------------------------------- Week ---- */

type Entry = [day: number, start: number, length: number, title: string, who: string, hue: 1 | 2 | 3 | 4];
const days = ['Mon 16', 'Tue 17', 'Wed 18', 'Thu 19', 'Fri 20', 'Sat 21', 'Sun 22'];
const entries: Entry[] = [
  [0, 15, 1, 'Pickup', 'Amara', 1], [0, 17, 1.5, 'Piano', 'Mia', 2],
  [1, 15, 1, 'Pickup', 'Amara', 1], [1, 18, 1, 'Parents’ evening', 'Both', 4],
  [2, 14, 1.5, 'Dentist', 'Leo', 3], [2, 16.5, 1.5, 'Football', 'Leo', 3],
  [3, 15, 1, 'Pickup', 'Sam', 4], [3, 16.5, 1.5, 'Swimming', 'Mia', 2],
  [4, 15, 1, 'Pickup', 'Gran', 1], [4, 17.5, 1.5, 'Film night', 'Everyone', 4],
  [5, 14, 2.5, 'Leo’s party', 'Leo', 3], [6, 16, 2, 'Dinner at Gran’s', 'Everyone', 1],
];

const week = (
  <>
    <div className="able-Artwork-top">
      <div><small>Week 47</small><strong>16 to 22 November</strong></div>
      <span className="able-Artwork-range"><span data-active="">Both homes</span><span>Mum’s</span><span>Dad’s</span></span>
      <span className="able-Artwork-people"><Person name="Amara" tone={1} /><Person name="Sam" tone={4} /><Person name="Mia" tone={2} /><Person name="Leo" tone={3} /></span>
    </div>
    <div className="able-Artwork-week">
      <span className="able-Artwork-home" data-hue="1">At Mum’s</span><span className="able-Artwork-home" data-hue="4">At Dad’s</span>
      <span className="able-Artwork-hours">{['14:00', '15:00', '16:00', '17:00', '18:00', '19:00'].map((hour) => <i key={hour}>{hour}</i>)}</span>
      {days.map((day, at) => (
        <div key={day} className="able-Artwork-day" data-today={at === 3 || undefined}>
          <small>{day}</small>
          <div className="able-Artwork-slots">
            {entries.filter(([on]) => on === at).map(([, start, length, title, who, hue]) => (
              <span key={title} className="able-Artwork-event" data-hue={hue} style={v({ '--able-_s': start - 14, '--able-_l': length })}><b>{title}</b><small>{who}</small></span>
            ))}
            {at === 3 && <i className="able-Artwork-now" />}
          </div>
        </div>
      ))}
    </div>
  </>
);

/* -------------------------------------------------------- Phone screens ---- */

function Screen({ time, children }: { time: string; children: ReactNode }) {
  return (
    <>
      <div className="able-Artwork-system"><b>{time}</b><span><i className="able-Artwork-signal" /><i className="able-Artwork-battery" /></span></div>
      {children}
      <i className="able-Artwork-homebar" />
    </>
  );
}

const agenda = [['18:00', 'Dinner at Gran’s', 'Everyone', 3], ['19:30', 'Reading, 20 minutes', 'Mia', 2], ['15:10', 'School pickup', 'Gran', 1], ['17:30', 'Film night', 'Everyone', 4]] as const;
const entry = ([time, title, who, hue]: (typeof agenda)[number]) => (
  <span key={title} className="able-Artwork-entry" data-hue={hue}><small>{time}</small><span><b>{title}</b><small>{who}</small></span></span>
);

const phone = (
  <Screen time="15:50">
    <div className="able-Artwork-top">
      <div><small>Thursday</small><strong>19 November</strong></div>
      <span className="able-Artwork-people"><Person name="Amara" tone={1} /><Person name="Sam" tone={4} /></span>
    </div>
    <div className="able-Artwork-strip">
      {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, at) => <span key={at} data-active={at === 3 || undefined}><small>{day}</small><b>{16 + at}</b></span>)}
    </div>
    <div className="able-Artwork-next">
      <small>Next, in 40 minutes</small>
      <strong>Swimming</strong>
      <span>16:30, leisure centre</span>
      <span className="able-Artwork-driver"><Person name="Sam" tone={4} />Sam is driving<Icon name="check" /></span>
    </div>
    <div className="able-Artwork-agenda">
      {agenda.slice(0, 2).map(entry)}
      <b>Tomorrow</b>
      {agenda.slice(2).map(entry)}
    </div>
    <div className="able-Artwork-tabs"><span data-active=""><Icon name="calendar" />Today</span><span><Icon name="check" />Lists</span><span><Icon name="users" />Family</span><span><Icon name="message" />Notes</span></div>
  </Screen>
);

const handover = (
  <Screen time="14:20">
    <div className="able-Artwork-back"><Icon name="chevron-left" />Thursday</div>
    <div className="able-Artwork-map">
      <svg viewBox="0 0 200 110" preserveAspectRatio="xMidYMid slice" focusable="false">
        <path className="able-Artwork-park" d="M0 0H70Q84 30 60 50T0 66Z" />
        <path className="able-Artwork-park" d="M150 72H200V110H138Z" />
        <path className="able-Artwork-road" d="M-5 84Q60 70 96 78T205 46M78 -5Q88 40 96 78T120 115M128 -5Q132 40 150 62T170 115M-5 24L80 12" />
        <path className="able-Artwork-way" d="M22 79Q60 70 96 78Q91 48 86 30" />
        <circle className="able-Artwork-from" cx="22" cy="79" r="4" />
        <path className="able-Artwork-pin" d="M86 32C80 24 76 20 76 14A10 10 0 0 1 96 14C96 20 92 24 86 32Z" /><circle className="able-Artwork-eye" cx="86" cy="14" r="3.5" />
      </svg>
    </div>
    <div className="able-Artwork-subject"><strong>School pickup</strong><small>15:10, Hillside Primary</small></div>
    <small className="able-Artwork-label">Who has got it</small>
    <div className="able-Artwork-choices">
      {([['Amara', 'At work until 17:00', 1], ['Sam', 'Free, 12 minutes away', 4], ['Gran', 'Free after 15:00', 3]] as const).map(([name, note, hue]) => (
        <span key={name} data-active={name === 'Sam' || undefined}><Person name={name} tone={hue} /><span><b>{name}</b><small>{note}</small></span>{name === 'Sam' && <Icon name="check" />}</span>
      ))}
    </div>
    <span className="able-Artwork-button able-Artwork-last">Hand over to Sam</span>
  </Screen>
);

/* ------------------------------------------------------------- Digest ---- */

const digest = (
  <>
    <div className="able-Artwork-banner">
      <div><small>Sunday, 18:00</small><strong>The week ahead</strong><span>14 plans. One still needs someone.</span></div>
      <span className="able-Artwork-people"><Person name="Amara" tone={1} /><Person name="Sam" tone={4} /><Person name="Gran" tone={3} /></span>
    </div>
    <div className="able-Artwork-card able-Artwork-where">
      <b>Who is where</b>
      {([['Mia', 3], ['Leo', 4]] as const).map(([name, split]) => (
        <span key={name}><small>{name}</small><i data-hue="1" style={v({ '--able-_n': split })}>Mum’s</i><i data-hue="4" style={v({ '--able-_n': 7 - split })}>Dad’s</i></span>
      ))}
    </div>
    <div className="able-Artwork-card able-Artwork-checks">
      <b>To pack</b>
      {([['Swimming kit', true], ['Piano book', true], ['Football boots', false]] as const).map(([item, done]) => <span key={item} data-done={done || undefined}><i>{done && <Icon name="check" />}</i>{item}</span>)}
    </div>
    <div className="able-Artwork-card able-Artwork-menu">
      <b>Dinner</b>
      {[['Mon', 'Pasta bake'], ['Tue', 'Leftovers'], ['Wed', 'Fish pie']].map(([day, meal]) => <span key={day}><small>{day}</small>{meal}</span>)}
    </div>
  </>
);

/* -------------------------------------------------------------- Field ---- */

const field = (
  <>
    <svg className="able-Artwork-land" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" focusable="false">
      <circle cx="214" cy="78" r="64" data-step="1" /><circle cx="214" cy="78" r="44" data-step="2" /><circle cx="214" cy="78" r="26" data-step="5" />
      <path d="M-4 128C40 92 88 92 132 118S226 152 324 100V204H-4Z" data-step="2" />
      <path d="M-4 158C52 124 104 134 152 152S262 168 324 136V204H-4Z" data-step="3" />
      <path d="M-4 184C70 158 128 170 190 180S286 184 324 168V204H-4Z" data-step="4" />
    </svg>
    <svg className="able-Artwork-sheet" viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" focusable="false">
      <g className="able-Artwork-mesh">
        {Array.from({ length: 17 }, (_, at) => <path key={`x${at}`} d={`M${at * 20} 0V200`} />)}
        {Array.from({ length: 11 }, (_, at) => <path key={`y${at}`} d={`M0 ${at * 20}H320`} />)}
      </g>
      <g className="able-Artwork-orbits"><circle cx="160" cy="100" r="30" /><circle cx="160" cy="100" r="60" /><circle cx="160" cy="100" r="90" /><path d="M160 0V200M0 100H320" /></g>
      <path className="able-Artwork-route" d="M160 70A30 30 0 0 1 190 100A60 60 0 0 1 130 152A90 90 0 0 1 70 100" />
      <g className="able-Artwork-nodes"><rect x="157" y="67" width="6" height="6" /><rect x="187" y="97" width="6" height="6" /><rect x="67" y="97" width="6" height="6" /></g>
    </svg>
  </>
);

export const scenes = { dashboard, chart, code, path, rollout, week, phone, handover, digest, field };
