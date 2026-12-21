'use client';

import { DateInput, DateSegment } from 'react-aria-components';

/** Parts that hold figures. Their empty hint ("dd", "mm", "yyyy") is laid over room kept for the figures. */
const NUMERIC = new Set(['day', 'month', 'year', 'hour', 'minute', 'second']);

/** The editable parts of a date or time: day, month, year, hour and so on, in the locale's order. */
export function DateSegments({ slot, className, ghostValue }: { ghostValue?: string; slot?: string; className: string }) {
  return (
    <DateInput data-ghost-value={ghostValue} slot={slot} className={className}>
      {(segment) => (
        <>
          {/* Too narrow for both, a date and its time part here and nowhere else. */}
          {segment.type === 'hour' && <wbr />}
          <DateSegment segment={segment} className="able-DateSegment">
            {({ text, isPlaceholder, placeholder, type }) => (isPlaceholder && NUMERIC.has(type)
              ? (
                // The part is as wide empty as filled: room for the figures, with the hint drawn over it in even-width letters, so "mm" is no wider than "dd".
                <>
                  <span className="able-DateSegment-room" aria-hidden="true">{'0'.repeat(Math.max(placeholder.length, 1))}</span>
                  <span className="able-DateSegment-hint">{text}</span>
                </>
              )
              : text)}
          </DateSegment>
        </>
      )}
    </DateInput>
  );
}
