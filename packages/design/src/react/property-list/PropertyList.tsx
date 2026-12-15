'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button } from '../button/Button';
import { cx } from '../shared';
export interface PropertyListProps extends ComponentPropsWithRef<'dl'> {
  strings?: Strings<'propertyList'>;
  items: readonly { label: string; value: ReactNode; copyValue?: string; edit?: ReactNode }[];
}
/** Label–value pairs with an optional plain-text copy source and inline editor per property. */
export function PropertyList({ items, className, strings, ...rest }: PropertyListProps) {
  const m = useMessages('propertyList', strings);
  const [message, set] = useState({ label: '', text: '' });
  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      set({ label, text: m.copied });
    } catch {
      set({ label, text: m.failed });
    }
  }
  return (
    <dl {...rest} className={cx('able-PropertyList', className)}>
      {items.map(({ label, value, edit, copyValue }) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>
            {copyValue == null ? (
              <span>{value}</span>
            ) : (
              <span className="able-PropertyList-copy">
                <span>{value}</span>
                <Button
                  size="small"
                  variant="ghost"
                  aria-label={m.copyValue(label)}
                  onPress={() => copy(label, copyValue)}
                >
                  {m.copy}
                </Button>
              </span>
            )}
            {edit}
            {copyValue != null && <span role="status">{message.label === label && message.text}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
