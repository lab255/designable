'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useEffect, useState } from 'react';
import { Icon } from '../../react/icon/Icon';
import { Button, useLocale } from 'react-aria-components';
import { cx } from '../../react/shared';
import type { PanelProps } from '../shared';
import { useArming } from '../useArming';

export interface ArmedActionProps extends PanelProps {
  strings?: Strings<'armedAction'>;
  label: string;
  onAction: () => void;
  timeoutMs?: number;
  isDisabled?: boolean;
}

// Only the indicator ticks. The activation gate always checks the monotonic deadline.
function Countdown({ deadline, duration, format }: {
  deadline: number; duration: number; format: (seconds: number) => string;
}) {
  const [remaining, setRemaining] = useState(duration);
  useEffect(() => {
    const update = () => setRemaining(Math.max(0, deadline - performance.now()));
    update();
    const interval = window.setInterval(update, 100);
    return () => window.clearInterval(interval);
  }, [deadline]);
  return <div className="able-ArmedAction-countdown" aria-hidden="true">
    <span><span style={{ inlineSize: remaining / duration * 100 + '%' }} /></span>
    {format(Math.ceil(remaining / 1000))}
  </div>;
}

/** Arm, then move to a distinct action key. Escape, leaving the group and expiry all disarm.
 * Check machine permissives again when the request reaches the controller. */
export function ArmedAction({ label, onAction, timeoutMs = 5000, isDisabled = false,
  className, onBlur, onKeyDown, strings, ...rest }: ArmedActionProps) {
  const m = useMessages('armedAction', strings);
  const { locale } = useLocale();
  const { armed, expired, deadline, arm, cancel, act, primary, action } = useArming(label, timeoutMs, isDisabled);
  return (
    <div role="group" data-armed={armed || undefined} aria-label={label} {...rest} className={cx('able-ArmedAction', className)}
      onBlur={e => { onBlur?.(e); if (!e.currentTarget.contains(e.relatedTarget)) cancel(); }}
      onKeyDown={e => {
        onKeyDown?.(e);
        if (!e.defaultPrevented && armed && e.key === 'Escape') {
          e.stopPropagation();
          cancel();
          primary.current?.focus();
        }
      }}>
      <div className="able-ArmedAction-state">
        <span role="status" aria-atomic="true">
          <Icon name={armed ? 'shield' : expired ? 'clock' : 'lock'} />
          {armed ? <>{m.armed}<span className="able-visually-hidden"> {m.duration(timeoutMs / 1000, locale)}</span></>
            : expired ? m.expired : m.disarmed}
        </span>
        {armed && <Countdown deadline={deadline} duration={timeoutMs} format={seconds => m.countdown(seconds, locale)} />}
      </div>
      <div className="able-MachineRow">
        <Button ref={primary} className="able-MachineKey" data-variant={armed ? 'quiet' : 'outline'} isDisabled={isDisabled}
          aria-label={m.actionName(armed ? m.disarm : m.arm, label)} onPress={armed ? cancel : arm}>
          {armed ? m.disarm : m.arm}
        </Button>
        <Button ref={action} className="able-MachineKey" data-variant="solid" isDisabled={!armed}
          onPress={() => act(onAction)}><Icon name={armed ? 'play' : 'lock'} />{label}</Button>
      </div>
    </div>
  );
}
