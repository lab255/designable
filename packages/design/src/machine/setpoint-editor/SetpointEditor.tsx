'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useMachineNumbers } from '../useMachineNumbers';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Button, Input } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { clamp, type PanelProps } from '../shared';
import { NumericKeypad } from '../numeric-keypad/NumericKeypad';

export interface SetpointEditorProps extends PanelProps {
  strings?: Strings<'machineInput'>;
  /** Start with a draft when the editor mounts. */
  initialDraft?: number;
  /** Called when editing begins or ends, including unmount. */
  onEditingChange?: (editing: boolean) => void;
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

function StepKey({ label, up, disabled, atLimit, onStep }: {
  label: string; up: boolean; disabled?: boolean; atLimit: boolean; onStep: () => void;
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
    <Button className="able-MachineKey" aria-label={label} excludeFromTabOrder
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
 * Page Up and Down take ten steps. Home and End go to the limits.
 * Tab from a changed, valid draft goes straight to Confirm.
 * Steps stop at the limits. Typed values outside the limits require correction.
 * Only Confirm submits. Escape restores the controller value. */
export function SetpointEditor({ initialDraft, onEditingChange, label, unit, value, min, max, step = 1, keypad, isDisabled, onConfirm,
  onCancel, className, onKeyDown, strings, ...rest }: SetpointEditorProps) {
  const m = useMessages('machineInput', strings);
  const numbers = useMachineNumbers();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(String(initialDraft ?? value));
  const previous = useRef(value);
  const notify = useRef(onEditingChange);
  notify.current = onEditingChange;
  useEffect(() => {
    if (previous.current !== value) setDraft(String(value));
    previous.current = value;
  }, [value]);
  useEffect(() => {
    if (draft === String(value)) return;
    notify.current?.(true);
    return () => notify.current?.(false);
  }, [draft !== String(value)]);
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
          {changed ? <bdi dir="ltr">{m.change(numbers.display(value.toFixed(digits)), numbers.display(numeric.toFixed(digits)), unit)}</bdi>
            : m.current(numbers.display(value), unit)}
        </span>
      </div>
      <div className="able-SetpointEditor-step">
        <StepKey label={m.decrease} up={false} disabled={disabled} atLimit={numeric <= min} onStep={decrease} />
        <Input id={id} ref={input} className="able-MachineInput" dir="ltr" disabled={disabled}
          role="spinbutton" aria-valuemin={min} aria-valuemax={max} aria-valuenow={Number.isFinite(numeric) ? numeric : undefined}
          aria-valuetext={draft.trim() ? numbers.display(draft) + ' ' + unit : undefined} inputMode={keypad ? 'none' : 'decimal'} value={numbers.display(draft)} aria-invalid={invalid} aria-describedby={id + '-range'}
          onChange={e => setDraft(numbers.parse(e.target.value))}
          onKeyDown={e => {
            if (e.key === 'Enter') e.preventDefault();
            if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
            switch (e.key) {
              case 'ArrowUp': increase(); break;
              case 'ArrowDown': decrease(); break;
              case 'PageUp': adjust(10 * step); break;
              case 'PageDown': adjust(-10 * step); break;
              case 'Home': setDraft(String(min)); break;
              case 'End': setDraft(String(max)); break;
              default: return;
            }
            e.preventDefault();
          }} />
        <StepKey label={m.increase} up disabled={disabled} atLimit={numeric >= max} onStep={increase} />
      </div>
      <span id={id + '-range'} className={cx('able-MachineNote', invalid && 'able-MachineFault')} role="status">
        {!invalid && (numeric === min || numeric === max)
          ? <><Icon name="info" /> {(numeric === min ? m.lower : m.upper)(numbers.display(numeric), unit)}</>
          : (invalid ? m.invalid : m.range)(numbers.display(min), numbers.display(max), unit)}
        <span className="able-visually-hidden">. {m.draft(numbers.display(draft), unit)}</span>
      </span>
      <div className="able-SetpointEditor-actions" data-keypad={keypad || undefined}>
        <Button className="able-MachineKey" data-variant="solid" isDisabled={disabled || invalid || numeric === value}
          onPress={() => { input.current?.focus(); onConfirm(numeric); }}>{m.confirm}</Button>
        <Button className="able-MachineKey" isDisabled={disabled} onPress={cancel}>{m.cancel}</Button>
      </div>
      {keypad && <NumericKeypad strings={strings} keysOnly value={draft} onChange={setDraft} isDisabled={disabled} allowNegative={min < 0} />}
    </div>
  );
}
