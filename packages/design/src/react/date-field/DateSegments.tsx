'use client';

import { DateInput, DateSegment } from 'react-aria-components';

/** The editable parts of a date or time: day, month, year, hour and so on, in the locale's order. */
export function DateSegments({ slot, className }: { slot?: string; className: string }) {
  return (
    <DateInput slot={slot} className={className}>
      {(segment) => (
        <>
          {/* Too narrow for both, a date and its time part here and nowhere else. */}
          {segment.type === 'hour' && <wbr />}
          <DateSegment segment={segment} className="able-DateSegment" />
        </>
      )}
    </DateInput>
  );
}
