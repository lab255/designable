import { Icon } from '@able.online/design/react';
import { now } from '@/lib/trace';
import { Brand } from '../Brand';
import { Trace } from './Trace';

const units: Array<[name: string, reading: string, state?: 'warning']> = [
  ['Vaccine fridge 1', '4.1'],
  ['Vaccine fridge 2', String(now), 'warning'],
  ['Cold room', '3.2'],
  ['Freezer', '−19.4'],
  ['Van, north run', '4.8'],
];

/** The Tarnwell app with one fridge drifting: the picture the whole page is about. */
export function Watch() {
  return (
    <div className="tw-Watch">
      <div className="tw-Watch-side">
        <span className="tw-Watch-brand"><Brand /></span>
        <span className="tw-Watch-group">Harbour Street</span>
        {units.map(([name, reading, state]) => (
          <span key={name} className="tw-Watch-unit" data-state={state}>
            <i>{state && <Icon name="warning" />}</i>
            <span>{name}</span>
            <b>{reading}°</b>
          </span>
        ))}
        <span className="tw-Watch-group">Quay Road</span>
        {[['Display chiller', '3.9'], ['Back store', '4.4'], ['Ice cream', '−18.7'], ['Dairy', '3.6']].map(([name, reading]) => (
          <span key={name} className="tw-Watch-unit"><i /><span>{name}</span><b>{reading}°</b></span>
        ))}
      </div>
      <div className="tw-Watch-main">
        <div className="tw-Watch-head">
          <div>
            <span className="tw-Watch-title">Vaccine fridge 2</span>
            <span className="tw-Watch-meta">Harbour Street · Tag 0417</span>
          </div>
          <span className="tw-Watch-status"><Icon name="warning" />Warming</span>
        </div>
        <div className="tw-Watch-now">
          <span className="tw-Watch-figure">{now}<small> °C</small></span>
          <span className="tw-Watch-say">Reaches 8 °C in about 42 minutes</span>
        </div>
        <Trace />
        <div className="tw-Watch-facts">
          <span><em>Door</em><b>Open 6 min</b></span>
          <span><em>Told</em><b>Priya, 2 min ago</b></span>
          <span><em>November</em><b>100% in range</b></span>
        </div>
      </div>
    </div>
  );
}
