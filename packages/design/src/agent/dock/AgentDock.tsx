'use client';

import { useContext, useEffect, useLayoutEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button, cx, Icon, Spinner, TextMorph, useMessages, type Strings } from '../../react';
import { useMergedRef } from '../../react/useMergedRef';
import { AgentCallGroup, RequestedCall } from '../call/AgentCallGroup';
import { active, byRisk, progress, requests } from '../call/requests';
import { useAgent } from '../core/AgentProvider';
import { MachineHandoff } from '../machine/MachineHandoff';
import { AgentPreview } from '../preview/AgentPreview';
import { AgentQuestion } from '../question/AgentQuestion';
import { NextRequest } from './RequestHeading';
import { useAnnouncements } from './useAnnouncements';

export interface AgentDockProps extends ComponentPropsWithRef<'div'> {
  status?: ReactNode;
  strings?: Strings<'agentDock'>;
  /** Prefer the requests of the conversation being viewed. */
  sessionId?: string;
}

export function StatusLine({ strings, compact }: { strings?: Strings<'agentDock'>; compact?: boolean }) {
  const state = useAgent();
  const { status, session, store, offline, pause, resume, mode, stop } = state;
  const m = useMessages('agentDock', strings);
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    setIdle(false);
    if (status !== 'done') return;
    const timer = setTimeout(() => setIdle(true), 3000);
    return () => clearTimeout(timer);
  }, [status]);
  const first = requests(state)[0]?.[0];
  const working = active(status);
  const paused = status === 'paused';
  const count = progress(state, m, store.locale);
  const limit = (store.options.policy?.auto?.maxCalls ?? 50).toLocaleString(store.locale);
  const last = state.messages.findLast(msg => msg.runId === session.runId);
  const label = offline ? m.offline : first ? first.executes === 'app' && first.tool === 'ask_user' ? m.question :
    first.executes === 'app' && (first.tool === 'present_options' || first.previewOnly) ? m.preview : m.waiting :
    status === 'idle' || status === 'done' && idle ? '' : status === 'working' ? (session.resumes ?? 0) >= 3 ? m.still :
    last?.note ? last.text : m.working : m[status];
  return <div className="able-AgentDock-line" data-state={status}>
    <span aria-hidden className="able-AgentDock-symbol">{working && !paused && !first && !offline ? <Spinner aria-label={label} /> :
      label && <Icon size="small" name={offline ? 'offline' : paused ? 'pause' : first ? 'question' :
        status === 'failed' ? 'danger' : status === 'stopped' ? 'stop' : 'check'} />}</span>
    <TextMorph className="able-AgentDock-label" title={label} reserve={[m.thinking, m.working, m.waiting, m.question, m.done, m.stopped, m.paused, m.offline]}>{label}</TextMorph>
    {mode === 'auto' && working && <TextMorph className="able-AgentDock-count" reserve={[m.progress(limit, limit)]}>{count}</TextMorph>}
    {working && (mode === 'auto' || paused) && <Button variant="ghost" size="small" onPress={paused ? resume : pause}>
      <TextMorph reserve={[m.resume, m.pause]}>{paused ? m.resume : m.pause}</TextMorph>
    </Button>}
    {compact && working && <Button variant="ghost" size="small" onPress={stop}>{m.stop}</Button>}
  </div>;
}

/** A permanent status line with one review over the foot of the conversation. */
export function AgentDock({ status, strings, sessionId, ref, className, ...rest }: AgentDockProps) {
  const state = useAgent();
  const { store, name, calls } = state;
  const live = useAnnouncements(strings);
  const m = useMessages('agentDock', strings);
  const groups = requests(state, store.options.purpose === 'machine');
  const requested = useContext(RequestedCall);
  const batch = groups.find(g => g.some(c => c.id === requested?.id)) ??
    groups.find(g => g[0]?.sessionId === sessionId) ?? groups[0];
  const first = batch?.[0];
  const root = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const focus = useRef(false);
  const last = useRef<string>(undefined);
  const key = first && (store.options.purpose === 'machine' || first.tool === 'ask_user' ||
    first.tool === 'present_options' || first.status !== 'awaiting'
    ? 'call:' + first.id : 'turn:' + first.turnId);
  useLayoutEffect(() => {
    const dock = root.current!;
    const host = dock.parentElement;
    const request = panel.current;
    if (!request || !host || !key) return;
    request.scrollTop = 0;
    const thread = host.querySelector<HTMLElement>('.able-AgentThread');
    // Reserve the taller limit only for a machine review with a reason field.
    // Other requests leave a larger strip of the thread and its focus ring in view.
    const hasReason = store.options.purpose === 'machine' && request.querySelector('.able-AgentCallGroup-reason');
    const fraction = hasReason ? 0.92 : 0.8;
    let width: number | undefined;
    const resize = () => {
      if (thread) {
        dock.style.setProperty('--able-_limit', Math.min(thread.clientHeight * fraction, host.clientHeight / 2) + 'px');
      }
      // A review may gain an error, editor or progress row. Keep its top
      // edge fixed and let the panel scroll until a new request or reflow.
      if (width != null && width !== request.clientWidth) lock();
      const height = request.getBoundingClientRect().height;
      dock.style.setProperty('--able-_request-height', height + 'px');
      if (thread) {
        const size = parseFloat(getComputedStyle(thread).fontSize);
        thread.style.setProperty('--able-_request', height / size + 'em');
      }
      const heading = request.querySelector<HTMLElement>('.able-AgentDock-heading');
      const actions = request.querySelector<HTMLElement>('.able-AgentDock-actions');
      request.style.setProperty('--able-_heading', (heading?.offsetHeight ?? 0) + 'px');
      request.style.setProperty('--able-_actions', (actions?.offsetHeight ?? 0) + 'px');
      // In a short pane leave room to scroll a field between the two sticky edges.
      request.toggleAttribute('data-short', request.clientHeight < (heading?.offsetHeight ?? 0) +
        (actions?.offsetHeight ?? 0) + parseFloat(getComputedStyle(request).fontSize) * 3);
    };
    const lock = () => {
      request.style.removeProperty('block-size');
      width = request.clientWidth;
      const style = getComputedStyle(request);
      request.style.blockSize = parseFloat(style.blockSize) / parseFloat(style.fontSize) + 'em';
    };
    resize();
    // Parallel calls are dispatched in successive microtasks. Lock the
    // complete group just before first paint, not the first row on its own.
    const frame = requestAnimationFrame(lock);
    const observer = new ResizeObserver(resize);
    observer.observe(request);
    if (request.firstElementChild) observer.observe(request.firstElementChild);
    observer.observe(host);
    if (thread) observer.observe(thread);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      thread?.style.removeProperty('--able-_request');
      request.style.removeProperty('block-size');
    };
  }, [key, sessionId, store]);
  useLayoutEffect(() => {
    const dock = root.current!;
    const previous = last.current;
    last.current = first?.id;
    if (!previous || (!focus.current && document.activeElement !== dock)) return;
    // A batch can pass through several running records before the outcome replaces it.
    const prior = store.call(previous);
    if (first && first.turnId === prior?.turnId && prior.status === 'running') return;
    function move() {
      const active = document.activeElement;
      if (!dock.isConnected || (active !== dock && active !== document.body && !active?.closest('.able-AgentDock-leaving'))) return;
      const lines = Array.from(dock.parentElement?.querySelectorAll<HTMLElement>('[data-agent-outcome]') ?? []);
      const result = lines.find(el => store.call(el.dataset.agentOutcome!)?.turnId === prior?.turnId);
      const next = !panel.current || panel.current.inert ? null :
        Array.from(panel.current.querySelectorAll<HTMLElement>('[data-agent-row]')).find(el => el.dataset.agentRow === first?.id) ??
          panel.current.querySelector<HTMLElement>('h3');
      (next ?? result ?? dock).focus();
      focus.current = !!next;
    }
    move();
    requestAnimationFrame(move);
  }, [first?.id, store]);
  const rows = first && batch && first.status === 'awaiting' && store.options.purpose !== 'machine' ?
    calls.filter(c => c.sessionId === first.sessionId && c.turnId === first.turnId && (batch.includes(c) || c.skipped ||
      (c.decision === 'run' && c.decidedBy === 'person' && c.effect === 'write'))).sort(byRisk) : batch;
  return <div {...rest} ref={useMergedRef(root, ref)} tabIndex={-1} className={cx('able-AgentDock', className)}>
    <Request ref={panel} aria-label={m.needs(first?.caller?.name ?? name)}
      onFocusCapture={() => { focus.current = true; }}
      onBlurCapture={e => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget as Node)) focus.current = false; }}>
      {first && <NextRequest key={key} value={groups.length > 1 ? m.next((groups.length - 1).toLocaleString(store.locale)) : undefined}>
        {first.executes === 'app' && first.tool === 'ask_user' ? <AgentQuestion call={first} /> :
          first.executes === 'app' && first.tool === 'present_options' ? <AgentPreview call={first} /> :
          first.executes === 'app' && first.risk === 'physical' ? <MachineHandoff call={first} /> : <AgentCallGroup calls={rows!} />}
      </NextRequest>}
    </Request>
    {status ?? <StatusLine strings={strings} />}
    {live}
  </div>;
}

// Keep the outgoing review inert for the short exit. The live store has already
// settled the request, so nothing in this surface may accept a second decision.
function Request({ ref, children, ...rest }: ComponentPropsWithRef<'div'>) {
  const node = useRef<HTMLDivElement>(null);
  const merged = useMergedRef(node, ref);
  const [previous, setPrevious] = useState(children);
  if (children && previous !== children) setPrevious(children);
  const leaving = !children && !!previous;
  useLayoutEffect(() => {
    if (!leaving) return;
    const animation = node.current?.getAnimations?.().find(a => a instanceof CSSAnimation && a.animationName === 'able-request-out');
    if (!animation) { setPrevious(null); return; }
    let active = true;
    const finish = () => { if (active) setPrevious(null); };
    void animation.finished.then(finish, finish);
    return () => { active = false; };
  }, [leaving]);
  if (!children && !leaving) return null;
  return <div {...rest} ref={merged} className={leaving ? 'able-AgentDock-leaving' : 'able-AgentDock-request'}
    inert={leaving} role="region">{children ?? previous}</div>;
}
