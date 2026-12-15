'use client';

import { useMessages } from '../../react/messages/Messages';
import type { Strings } from '../../react/messages/catalogue';
import { useId, useMemo, useState } from 'react';
import { Button, GridList, GridListItem, Input, ListLayout, Virtualizer, useLocale } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { PriorityMark } from '../Signals';
import type { AlarmPriority, PanelProps } from '../shared';

export interface MachineEvent { id: string; time: string; source: string; message: string; priority?: AlarmPriority }
export interface EventLogProps extends PanelProps {
  strings?: Strings<'machineAlarm'>;
  events: readonly MachineEvent[];
  label?: string;
}

/** Search event history by timestamp, tag or text. Tab into the virtual list, then use arrows, Home or End. */
export function EventLog({ events, label: suppliedLabel, className, strings, ...rest }: EventLogProps) {
  const m = useMessages('machineAlarm', strings);
  const { locale } = useLocale();
  const label = suppliedLabel ?? m.eventLog;
  const id = useId();
  const [filter, setFilter] = useState('');
  const matches = useMemo(() => {
    const term = filter.trim().toLocaleLowerCase(locale);
    return term ? events.filter(e => [e.time, e.source, e.message, e.priority ? m[e.priority] : m.event].join(' ').toLocaleLowerCase(locale).includes(term)) : events;
  }, [events, filter, m, locale]);
  return (
    <div role="group" aria-label={label} {...rest} className={cx('able-EventLog able-MachinePanel', className)}>
      <div className="able-MachineRow">
        <label htmlFor={id} className="able-MachineLabel">{label}</label>
        <span role="status" className="able-MachineNote">{m.count(matches.length, events.length, locale)}</span>
      </div>
      <Input className="able-MachineInput" id={id} type="search" aria-label={m.filter(label)} placeholder={m.search} value={filter}
        onChange={e => setFilter(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setFilter(''); }} />
      {matches.length ? <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowHeight: 40 }} shouldObserveItemSize>
        <GridList items={matches} aria-label={label} className="able-EventLog-list">
          {event => <GridListItem textValue={event.source + ' ' + event.message} className="able-EventLog-row">
            <div className="able-EventLog-content">
              <span>{event.time}</span><strong>{event.source}</strong>
              <span className="able-MachineSignal" data-priority={event.priority}>
                {event.priority ? <><PriorityMark priority={event.priority} /> {m[event.priority]}</> : m.event}
              </span>
              <span>{event.message}</span>
            </div>
          </GridListItem>}
        </GridList>
      </Virtualizer> : <div className="able-MachineRow able-MachineNote">
        {events.length ? <>{m.noMatches(filter)}
          <Button className="able-MachineKey" onPress={() => { setFilter(''); document.getElementById(id)?.focus(); }}>
            {m.clearSearch}
          </Button>
        </> : m.empty}
      </div>}
      {matches.length > 6 && <span className="able-MachineNote"><Icon name="chevron-expand" /> {m.scroll}</span>}
    </div>
  );
}
