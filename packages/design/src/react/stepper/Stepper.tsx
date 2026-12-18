'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useEffect, useRef, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Icon } from '../icon/Icon';
import { Button } from '../button/Button';
import { Inline, Stack } from '../layout/Layout';
import { Button as AriaButton } from 'react-aria-components';
import { cx } from '../shared';
export interface StepperProps extends ComponentPropsWithRef<'ol'> {
  strings?: Strings<'stepper'>;
  steps: readonly { label: string; error?: string; complete?: boolean }[];
  /** Zero-based index. */
  current: number;
  orientation?: 'horizontal' | 'vertical';
  /**
   * Underline the current step. On by default. Every step reserves the line, so
   * moving on never shifts the steps. With `false` no step draws a line of any
   * kind, including the link underline on steps you can go back to.
   */
  underline?: boolean;
  /**
   * Called with a step's index when someone chooses it. When given, completed
   * steps, steps before the current one and the current one itself become
   * buttons, so people can go back (pressing the current step does nothing).
   * Later, unfinished steps stay text: reaching them is Continue's job.
   */
  onStepChange?: (index: number) => void;
  /** Vertical steppers only: a line from the first step to the last, threading through each step's number. */
  connector?: 'none' | 'line';
  /** With a connector: `progress` (default) fills the line in the accent up to the current step; `none` keeps it grey. */
  connectorFill?: 'progress' | 'none';
}
/**
 * Ordered progress through a task. Error text takes precedence over a completion mark.
 * The current step carries `aria-current="step"`. With `onStepChange`, steps
 * already visited are buttons, reached with Tab and pressed with Enter or Space.
 */
export function Stepper({
  steps,
  current,
  orientation = 'horizontal',
  underline = true,
  onStepChange,
  connector = 'none',
  connectorFill = 'progress',
  className,
  strings,
  ...rest
}: StepperProps) {
  const m = useMessages('stepper', strings);
  return (
    <ol
      role="list"
      {...rest}
      className={cx('able-Stepper', className)}
      data-orientation={orientation}
      data-underline={underline || undefined}
      data-connector={orientation === 'vertical' && connector === 'line' ? connectorFill : undefined}
    >
      {steps.map(({ label, error, complete }, i) => {
        const body = (
          <>
            <span className="able-Stepper-index">
              {error ? (
                <Icon name="exclamation" label={m.error} />
              ) : complete ? (
                <Icon name="check" label={m.complete} />
              ) : (
                i + 1
              )}
            </span>
            <span className="able-Stepper-text">
              <strong className="able-Stepper-label">{label}</strong>
              {error && <span className="able-Stepper-error">{error}</span>}
            </span>
          </>
        );
        // The current step stays a button (pressing it does nothing), so focus
        // is not lost when a press makes the step current.
        const visited = !!onStepChange && (complete || i <= current);
        return (
          <li
            key={label}
            aria-current={current === i ? 'step' : undefined}
            data-error={error || undefined}
            data-passed={i < current || undefined}
          >
            {visited ? (
              <AriaButton className="able-Stepper-step" onPress={() => i !== current && onStepChange(i)}>
                {body}
              </AriaButton>
            ) : (
              <span className="able-Stepper-step">{body}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
export interface WizardProps
  extends ComponentPropsWithRef<'div'>,
    Pick<
      StepperProps,
      'current' | 'orientation' | 'steps' | 'underline' | 'onStepChange' | 'connector' | 'connectorFill'
    > {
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
  underline,
  onStepChange,
  connector,
  connectorFill,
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
      <Stepper
        strings={strings}
        steps={steps}
        current={current}
        orientation={orientation}
        underline={underline}
        onStepChange={isPending ? undefined : onStepChange}
        connector={connector}
        connectorFill={connectorFill}
      />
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
