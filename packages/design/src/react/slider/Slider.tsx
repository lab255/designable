'use client';

import { useId, type ReactNode } from 'react';
import {
  Slider as AriaSlider,
  SliderFill as AriaSliderFill,
  SliderOutput as AriaSliderOutput,
  SliderThumb as AriaSliderThumb,
  SliderTrack as AriaSliderTrack,
  type SliderProps as AriaSliderProps,
} from 'react-aria-components';
import { FieldLabel } from '../field/Field';
import { rx } from '../shared';

export interface SliderTick {
  value: number;
  /** Text under the mark. Defaults to nothing, or to the formatted value with `tickLabels`. */
  label?: ReactNode;
}

export interface SliderProps<T extends number | number[] = number> extends Omit<AriaSliderProps<T>, 'children' | 'orientation'> {
  /** Draw the proposed position without changing the selection. */
  ghostValue?: T;
  /** The visible label. Without one, pass `aria-label`. */
  label?: ReactNode;
  /** Help shown under the slider. */
  description?: ReactNode;
  /** Show the current value beside the label. On by default when there is a label. */
  showValue?: boolean;
  /**
   * Marks under the track: `true` for one at every step, or a list of values
   * (optionally with their own labels).
   */
  ticks?: boolean | Array<number | SliderTick>;
  /** Print each tick's formatted value under its mark. */
  tickLabels?: boolean;
  /** Names for the two thumbs of a range, read by screen readers. Defaults to "Minimum" and "Maximum". */
  thumbLabels?: [string, string];
}

/** More marks than this stop being a scale and start being a texture. */
const MAX_AUTO_TICKS = 41;

/**
 * Picks a value, or a range, by position along a track: for quantities where
 * the feel of "more or less" matters more than the exact number. Drag the
 * thumb or click the track; arrow keys step, Page Up and Page Down take
 * larger steps, Home and End jump to the limits.
 *
 * Pass an array as the value for a range: each end gets its own thumb and
 * they cannot cross. When the exact number matters, pair it with a
 * NumberField or use that instead.
 */
export function Slider<T extends number | number[] = number>({
  ghostValue,
  label,
  description,
  showValue = label != null,
  ticks,
  tickLabels,
  thumbLabels = ['Minimum', 'Maximum'],
  className,
  ...rest
}: SliderProps<T>) {
  const descriptionId = useId();
  const { minValue = 0, maxValue = 100, step = 1 } = rest;
  const span = maxValue - minValue || 1;

  let marks: SliderTick[] = [];
  if (ticks === true) {
    const count = Math.floor(span / step) + 1;
    if (count <= MAX_AUTO_TICKS) marks = Array.from({ length: count }, (_, i) => ({ value: minValue + i * step }));
  } else if (Array.isArray(ticks)) {
    marks = ticks.map((tick) => (typeof tick === 'number' ? { value: tick } : tick));
  }

  return (
    <AriaSlider
      aria-describedby={description != null ? descriptionId : undefined}
      {...rest}
      className={rx('able-Field able-Slider', className)}
    >
      {({ state }) => {
        const isRange = state.values.length > 1;
        return (
          <>
            {label != null && <FieldLabel>{label}</FieldLabel>}
            {showValue && (
              <AriaSliderOutput className="able-Slider-output"
                data-reserve={state.values.map(() => {
                  const ends = [state.getFormattedValue(minValue), state.getFormattedValue(maxValue)];
                  return ends[0]!.length > ends[1]!.length ? ends[0] : ends[1];
                }).join(' – ')}>
                {state.values.map((_, i) => state.getThumbValueLabel(i)).join(' – ')}
              </AriaSliderOutput>
            )}
            <AriaSliderTrack
              className="able-Slider-track"
              data-range={isRange ? '' : undefined}
              data-at-min={!isRange && state.getThumbPercent(0) === 0 ? '' : undefined}
            >
              <AriaSliderFill className="able-Slider-fill" />
              {[ghostValue].flat().map((v, i) => typeof v === 'number' && Number.isFinite(v) &&
                <span key={i} aria-hidden className="able-Slider-ghost"
                  style={{ '--able-_preview': Math.max(0, Math.min(1, (v - minValue) / span)) * 100 + '%' } as React.CSSProperties} />)}
              {state.values.map((_, i) => (
                <AriaSliderThumb
                  // eslint-disable-next-line react/no-array-index-key -- thumbs are positional
                  key={i}
                  index={i}
                  className="able-Slider-thumb"
                  data-on-top={isRange && i === 0 && state.getThumbPercent(0) > 0.5 ? '' : undefined}
                  aria-label={isRange ? thumbLabels[i] : undefined}
                />
              ))}
            </AriaSliderTrack>
            {marks.length > 0 && (
              <div className="able-Slider-ticks" aria-hidden="true" data-labelled={tickLabels || marks.some((m) => m.label != null) ? '' : undefined}>
                {marks.map((mark) => (
                  <span
                    key={mark.value}
                    className="able-Slider-tick"
                    data-edge={mark.value === minValue ? 'start' : mark.value === maxValue ? 'end' : undefined}
                    style={{ insetInlineStart: `${((mark.value - minValue) / span) * 100}%` }}
                  >
                    {(mark.label ?? (tickLabels ? state.getFormattedValue(mark.value) : null)) != null && (
                      <span className="able-Slider-tickLabel">{mark.label ?? state.getFormattedValue(mark.value)}</span>
                    )}
                  </span>
                ))}
              </div>
            )}
            {description != null && <span id={descriptionId} className="able-Field-description">{description}</span>}
          </>
        );
      }}
    </AriaSlider>
  );
}

Slider.ghostValue = 'position' as const;
