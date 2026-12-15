'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** The deadline is checked again on activation, even if a suspended tab delayed the timer. */
export function useArming(label: string, timeoutMs: number, disabled: boolean) {
  const primary = useRef<HTMLButtonElement>(null);
  const action = useRef<HTMLButtonElement>(null);
  const [armed, setArmed] = useState(false);
  const [expired, setExpired] = useState(false);
  const deadline = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const cancel = useCallback(() => {
    window.clearTimeout(timer.current);
    deadline.current = 0;
    setExpired(false);
    if (action.current === document.activeElement) primary.current?.focus();
    setArmed(false);
  }, []);
  useEffect(() => {
    cancel();
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, [cancel, disabled, label, timeoutMs]);
  function arm() {
    if (disabled || !Number.isFinite(timeoutMs) || timeoutMs <= 0) return;
    deadline.current = performance.now() + timeoutMs;
    setExpired(false);
    timer.current = window.setTimeout(() => {
      cancel();
      setExpired(true);
    }, timeoutMs);
    setArmed(true);
  }
  function act(callback: () => void) {
    const ready = !disabled && armed && performance.now() < deadline.current;
    cancel();
    if (ready) callback();
  }
  return { expired, deadline: deadline.current, armed: armed && !disabled, arm, cancel, act, primary, action };
}
