import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { Icon, type IconName } from '../icon/Icon';
import { cx } from '../shared';
export interface TimelineProps extends ComponentPropsWithRef<'ol'> {
  events: readonly {
    id: string;
    title: ReactNode;
    time: string;
    dateTime: string;
    detail?: ReactNode;
    icon?: IconName;
  }[];
}
/** A chronological feed. Supply a machine-readable dateTime alongside the visible time. */
export function Timeline({ events, className, ...rest }: TimelineProps) {
  return (
    <ol role="list" {...rest} className={cx('able-Timeline', className)}>
      {events.map((event) => (
        <li key={event.id}>
          <Icon name={event.icon ?? 'clock'} />
          <Stack gap="xs">
            <Text role="headline">{event.title}</Text>
            <Text as="time" dateTime={event.dateTime} tone="secondary" role="footnote" numeric>
              {event.time}
            </Text>
            {event.detail}
          </Stack>
        </li>
      ))}
    </ol>
  );
}
