'use client';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import { useEffect, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react';
import { Button } from '../button/Button';
import { TextMorph } from '../text-morph/TextMorph';
import { announce } from '../live-region/announce';
import { cx } from '../shared';

export interface PropertyItem {
  /** Attributes and ref for the element containing this label and value. */
  rowProps?: ComponentPropsWithRef<'div'>;
  label: string;
  value: ReactNode;
  /** Plain text to copy. Adds a Copy button, which reads "Copied" for a moment after a copy. */
  copyValue?: string;
  /** An inline editor shown in the value's place, such as a text field. */
  edit?: ReactNode;
  /** The property's own control (Edit, Done), in the action slot. The slot keeps its place in every mode. */
  action?: ReactNode;
}
export interface PropertyListProps extends ComponentPropsWithRef<'dl'> {
  strings?: Strings<'propertyList'>;
  items: readonly PropertyItem[];
  /**
   * Where Copy and each property's action sit. `end` (the default) lines them
   * up at the trailing edge of the list, clear of the values; `inline` keeps
   * them just after the value, for tight panels.
   */
  actionPlacement?: 'end' | 'inline';
}
/** Keep a plain value's measure when its owner replaces it with a field.
 * This also holds a wrapping value's height and an inline action's position.
 * Never duplicate rich children, which could themselves be controls. */
function PropertyValue({ value, edit, action }: Pick<PropertyItem, 'value' | 'edit' | 'action'>) {
  const present = value != null && value !== false;
  const text = typeof value === 'string' || typeof value === 'number' ? String(value) : undefined;
  const [reserve, setReserve] = useState(text);
  if ((present || !edit) && reserve !== text) setReserve(text);
  const replacing = action != null && !present && Boolean(edit) && reserve !== undefined;
  const plain = action != null && text !== undefined && !edit;
  return (
    <span className="able-PropertyList-value" data-plain={plain || replacing || undefined}>
      {present && <span>{value}</span>}
      {replacing && <span aria-hidden="true">{reserve}</span>}
      {edit}
    </span>
  );
}

/** Label–value pairs with an optional plain-text copy source, inline editor and action per property. */
export function PropertyList({ items, className, strings, actionPlacement = 'end', ...rest }: PropertyListProps) {
  const m = useMessages('propertyList', strings);
  const [copied, setCopied] = useState<string>();
  const [failed, setFailed] = useState<string>();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy(label: string, value: string) {
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setFailed(undefined);
      setCopied(label);
      announce(m.copiedValue(label));
      timer.current = setTimeout(() => setCopied(undefined), 2000);
    } catch {
      setCopied(undefined);
      setFailed(label);
      announce(m.failed);
    }
  }
  return (
    <dl {...rest} className={cx('able-PropertyList', className)} data-action-placement={actionPlacement}>
      {items.map(({ rowProps, label, value, edit, copyValue, action }) => {
        const actions = copyValue != null || action != null;
        return (
          <div {...rowProps} key={label}>
            <dt>{label}</dt>
            <dd data-actions={actions || undefined}>
              <PropertyValue value={value} edit={edit} action={action} />
              {actions && (
                <span className="able-PropertyList-actions">
                  {copyValue != null && (
                    <Button
                      size="small"
                      variant="ghost"
                      aria-label={copied === label ? m.copiedValue(label) : m.copyValue(label)}
                      onPress={() => copy(label, copyValue)}
                    >
                      <TextMorph reserve={[m.copy, m.copied]}>{copied === label ? m.copied : m.copy}</TextMorph>
                    </Button>
                  )}
                  {action}
                </span>
              )}
              {failed === label && <span className="able-PropertyList-error">{m.failed}</span>}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
