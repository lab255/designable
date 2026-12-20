'use client';

import type { ComponentPropsWithRef } from 'react';
import { useLocale } from 'react-aria-components';
import { Button, cx, Disclosure, Icon, Spinner, useKit, useMessages, type Strings } from '../../react';
import type { AgentRun } from '../core/types';

export interface AgentStep {
  id: string;
  label: string;
  detail?: string;
  status: 'planned' | 'running' | 'done' | 'skipped' | 'waiting' | 'failed' | 'stopped';
  durationMs?: number;
}

export interface AgentStepsProps extends ComponentPropsWithRef<'div'> {
  steps: readonly AgentStep[];
  status?: AgentRun['status'];
  onRetry?(id: string): void;
  strings?: Strings<'agentThread'>;
}

/** A quiet ordered history. Supply onRetry only if the adapter can resume from a failed step. */
export function AgentSteps({ steps, status, strings, onRetry, className, ...rest }: AgentStepsProps) {
  const m = useMessages('agentThread', strings);
  const { locale } = useLocale();
  const machine = useKit().purpose === 'machine';
  const seconds = new Intl.NumberFormat(locale, { style: 'unit', unit: 'second', maximumFractionDigits: 1 });
  const duration = steps.every(step => step.durationMs != null) ?
    seconds.format(steps.reduce((sum, step) => sum + step.durationMs!, 0) / 1000) : undefined;
  const failed = status === 'failed' || steps.some(s => s.status === 'failed');
  const ended = status ? ['stopped', 'failed', 'done', 'waiting'].includes(status) :
    !steps.some(step => step.status === 'running' || step.status === 'planned');
  const title = [m.steps(steps.length, locale), duration, failed ? m.stepFailed : status === 'stopped' ? m.stopped : ''].filter(Boolean).join(' · ');
  if (!steps.length) return null;
  const list = <ol role="list">
    {steps.map((step, index) => {
      const state = ended && step.status === 'running' ? failed ? 'failed' : 'stopped' : step.status;
      return <li key={step.id} data-state={state}>
        <span className="able-AgentSteps-symbol" aria-hidden="true">
          {state === 'running' ? <Spinner aria-label={m.running} /> : state === 'planned' ? <span /> :
            <Icon size="small" name={state === 'done' ? 'check' : state === 'failed' ? 'danger' :
              state === 'waiting' ? 'sparkle' : state === 'stopped' ? 'stop' : 'remove'} />}
        </span>
        <div><span aria-hidden="true" className="able-AgentSteps-index">{(index + 1).toLocaleString(locale)}</span>
          <span className="able-AgentSteps-label">{step.label}</span>
          <span className="able-visually-hidden"> {state === 'failed' ? m.stepFailed : m[state]}</span>
          {step.detail && <div>{step.detail}</div>}
          {state === 'failed' && onRetry && <Button variant="link" size="small" onPress={() => onRetry(step.id)}>{m.retry}</Button>}
        </div>
        {step.durationMs != null && <span>{seconds.format(step.durationMs / 1000)}</span>}
      </li>;
    })}
  </ol>;
  return <div {...rest} className={cx('able-AgentSteps', className)}>
    {machine || ended ? <Disclosure title={machine ? m.how : title} chevronPosition="start">{list}</Disclosure> : list}
  </div>;
}
