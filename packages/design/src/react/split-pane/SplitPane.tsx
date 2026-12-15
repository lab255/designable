'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useEffect, useId, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { NumberField } from '../number-field/NumberField';
import { Popover, PopoverTrigger } from '../popover/Popover';
import { Button } from '../button/Button';
import { Icon } from '../icon/Icon';
import { cx } from '../shared';
export interface SplitPaneProps extends ComponentPropsWithRef<'div'> {
  strings?: Strings<'splitPane'>;
  label: string;
  primary: ReactNode;
  defaultSize?: number;
  storageKey?: string;
}
const clamp = (value: number) => Math.max(20, Math.min(80, value));
/** Resize the leading pane in percent with arrows, Home or End. Enter toggles it. Compact layouts stack the panes. */
export function SplitPane({
  label,
  primary,
  children,
  storageKey,
  defaultSize = 36,
  className,
  strings,
  ...rest
}: SplitPaneProps) {
  const m = useMessages('splitPane', strings);
  const [size, resize] = useState(clamp(defaultSize));
  const [hidden, collapse] = useState(false);
  const [ready, setReady] = useState<string>();
  const id = useId();
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!storageKey) return;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? 'null');
      if (Number.isFinite(saved?.size)) {
        resize(clamp(saved.size));
        collapse(saved.hidden === true);
      }
    } catch {}
    setReady(storageKey);
  }, [storageKey]);
  useEffect(() => {
    if (storageKey && ready === storageKey)
      try {
        localStorage.setItem(storageKey, JSON.stringify({ size, hidden }));
      } catch {}
  }, [ready, storageKey, size, hidden]);
  function rtl() {
    return getComputedStyle(track.current!).direction === 'rtl';
  }
  function move(x: number) {
    const box = track.current!.getBoundingClientRect();
    resize(clamp(Math.round(((rtl() ? box.right - x : x - box.left) / box.width) * 100)));
  }
  return (
    <div {...rest} className={cx('able-SplitPane', className)}>
      <div
        ref={track}
        className="able-SplitPane-track"
        data-collapsed={hidden || undefined}
        style={{ gridTemplateColumns: hidden ? 'auto minmax(0,1fr)' : size + '% auto minmax(0,1fr)' }}
      >
        <div id={id} hidden={hidden}>
          {primary}
        </div>
        <div className="able-SplitPane-tools">
          <Button
            size="small"
            iconOnly
            variant="ghost"
            aria-label={hidden ? m.show(label) : m.hide(label)}
            aria-expanded={!hidden}
            aria-controls={id}
            onPress={() => collapse(!hidden)}
          >
            <Icon name={hidden ? 'chevron-right' : 'chevron-left'} data-flip="" />
          </Button>
          {!hidden && (
            <div
              role="separator"
              tabIndex={0}
              aria-orientation="vertical"
              aria-label={label}
              aria-controls={id}
              aria-valuemin={20}
              aria-valuemax={80}
              aria-valuenow={size}
              aria-valuetext={size + '%'}
              onKeyDown={(e) => {
                const step = rtl() ? -2 : 2;
                switch (e.key) {
                  case 'ArrowLeft':
                    resize(clamp(size - step));
                    break;
                  case 'ArrowRight':
                    resize(clamp(size + step));
                    break;
                  case 'Home':
                    resize(20);
                    break;
                  case 'End':
                    resize(80);
                    break;
                  case 'Enter':
                    e.currentTarget.parentElement?.querySelector('button')?.focus();
                    collapse(true);
                    break;
                  default:
                    return;
                }
                e.preventDefault();
              }}
              onPointerDown={(e) => {
                if (e.button === 0) {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  move(e.clientX);
                }
              }}
              onPointerMove={(e) => {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e.clientX);
              }}
            />
          )}
          {!hidden && (
            <PopoverTrigger>
              <Button
                className="able-SplitPane-size"
                variant="ghost"
                size="small"
                iconOnly
                aria-label={m.resize(label)}
              >
                <Icon name="chevron-expand" />
              </Button>
              <Popover>
                <NumberField
                  style={{ padding: 'var(--able-space-md)' }}
                  label={m.width(label)}
                  minValue={20}
                  maxValue={80}
                  value={size}
                  onChange={(v) => {
                    if (Number.isFinite(v)) resize(clamp(v));
                  }}
                />
              </Popover>
            </PopoverTrigger>
          )}
        </div>
        <div>{children}</div>
      </div>
    </div>
  );
}
