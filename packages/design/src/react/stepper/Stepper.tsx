'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useEffect, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Icon } from '../icon/Icon';
import { Button } from '../button/Button';
import { Inline, Stack } from '../layout/Layout';
import { cx } from '../shared';
export interface StepperProps extends ComponentPropsWithRef<'ol'> {
  strings?: Strings<'stepper'>;
  steps: readonly { label: string; optional?: boolean; error?: string; complete?: boolean }[];
  /** Zero-based index. */
  current: number;
  orientation?: 'horizontal' | 'vertical';
}
/** Ordered progress. Error text takes precedence over a completion mark. */
export function Stepper({
  steps,
  current,
  orientation = 'horizontal',
  className,
  strings,
  ...rest
}: StepperProps) {
  const m = useMessages('stepper', strings);
  return (
    <ol role="list" {...rest} className={cx('able-Stepper', className)} data-orientation={orientation}>
      {steps.map(({ label, error, optional, complete }, i) => (
        <li key={label} aria-current={current === i ? 'step' : undefined} data-error={error || undefined}>
          <span className="able-Stepper-index">
            {error ? (
              <Icon name="danger" label={m.error} />
            ) : complete ? (
              <Icon name="check" label={m.complete} />
            ) : (
              i + 1
            )}
          </span>
          <Stack gap="xxs">
            <strong>{label}</strong>
            {optional && <span>{m.optional}</span>}
            {error && <span>{error}</span>}
          </Stack>
        </li>
      ))}
    </ol>
  );
}
export interface WizardProps
  extends ComponentPropsWithRef<'div'>, Pick<StepperProps, 'current' | 'orientation' | 'steps'> {
  strings?: Strings<'stepper'>;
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
  finishLabel,
  isPending,
  children,
  className,
  strings,
  ...rest
}: WizardProps) {
  const m = useMessages('stepper', strings);
  const panel = useRef<HTMLDivElement>(null);
  const last = useRef(current);
  useEffect(() => {
    if (last.current !== current) panel.current?.focus();
    last.current = current;
  }, [current]);
  return (
    <div {...rest} className={cx('able-Wizard', className)} data-orientation={orientation}>
      <Stepper strings={strings} steps={steps} current={current} orientation={orientation} />
      <Stack gap="lg">
        <div role="group" aria-label={steps[current]?.label} ref={panel} tabIndex={-1}>
          {children}
        </div>
        <Inline>
          <Button isDisabled={!current || isPending} onPress={onBack}>
            {m.back}
          </Button>
          <Button variant="solid" isPending={isPending} onPress={onContinue}>
            {current === steps.length - 1 ? (finishLabel ?? m.finish) : m.continue}
          </Button>
        </Inline>
      </Stack>
    </div>
  );
}
