'use client';

import { useId, useMemo, useState } from 'react';
import { Button, GridList, GridListItem, Input, ListLayout, Virtualizer } from 'react-aria-components';
import { Icon } from '../../react/icon/Icon';
import { cx } from '../../react/shared';
import { PriorityMark } from '../Signals';
import { title, type AlarmPriority, type PanelProps } from '../shared';

export interface MachineEvent { id: string; time: string; source: string; message: string; priority?: AlarmPriority }
export interface EventLogProps extends PanelProps { events: readonly MachineEvent[]; label?: string }

/** Search event history by timestamp, tag or text. Tab into the virtual list, then use arrows, Home or End. */
export function EventLog({ events, label = 'Event log', className, ...rest }: EventLogProps) {
  const id = useId();
  const [filter, setFilter] = useState('');
  const matches = useMemo(() => {
    const term = filter.trim().toLowerCase();
    return term ? events.filter(e => [e.time, e.source, e.message, e.priority].join(' ').toLowerCase().includes(term)) : events;
  }, [events, filter]);
  return (
    <div role="group" aria-label={label} {...rest} className={cx('able-EventLog able-MachinePanel', className)}>
      <div className="able-MachineRow">
        <label htmlFor={id} className="able-MachineLabel"><span className="able-visually-hidden">Filter </span>{label}</label>
        <span role="status" className="able-MachineNote">{matches.length} of {events.length}</span>
      </div>
      <Input className="able-MachineInput" id={id} type="search" placeholder="Search time, source or message" value={filter}
        onChange={e => setFilter(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') setFilter(''); }} />
      {matches.length ? <Virtualizer layout={ListLayout} layoutOptions={{ estimatedRowHeight: 40 }} shouldObserveItemSize>
        <GridList items={matches} aria-label={label} className="able-EventLog-list">
          {event => <GridListItem textValue={event.source + ' ' + event.message} className="able-EventLog-row">
            <div className="able-EventLog-content">
              <span>{event.time}</span><strong>{event.source}</strong>
              <span className="able-MachineSignal" data-priority={event.priority}>
                {event.priority ? <><PriorityMark priority={event.priority} /> {title(event.priority)}</> : 'Event'}
              </span>
              <span>{event.message}</span>
            </div>
          </GridListItem>}
        </GridList>
      </Virtualizer> : <div className="able-MachineRow able-MachineNote">
        {events.length ? <>No events match “{filter}”
          <Button className="able-MachineKey" onPress={() => { setFilter(''); document.getElementById(id)?.focus(); }}>
            Clear search
          </Button>
        </> : 'No events recorded'}
      </div>}
      {matches.length > 6 && <span className="able-MachineNote"><Icon name="chevron-expand" /> Scroll for more events</span>}
    </div>
  );
}
