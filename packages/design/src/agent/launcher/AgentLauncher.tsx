'use client';

import { useEffect, useId, useRef, useState, type ComponentPropsWithRef } from 'react';
import { Badge, Button, cx, Icon, MenuButton, MenuItem, Spinner, Toast, ToastQueue, useMessages, type Strings } from '../../react';
import { active, progress, requestTitle, requests } from '../call/requests';
import { useAnnouncements } from '../dock/useAnnouncements';
import { usePaneClosed } from '../pane/visibility';
import { useAgent } from '../core/AgentProvider';

export interface AgentLauncherProps extends ComponentPropsWithRef<'div'> {
  label?: string;
  iconOnly?: boolean;
  strings?: Strings<'agentLauncher'>;
}

/** Place next to the console. Keep AgentPane mounted while closed so it can receive Open. */
export function AgentLauncher({ label, iconOnly, strings, className, ...rest }: AgentLauncherProps) {
  const state = useAgent();
  const { store, sessions, name, status, pause, resume, stop, open } = state;
  const m = useMessages('agentLauncher', strings);
  const dock = useMessages('agentDock');
  const calls = useMessages('agentCall');
  const [queue] = useState(() => new ToastQueue(1));
  const groups = requests(state);
  const first = groups[0]?.[0];
  const working = active(status);
  const count = groups.flat().length;
  const title = label ?? name;
  const description = useId();
  const paused = status === 'paused';
  const summary = progress(state, dock, store.locale) || (paused ? dock.paused : dock.working);
  const detail = count ? count.toLocaleString(store.locale) : working ? summary : undefined;
  const closed = usePaneClosed(store);
  const live = useAnnouncements(undefined, 'launcher');
  const launcher = useRef<HTMLButtonElement>(null);
  const toast = first && closed && store.options.purpose !== 'machine'
    ? requestTitle(groups[0]!, store, name, calls) : undefined;
  useEffect(() => {
    if (!toast || !first || store.pane?.element()) return;
    const id = queue.add({ title: toast, action: { label: m.review, onPress: () => {
      launcher.current?.focus();
      open(first.id);
    } } });
    return () => queue.close(id);
  }, [toast, first?.id, m, queue, open, store]);
  return <div {...rest} className={cx('able-AgentLauncher', className)} data-icon={iconOnly || undefined}>
    <div className="able-AgentLauncher-main">
      <Button ref={launcher} variant="outline" aria-label={title} iconOnly={iconOnly}
        aria-describedby={detail ? description : undefined}
        iconStart={!iconOnly && <Icon name="sparkle" />} onPress={() => open(first?.id)}>
        {iconOnly ? <Icon name="sparkle" /> : title}
      </Button>
      {detail && <span id={description} hidden>{count ? dock.needs(first?.caller?.name ?? name) + ' · ' + detail : detail}</span>}
      <span className="able-AgentLauncher-state" data-idle={!count && !working || undefined} aria-hidden>
        {count ? <Badge>{count.toLocaleString(store.locale)}</Badge> : working ? <>
          {paused ? <Icon name="pause" size="small" /> : <Spinner />}{!iconOnly && <span className="able-AgentLauncher-summary">{summary}</span>}
        </> : sessions.length > 1 && '●'}
      </span>
    </div>
    <MenuButton variant="ghost" iconOnly label={<Icon name="more" />} aria-label={m.menu}
      data-reserved={!working || undefined} menuProps={{ 'aria-label': m.menu }}>
      <MenuItem onAction={paused ? resume : pause}>{paused ? dock.resume : dock.pause}</MenuItem>
      <MenuItem onAction={stop}>{dock.stop}</MenuItem>
      <MenuItem onAction={() => open(first?.id)}>{m.open}</MenuItem>
    </MenuButton>
    {live}
    <Toast queue={queue} />
  </div>;
}
