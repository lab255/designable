import { Icon } from '@able.online/design/react';
import { now } from '@/lib/trace';
import { Tag } from './Tag';

/** A shelf with a tag on it: the whole installation. */
export function Shelf() {
  return (
    <div className="tw-Shelf">
      <div className="tw-Shelf-row"><i data-h="3" /><i data-h="3" /><i data-h="2" /><i data-h="4" /><i data-h="4" /><i data-h="2" /></div>
      <div className="tw-Shelf-row"><i data-h="2" /><i data-h="4" /><Tag /><i data-h="3" /><i data-h="3" /></div>
      <div className="tw-Shelf-row"><i data-h="4" /><i data-h="2" /><i data-h="3" /><i data-h="3" /><i data-h="2" /><i data-h="4" /></div>
    </div>
  );
}

/** What arrives on a phone: the fact, the deadline, the two answers. */
export function Alert() {
  return (
    <div className="tw-Alert"><div className="tw-Alert-screen">
      <span className="tw-Alert-time">14:10</span>
      <span className="tw-Alert-date">Tuesday 8 December</span>
      <div className="tw-Alert-card">
        <span className="tw-Alert-from"><Icon name="warning" />Tarnwell · now</span>
        <b>Vaccine fridge 2 is warming</b>
        <p>{now} °C. It reaches 8 °C in about 42 minutes. The door may be open.</p>
        <div className="tw-Alert-actions"><span data-primary="">I’m on it</span><span>Pass it on</span></div>
      </div>
      <div className="tw-Alert-card" data-quiet="">
        <span className="tw-Alert-from">If nobody answers</span>
        <p>Sam is called at 14:20.</p>
      </div>
    </div></div>
  );
}

/** A month, as an inspector sees it. */
export function Record() {
  return (
    <div className="tw-Record">
      <div className="tw-Record-sheet">
        <div className="tw-Record-head"><b>Temperature record</b><span>November 2026</span></div>
        <span className="tw-Record-unit">Vaccine fridge 2, Harbour Street</span>
        <dl>
          <div><dt>Readings</dt><dd>8,640</dd></div>
          <div><dt>Missing</dt><dd>0</dd></div>
          <div><dt>Lowest</dt><dd>3.6 °C</dd></div>
          <div><dt>Highest</dt><dd>6.2 °C</dd></div>
        </dl>
        <div className="tw-Record-days">{Array.from({ length: 30 }, (_, day) => <i key={day} />)}</div>
        <span className="tw-Record-say"><Icon name="success" />In range on all 30 days</span>
        <div className="tw-Record-sign"><span><em>Reviewed by</em>Priya Raman</span><span><em>Sensor certificate</em>TW-0417-26</span></div>
      </div>
    </div>
  );
}

/** Two days without a network, and the readings that arrived afterwards. */
export function Backfill() {
  return (
    <div className="tw-Backfill">
      <div className="tw-Backfill-bars">
        {Array.from({ length: 48 }, (_, i) => (
          <i key={i} data-held={i >= 17 && i < 33 ? '' : undefined} style={{ blockSize: `${44 + 20 * Math.sin(i * 0.9) + 10 * Math.sin(i * 2.3)}%` }} />
        ))}
      </div>
      <div className="tw-Backfill-legend"><span>Sent live</span><span data-held="">Held on the tag, sent later</span></div>
    </div>
  );
}

/** Who hears about it, and when. */
export function Ladder() {
  const people = [['PR', 'Priya', 'App, at once'], ['SO', 'Sam', 'Call, after 10 min'], ['OC', 'On call', 'Call, after 20 min']];
  return (
    <div className="tw-Ladder">
      {people.map(([initials, name, when], i) => (
        <span key={name} data-first={i === 0 ? '' : undefined}><i>{initials}</i><b>{name}</b><em>{when}</em></span>
      ))}
    </div>
  );
}

/** A delivery round with the temperature carried along it. */
export function Route() {
  return (
    <div className="tw-Route">
      <svg viewBox="0 0 320 120" focusable="false">
        <path className="tw-Route-road" d="M12 96H80L114 62H206L240 28H308" />
        {[[12, 96], [160, 62], [308, 28]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r="5" />)}
      </svg>
      <div><span><b>4.2°</b>Depot</span><span><b>4.9°</b>Mill Lane</span><span><b>4.6°</b>Ward 6</span></div>
    </div>
  );
}

/** One reading, as a program sees it. */
export function Json() {
  return (
    <pre className="tw-Json">{'{\n  "tag": "0417",\n  "celsius": '}<b>{now.toFixed(1)}</b>{',\n  "at": "2026-12-08T14:10Z",\n  "state": '}<b>{'"warming"'}</b>{'\n}'}</pre>
  );
}
