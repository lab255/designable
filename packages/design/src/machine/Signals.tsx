import { Icon } from '../react/icon/Icon';
import type { MessageCatalogue } from '../react/messages/catalogue';
import type { AlarmPriority, measure } from './shared';

const symbols = {
  high: ['M8 2h8l6 6v8l-6 6H8l-6-6V8z', 'M7 12l5-5 5 5M7 17l5-5 5 5'],
  medium: ['M12 2L1.5 21h21Z', 'M12 9v5m0 2.5v1'],
  low: ['M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20z', 'M12 11v6m0-10v.5'],
};

/** The same octagon, triangle and circle identify priority across the panel. */
export function PriorityMark({ priority, filled }: { priority: AlarmPriority; filled?: boolean }) {
  const [shape, glyph] = symbols[priority];
  return (
    <svg className="able-Icon able-PriorityMark" data-filled={filled || undefined}
      viewBox="0 0 24 24" aria-hidden="true" fill="none">
      <path d={shape} />
      <path d={glyph} />
    </svg>
  );
}

export function Issue({ issue, messages }: {
  issue: ReturnType<typeof measure>['issue'] | 'invalidScale' | 'invalidCapacity';
  messages: MessageCatalogue['machineValue'];
}) {
  if (!issue) return null;
  return (
    <span className="able-MachineIssue">
      {issue === 'stale' ? <Icon name="clock" /> :
        <svg className="able-Icon" viewBox="0 0 24 24" aria-hidden="true" fill="none">
          <path d={issue === 'aboveLimit' ? 'M4 4h16M12 21V8m-5 5 5-5 5 5'
            : issue === 'belowLimit' ? 'M4 20h16M12 3v13m-5-5 5 5 5-5'
            : 'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20zM5 19 19 5'} />
        </svg>}
      {messages[issue]}
    </span>
  );
}
