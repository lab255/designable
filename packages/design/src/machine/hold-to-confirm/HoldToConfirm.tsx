'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Icon } from '../../react/icon/Icon';
import { Button, useLocale } from 'react-aria-components';
import { cx } from '../../react/shared';
import type { PanelProps } from '../shared';
import { useArming } from '../useArming';

export interface HoldToConfirmProps extends PanelProps {
  strings?: Strings<'holdToConfirm'>;
  label: string;
  onConfirm: () => void;
  /** Minimum continuous press in milliseconds. */
  holdMs?: number;
  isDisabled?: boolean;
  /** Give a kiosk's single guarded command a solid face. */
  variant?: 'outline' | 'solid';
}

/** Hold with a pointer, Space or Enter until full, then release. A short keyboard or
 * assistive activation offers a separate confirmation key for users who cannot sustain a press. */
export function HoldToConfirm({ label, onConfirm, holdMs = 1500, variant = 'outline', isDisabled, className,
  onKeyDown, onBlur, strings, ...rest }: HoldToConfirmProps) {
  const m = useMessages('holdToConfirm', strings);
  const { locale } = useLocale();
  const disabled = !!isDisabled || !Number.isFinite(holdMs) || holdMs <= 0;
  const id = useId();
  const started = useRef<number | null>(null);
  const release = useRef<'cancelled' | 'short' | 'complete'>('cancelled');
  const frame = useRef(0);
  const [progress, setProgress] = useState(0);
  const confirmationSeconds = 10;
  const { armed, arm, cancel, act, primary, action } = useArming(label, confirmationSeconds * 1000, disabled);
  const abort = useCallback(() => {
    cancelAnimationFrame(frame.current);
    started.current = null;
    release.current = 'cancelled';
    setProgress(0);
  }, []);
  useEffect(() => {
    abort();
    window.addEventListener('blur', abort);
    document.addEventListener('visibilitychange', abort);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener('blur', abort);
      document.removeEventListener('visibilitychange', abort);
    };
  }, [abort, disabled, label, holdMs]);
  function start() {
    abort();
    started.current = performance.now();
    function tick() {
      if (started.current == null) return;
      const fraction = Math.min(1, (performance.now() - started.current) / holdMs);
      setProgress(Math.floor(fraction * 100));
      if (fraction < 1) frame.current = requestAnimationFrame(tick);
    }
    tick();
  }
  return (
    <div role="group" aria-label={label} {...rest} className={cx('able-HoldToConfirm', className)}
      onBlur={e => { onBlur?.(e); abort(); if (!e.currentTarget.contains(e.relatedTarget)) cancel(); }}
      onKeyDown={e => {
        onKeyDown?.(e);
        if (e.key === 'Escape' && !e.defaultPrevented && (armed || started.current != null)) {
          e.stopPropagation();
          abort();
          cancel();
          primary.current?.focus();
        }
      }}>
      <Button className="able-MachineKey" data-variant={variant === 'solid' && !armed ? 'solid' : 'guarded'} ref={primary} aria-describedby={id} isDisabled={disabled}
        onPressStart={() => { if (!armed) start(); }}
        onPressEnd={() => {
          if (started.current == null) return;
          const complete = performance.now() - started.current >= holdMs;
          abort();
          release.current = complete ? 'complete' : 'short';
        }}
        onPress={e => {
          const outcome = release.current;
          abort();
          if (armed) cancel();
          else if (outcome === 'complete') onConfirm();
          else if (outcome === 'short' && (e.pointerType === 'keyboard' || e.pointerType === 'virtual')) arm();
        }}>
        <svg className="able-HoldToConfirm-ring" viewBox="0 0 32 32" aria-hidden="true">
          <circle cx="16" cy="16" r="14" pathLength="100" />
          <circle cx="16" cy="16" r="14" pathLength="100" strokeDasharray={progress + ' 100'} />
          <path d="M16 8l6 2.5V15q0 6-6 9-6-3-6-9v-4.5Z" />
        </svg>
        {armed ? m.cancel : m.hold(label)}
      </Button>
      {armed && <Button ref={action} className="able-MachineKey" data-variant="solid"
        onPress={() => act(onConfirm)}>{m.confirm(label)}</Button>}
      <span id={id} role="status" className="able-MachineNote">
        {armed ? m.armed(confirmationSeconds, locale) : progress === 100 ? m.release
          : <>{m.duration(holdMs / 1000, locale)}<span className="able-HoldToConfirm-hint"> · {m.keyboard}</span></>}
      </span>
    </div>
  );
}
