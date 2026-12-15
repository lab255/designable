'use client';

import { useEffect, useState } from 'react';
import { Icon } from '../../react/icon/Icon';
import { Button } from 'react-aria-components';
import { cx } from '../../react/shared';
import type { PanelProps } from '../shared';
import { useArming } from '../useArming';

export interface ArmedActionProps extends PanelProps {
  label: string;
  onAction: () => void;
  timeoutMs?: number;
  isDisabled?: boolean;
}

// Only the indicator ticks. The activation gate always checks the monotonic deadline.
function Countdown({ deadline, duration }: { deadline: number; duration: number }) {
  const [remaining, setRemaining] = useState(duration);
  useEffect(() => {
    const update = () => setRemaining(Math.max(0, deadline - performance.now()));
    update();
    const interval = window.setInterval(update, 100);
    return () => window.clearInterval(interval);
  }, [deadline]);
  return <div className="able-ArmedAction-countdown" aria-hidden="true">
    <span><span style={{ inlineSize: remaining / duration * 100 + '%' }} /></span>
    {Math.ceil(remaining / 1000)} s
  </div>;
}

/** Arm, then move to a distinct action key. Escape, leaving the group and expiry all disarm.
 * Check machine permissives again when the request reaches the controller. */
export function ArmedAction({ label, onAction, timeoutMs = 5000, isDisabled = false,
  className, onBlur, onKeyDown, ...rest }: ArmedActionProps) {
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
          {armed ? <>Armed<span className="able-visually-hidden"> for {timeoutMs / 1000} seconds. Escape to cancel.</span></>
            : expired ? 'Expired · Disarmed' : 'Disarmed'}
        </span>
        {armed && <Countdown deadline={deadline} duration={timeoutMs} />}
      </div>
      <div className="able-MachineRow">
        <Button ref={primary} className="able-MachineKey" data-variant={armed ? 'quiet' : 'outline'} isDisabled={isDisabled}
          aria-label={(armed ? 'Disarm ' : 'Arm ') + label} onPress={armed ? cancel : arm}>
          {armed ? 'Disarm' : 'Arm'}
        </Button>
        <Button ref={action} className="able-MachineKey" data-variant="solid" isDisabled={!armed}
          onPress={() => act(onAction)}><Icon name={armed ? 'play' : 'lock'} />{label}</Button>
      </div>
    </div>
  );
}
