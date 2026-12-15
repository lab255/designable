'use client';
import { useEffect, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Icon } from '../icon/Icon';
import { Button } from '../button/Button';
import { Inline, Stack } from '../layout/Layout';
import { cx } from '../shared';
export interface StepperProps extends ComponentPropsWithRef<'ol'> {
  steps: readonly { label: string; optional?: boolean; error?: string; complete?: boolean }[];
  /** Zero-based index. */
  current: number;
  orientation?: 'horizontal' | 'vertical';
}
/** Ordered progress. Error text takes precedence over a completion mark. */
export function Stepper({ steps, current, orientation = 'horizontal', className, ...rest }: StepperProps) {
  return (
    <ol role="list" {...rest} className={cx('able-Stepper', className)} data-orientation={orientation}>
      {steps.map(({ label, error, optional, complete }, i) => (
        <li key={label} aria-current={current === i ? 'step' : undefined} data-error={error || undefined}>
          <span className="able-Stepper-index">
            {error ? (
              <Icon name="danger" label="Error" />
            ) : complete ? (
              <Icon name="check" label="Complete" />
            ) : (
              i + 1
            )}
          </span>
          <Stack gap="xxs">
            <strong>{label}</strong>
            {optional && <span>Optional</span>}
            {error && <span>{error}</span>}
          </Stack>
        </li>
      ))}
    </ol>
  );
}
export interface WizardProps
  extends ComponentPropsWithRef<'div'>, Pick<StepperProps, 'current' | 'orientation' | 'steps'> {
  onBack: () => void;
  onContinue: () => void;
  finishLabel?: string;
  isPending?: boolean;
  children: ReactNode;
}
/** Controlled step frame. Validate before advancing current. Focus follows the new decision. */
export function Wizard({
  steps,
  current,
  orientation,
  onBack,
  onContinue,
  finishLabel = 'Finish',
  isPending,
  children,
  className,
  ...rest
}: WizardProps) {
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef(current);
  useEffect(() => {
    if (last.current !== current) panel.current?.focus();
    last.current = current;
  }, [current]);
  return (
    <div {...rest} className={cx('able-Wizard', className)} data-orientation={orientation}>
      <Stepper steps={steps} current={current} orientation={orientation} />
      <Stack gap="lg">
        <div role="group" aria-label={steps[current]?.label} ref={panel} tabIndex={-1}>
          {children}
        </div>
        <Inline>
          <Button isDisabled={!current || isPending} onPress={onBack}>
            Back
          </Button>
          <Button variant="solid" isPending={isPending} onPress={onContinue}>
            {current === steps.length - 1 ? finishLabel : 'Continue'}
          </Button>
        </Inline>
      </Stack>
    </div>
  );
}
