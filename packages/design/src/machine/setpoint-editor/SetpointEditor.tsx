'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Input } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { clamp, type PanelProps } from '../shared';
import { NumericKeypad } from '../numeric-keypad/NumericKeypad';

export interface SetpointEditorProps extends PanelProps {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  keypad?: boolean;
  isDisabled?: boolean;
  onConfirm: (value: number) => void;
  onCancel?: () => void;
}

function StepKey({ up, disabled, atLimit, onStep }: {
  up: boolean; disabled?: boolean; atLimit: boolean; onStep: () => void;
}) {
  const timer = useRef<number | undefined>(undefined);
  function stop() {
    window.clearTimeout(timer.current);
    timer.current = undefined;
  }
  useEffect(() => {
    if (disabled || atLimit) stop();
    window.addEventListener('blur', stop);
    document.addEventListener('visibilitychange', stop);
    return () => {
      stop();
      window.removeEventListener('blur', stop);
      document.removeEventListener('visibilitychange', stop);
    };
  }, [disabled, atLimit, onStep]);
  return (
    <Button className="able-MachineKey" aria-label={up ? 'Increase' : 'Decrease'}
      isDisabled={disabled} aria-disabled={atLimit || disabled || undefined}
      onPressStart={() => {
        if (atLimit) return;
        onStep();
        function repeat() {
          onStep();
          timer.current = window.setTimeout(repeat, 100);
        }
        timer.current = window.setTimeout(repeat, 500);
      }} onPressEnd={stop} onBlur={stop}>
      <Icon name={up ? 'add' : 'remove'} />
    </Button>
  );
}

/** Adjust a draft by typing, holding either step key, or using Up and Down.
 * Steps stop at the limits. Typed values outside the limits require correction.
 * Only Confirm submits. Escape restores the controller value. */
export function SetpointEditor({ label, unit, value, min, max, step = 1, keypad, isDisabled, onConfirm,
  onCancel, className, onKeyDown, ...rest }: SetpointEditorProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  const numeric = /^-?(?:\d+\.?\d*|\.\d+)$/.test(draft) ? Number(draft) : NaN;
  const invalid = !Number.isFinite(numeric) || numeric < min || numeric > max;
  const disabled = isDisabled || ![value, min, max, step].every(Number.isFinite) || min >= max || step <= 0;
  const changed = !invalid && value !== numeric;
  const digits = Math.max(...[value, numeric, step].map(n => String(n).split('.')[1]?.length ?? 0));
  function cancel() {
    setDraft(String(value));
    input.current?.focus();
    onCancel?.();
  }
  const adjust = useCallback((delta: number) => setDraft(prev => {
    const base = prev.trim() && Number.isFinite(Number(prev)) ? Number(prev) : value;
    return String(clamp(Number((base + delta).toPrecision(14)), min, max));
  }), [value, min, max]);
  const decrease = useCallback(() => adjust(-step), [adjust, step]);
  const increase = useCallback(() => adjust(step), [adjust, step]);
  return (
    <div role="group" aria-label={label} {...rest} className={cx('able-SetpointEditor able-MachinePanel', className)}
      onKeyDown={event => {
        onKeyDown?.(event);
        if (!disabled && !event.defaultPrevented && event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          cancel();
        }
      }}>
      <div className="able-MachineRow">
        <label className="able-MachineLabel" htmlFor={id}>{label} <span style={{ textTransform: 'none' }}>({unit})</span></label>
        <span className="able-MachineNote">
          {changed ? <bdi dir="ltr">{value.toFixed(digits)} → {numeric.toFixed(digits)} {unit}</bdi> : <>Current {value} {unit}</>}
        </span>
      </div>
      <div className="able-SetpointEditor-step">
        <StepKey up={false} disabled={disabled} atLimit={numeric <= min} onStep={decrease} />
        <Input id={id} ref={input} className="able-MachineInput" dir="ltr" disabled={disabled}
          inputMode={keypad ? 'none' : 'decimal'} value={draft} aria-invalid={invalid} aria-describedby={id + '-range'}
          onChange={e => setDraft(e.target.value.replace(',', '.'))}
          onKeyDown={e => {
            if (e.key === 'Enter') e.preventDefault();
            if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              adjust(e.key === 'ArrowUp' ? step : -step);
            }
          }} />
        <StepKey up disabled={disabled} atLimit={numeric >= max} onStep={increase} />
      </div>
      <span id={id + '-range'} className={cx('able-MachineNote', invalid && 'able-MachineFault')} role="status">
        {!invalid && (numeric === min || numeric === max)
          ? <><Icon name="info" /> At {numeric === min ? 'lower' : 'upper'} limit {numeric} {unit}</>
          : <>{invalid ? 'Enter a value from ' : 'Range '}{min} to {max} {unit}</>}
        <span className="able-visually-hidden">. Draft {draft || 'empty'} {unit}</span>
      </span>
      {keypad && <NumericKeypad keysOnly value={draft} onChange={setDraft} isDisabled={disabled} allowNegative={min < 0} />}
      <div className="able-SetpointEditor-actions" data-keypad={keypad || undefined}>
        <Button className="able-MachineKey" isDisabled={disabled} onPress={cancel}>Cancel</Button>
        <Button className="able-MachineKey" data-variant="solid" isDisabled={disabled || invalid || numeric === value}
          onPress={() => { input.current?.focus(); onConfirm(numeric); }}>Confirm</Button>
      </div>
    </div>
  );
}
