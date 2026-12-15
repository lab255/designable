import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { title, type PanelProps } from '../shared';

export interface PipeLineProps extends PanelProps {
  label: string;
  flow: 'forward' | 'reverse' | 'stopped' | 'unknown';
  orientation?: 'horizontal' | 'vertical';
}

/** A static flow link for mimic diagrams. Forward is inline-end or down. */
export function PipeLine({ flow, label, orientation = 'horizontal', className, ...rest }: PipeLineProps) {
  return (
    <div role="img" aria-label={label + ', ' + flow} {...rest} className={cx('able-PipeLine', className)}
      data-flow={flow} data-orientation={orientation}>
      <div className="able-PipeLine-run">
        <Icon name={flow === 'stopped' ? 'close' : flow === 'unknown' ? 'warning' : 'arrow-right'} />
      </div>
      <span className="able-MachineNote">{label} · {title(flow)}</span>
    </div>
  );
}
