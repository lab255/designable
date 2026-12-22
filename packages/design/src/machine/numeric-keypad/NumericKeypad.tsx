'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useMachineNumbers } from '../useMachineNumbers';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Button } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import type { PanelProps } from '../shared';

export interface NumericKeypadProps extends Omit<PanelProps, 'onChange'> {
  strings?: Strings<'machineInput'>;
  /** An editing buffer, including incomplete values like "-" and "1.". */
  value: string;
  onChange: (value: string) => void;
  allowNegative?: boolean;
  allowDecimal?: boolean;
  isDisabled?: boolean;
  maxLength?: number;
  /** Code layout is telephone-ordered and preserves leading zeroes. Tab and arrows both visit each key. */
  layout?: 'numeric' | 'code';
  /** Require this many digits to confirm a code. */
  codeLength?: number;
  onConfirmCode?: (code: string) => void;
  /** Hide the local display when editing a field such as SetpointEditor. */
  keysOnly?: boolean;
  label?: string;
  unit?: string;
  limits?: readonly [number, number];
  /** Expose a separate confirmation key. Only complete, in-range drafts can be confirmed. */
  onConfirm?: (value: number) => void;
}

const numberKeys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', 'Sign', '0', 'Decimal', 'Clear', 'Backspace'];

const codeKeys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Backspace'];

/** A touch keyboard for a numeric draft. Type digits directly or use arrows and Space.
 * Pass keysOnly to share the parent field and confirmation controls. */
export function NumericKeypad({ value, onChange, allowNegative = true, allowDecimal = true, maxLength = 15,
  layout = 'numeric', codeLength, onConfirmCode, keysOnly, label, unit, limits, onConfirm, isDisabled, className, onKeyDown, strings, ...rest }: NumericKeypadProps) {
  const m = useMessages('machineInput', strings);
  const numbers = useMachineNumbers();
  const code = layout === 'code';
  const keys = code ? codeKeys : numberKeys;
  const length = code ? codeLength ?? maxLength : maxLength;
  const numeric = /^-?(?:\d+\.?\d*|\.\d+)$/.test(value) ? Number(value) : NaN;
  const outside = !code && limits && (numeric < limits[0] || numeric > limits[1]);
  const noteId = useId();
  const range = !code && limits ? [numbers.display(limits[0]), numbers.display(limits[1]), unit] as const : undefined;
  const hint = code
    ? codeLength == null ? undefined : m.digits(value.length, codeLength, numbers.locale)
    : range && m.range(...range);
  const error = range && m.invalid(...range);
  const reading = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    // Keep the least significant digit in view as the draft grows.
    if (reading.current) reading.current.scrollLeft = reading.current.scrollWidth;
  }, [value]);
  const [focus, setFocus] = useState(0);
  const available = (key: string) => (key !== 'Sign' || (!code && allowNegative)) && (key !== 'Decimal' || (!code && allowDecimal));
  function enter(key: string) {
    if (isDisabled || !available(key)) return;
    let next = value;
    if (key === 'Clear') next = '';
    else if (key === 'Backspace') next = value.slice(0, -1);
    else if (key === 'Sign') next = value.startsWith('-') ? value.slice(1) : '-' + value;
    else if (key === 'Decimal') {
      if (!value.includes('.')) next += /^(?:-)?$/.test(value) ? '0.' : '.';
    } else next = code ? value + key : value.replace(/^(-?)0$/, '$1') + key;
    if (next !== value && (next.length <= length || next.length < value.length)) onChange(next);
  }
  return (
    <div role="group" data-layout={layout} aria-label={m.keypad} {...rest} className={cx('able-NumericKeypad', className)}>
      {!keysOnly && <>
        <div className="able-NumericKeypad-header">
          {label && <span className="able-MachineLabel">{label}</span>}
          <span className={cx('able-MachineNote', outside && 'able-MachineFault')}>
            <span id={noteId} aria-live="polite" aria-atomic="true">{outside ? error : hint}</span>
            {range && <span aria-hidden="true">{outside ? hint : error}</span>}
          </span>
        </div>
        <div className="able-NumericKeypad-display" data-invalid={outside || undefined}>
          <output aria-label={label} aria-describedby={noteId} dir="ltr">
            <bdi dir="ltr" ref={reading}>{numbers.display(value) || '—'}</bdi> {!code && unit && <span>{unit}</span>}
          </output>
        </div>
      </>}
      <div className="able-NumericKeypad-grid" dir="ltr"
      onKeyDown={event => {
        onKeyDown?.(event);
        if (isDisabled || event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey) return;
        const key = numbers.parse(event.key);
        const step = ({ ArrowUp: -3, ArrowDown: 3, ArrowRight: 1, ArrowLeft: -1 } as Record<string, number>)[key];
        if (step) {
          event.preventDefault();
          const buttons = event.currentTarget.querySelectorAll('button');
          let i = focus + step;
          if (!code && i === keys.length && key === 'ArrowDown') i--;
          while (buttons[i]?.disabled) i += step;
          buttons[i]?.focus();
        } else if (/^[0-9.,-]$|^(Backspace|Delete)$/.test(key)) {
          event.preventDefault();
          enter(key === '-' ? 'Sign' : key === 'Delete' ? 'Clear' : /[.,]/.test(key) ? 'Decimal' : key);
        }
      }}>
      {keys.map((key, i) =>
        <Button key={key} className="able-MachineKey" data-key={key} isDisabled={isDisabled || !available(key)}
          excludeFromTabOrder={!code && i !== (keys[focus] && available(keys[focus]) ? focus : 0)} onFocus={() => setFocus(i)}
          onPress={() => enter(key)} aria-label={key === 'Sign' ? m.sign : key === 'Decimal' ? m.decimal :
            key === 'Backspace' ? (code ? m.backspace : m.deleteDigit) : undefined}>
          {key === 'Sign' ? '±' : key === 'Decimal' ? numbers.decimal : key === 'Clear' ? m.clear :
            key === 'Backspace' ? <><Icon name="arrow-left" />{!code && m.delete}</> : numbers.display(key)}
        </Button>)}
      </div>
      {!keysOnly && code && onConfirmCode && <Button className="able-MachineKey" data-variant="solid"
        isDisabled={isDisabled || !/^\d+$/.test(value) || (codeLength != null && value.length !== codeLength)}
        onPress={() => onConfirmCode(value)}>{m.confirm}</Button>}
      {!keysOnly && !code && onConfirm && <Button className="able-MachineKey" data-variant="solid"
        isDisabled={isDisabled || !Number.isFinite(numeric) || outside} onPress={() => onConfirm(numeric)}>{m.confirm}</Button>}
    </div>
  );
}
