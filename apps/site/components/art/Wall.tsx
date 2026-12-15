import { Icon } from '@able.online/design/react';
import { now } from '@/lib/trace';

const COUNT = 84;
const DRIFTING = 30;

/** A calm estate: every unit in range but one. Numbers are fixed, so the server and the browser draw the same wall. */
export function Wall() {
  return (
    <div className="tw-Wall">
      {Array.from({ length: COUNT }, (_, i) => {
        const drifting = i === DRIFTING;
        const reading = drifting ? now : 4.2 + Math.round((Math.sin(i * 12.9) * 0.9 + Math.sin(i * 4.1) * 0.5) * 10) / 10;
        return (
          <span key={i} className="tw-Wall-unit" data-drifting={drifting || undefined}>
            <b>{reading.toFixed(1)}°</b>
            {drifting ? <em><Icon name="warning" />Warming</em> : <em />}
          </span>
        );
      })}
    </div>
  );
}
