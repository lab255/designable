import type { ReactNode } from 'react';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import type { PanelProps } from '../shared';

export interface ProcedureStep { id: string; label: string; instruction?: string }
export interface ProcedureStepsProps extends PanelProps {
  label: string;
  steps: readonly ProcedureStep[];
  /** Zero-based active step. Use steps.length when complete. */
  current: number;
  /** Confirmation or feedback for the active step. */
  children?: ReactNode;
}

/** A sequential checklist driven by verified progress. Only the current step reveals its instruction and controls. */
export function ProcedureSteps({ label, steps, current, children, className, ...rest }: ProcedureStepsProps) {
  const active = steps[current];
  return (
    <div role="group" aria-label={label} {...rest} className={cx('able-ProcedureSteps able-MachinePanel', className)}>
      <div className="able-MachineRow">
        <span className="able-MachineLabel">{label}</span>
        <span role="status" className="able-MachineNote">
          {active ? <>Step {current + 1} of {steps.length}<span className="able-visually-hidden"> {active.label}. {active.instruction}</span></>
            : steps.length && current === steps.length ? <strong><Icon name="success" /> Complete</strong> : 'No active step'}
        </span>
      </div>
      <ol role="list">
        {steps.map(({ id, label, instruction }, i) => {
          const done = i < current && current <= steps.length;
          return (
            <li key={id} aria-current={i === current ? 'step' : undefined}>
              <span className="able-ProcedureSteps-index">{done ? <Icon name="check" label="Complete" /> : i + 1}</span>
              <div>
                <span>{label}</span>
                {i === current && <>
                  {instruction && <p className="able-MachineNote">{instruction}</p>}
                  {children}
                </>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
