import type { CSSProperties } from 'react';

export interface TagProps {
  reading?: string;
  /** Draw the dimension lines a technical kit shows. */
  dimensions?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * The Tarnwell tag, drawn from tokens: a soft white object with a shadow in
 * the friendly kit, a dimensioned drawing in the technical one.
 */
export function Tag({ reading = '4.2', dimensions, className = '', style }: TagProps) {
  return (
    <div className={`tw-Tag ${className}`} style={style} aria-hidden="true">
      <div className="tw-Tag-body">
        <div className="tw-Tag-window">
          <span className="tw-Tag-reading">{reading}<small>°C</small></span>
          <span className="tw-Tag-row"><span>2–8</span><i className="tw-Tag-bars"><i /><i /><i /></i></span>
        </div>
        <div className="tw-Tag-foot"><span>Tarnwell</span><i className="tw-Tag-light" /></div>
      </div>
      {dimensions && (
        <>
          <span className="tw-Tag-dim" data-side="top"><b>62 mm</b></span>
          <span className="tw-Tag-dim" data-side="end"><b>62 mm</b></span>
        </>
      )}
    </div>
  );
}
