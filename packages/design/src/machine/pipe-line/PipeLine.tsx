'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useLocale } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import type { PanelProps } from '../shared';

export interface PipeLineProps extends PanelProps {
  strings?: Strings<'pipeLine'>;
  label: string;
  flow: 'forward' | 'reverse' | 'stopped' | 'unknown';
  orientation?: 'horizontal' | 'vertical';
}

/** A static flow link for mimic diagrams. Forward is inline-end or down. */
export function PipeLine({ flow, label, orientation = 'horizontal', className, strings, ...rest }: PipeLineProps) {
  const m = useMessages('pipeLine', strings);
  const { locale } = useLocale();
  return (
    <div role="img" aria-label={m.description(label, m[flow], locale)} {...rest} className={cx('able-PipeLine', className)}
      data-flow={flow} data-orientation={orientation}>
      <div className="able-PipeLine-run">
        <Icon name={flow === 'stopped' ? 'close' : flow === 'unknown' ? 'warning' : 'arrow-right'} />
      </div>
      <span className="able-MachineNote">{label} · {m[flow]}</span>
    </div>
  );
}
