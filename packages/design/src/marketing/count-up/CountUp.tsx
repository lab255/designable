'use client';

import { useEffect, useMemo, useRef, type ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { cx } from '../../react/shared';
import { readNumber, useReveal } from '../motion/driver';
import { useMergedRef } from '../shared';

export interface CountUpProps extends Omit<ComponentPropsWithRef<'span'>, 'children' | 'prefix'> {
  /** The number to arrive at. This is what is rendered on the server and read by assistive technology. */
  value: number;
  /** Where the count starts. */
  from?: number;
  /** How to format the number. Defaults to the value's own decimal places, grouped for the locale. */
  format?: Intl.NumberFormatOptions;
  /** Text before the number, such as a currency sign. */
  prefix?: string;
  /** Text after the number, such as a unit. */
  suffix?: string;
}

function decimals(value: number): number {
  const text = String(value);
  const point = text.indexOf('.');
  return point < 0 || text.includes('e') ? 0 : Math.min(6, text.length - point - 1);
}

/** A suffix set apart by a space is a unit, and a unit can be set smaller than its figure. */
function Unit({ children }: { children: string }) {
  return /^\s/.test(children) ? <span className="able-CountUp-unit">{children}</span> : children;
}

/** The count is a few beats of the kit's long duration: quicker in a calmer kit. */
function countTime(el: HTMLElement): number {
  return (readNumber(el, '--able-duration-long') || 0) * 4 * (readNumber(el, '--able-expression') || 0) + 50;
}

/**
 * A figure that counts up to its value the first time it is scrolled into
 * view. The final value is always in the page: it is what is rendered
 * without JavaScript, what a screen reader reads, and what reserves the
 * space, so the count never shifts the layout. Figures are tabular while
 * they move. No count in still kits or under reduced motion.
 */
export function CountUp({ value, from = 0, format, prefix = '', suffix = '', className, ref, ...rest }: CountUpProps) {
  const own = useRef<HTMLSpanElement>(null);
  const ticker = useRef<HTMLSpanElement>(null);
  const { locale } = useLocale();
  const key = format ? JSON.stringify(format) : '';
  const formatter = useMemo(() => {
    const places = decimals(value);
    return new Intl.NumberFormat(locale, format ?? { minimumFractionDigits: places, maximumFractionDigits: places });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale, key, value]);
  const state = useReveal(own, { settle: countTime });

  useEffect(() => {
    const node = ticker.current;
    const root = own.current;
    if (!node || !root || state !== 'shown') return;
    const duration = Math.max(1, countTime(root) - 50);
    const began = performance.now();
    let frame = requestAnimationFrame(function tick(now: number) {
      const t = Math.min(1, (now - began) / duration);
      // Decelerate: most of the distance early, the last digits slowly enough to read.
      const eased = 1 - (1 - t) ** 4;
      node.textContent = prefix + formatter.format(from + (value - from) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [state, formatter, from, value, prefix]);

  return (
    <span {...rest} ref={useMergedRef(own, ref)} className={cx('able-CountUp', className)} data-counting={state === 'rest' ? undefined : ''}>
      <span className="able-CountUp-value" dir="auto">{prefix + formatter.format(value)}<Unit>{suffix}</Unit></span>
      {state !== 'rest' && (
        <span className="able-CountUp-ticker" dir="auto" aria-hidden="true"><span ref={ticker}>{prefix + formatter.format(from)}</span><Unit>{suffix}</Unit></span>
      )}
    </span>
  );
}
