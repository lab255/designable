'use client';

import { useLayoutEffect, useState, type ReactNode, type Ref } from 'react';
import {
  Header as AriaHeader,
  ListBox as AriaListBox,
  ListBoxItem as AriaListBoxItem,
  ListBoxSection as AriaListBoxSection,
  type ListBoxItemProps as AriaListBoxItemProps,
  type ListBoxProps as AriaListBoxProps,
  type ListBoxSectionProps as AriaListBoxSectionProps,
} from 'react-aria-components';
import { EmptyState } from '../empty-state/EmptyState';
import { useHighlight } from '../highlight/useHighlight';
import { Icon, type IconName } from '../icon/Icon';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { useKit } from '../provider/DesignProvider';
import { useOverlayPressStart } from '../provider/OverlayContainer';
import { cx, rx } from '../shared';

export interface ListBoxProps<T extends object> extends Omit<AriaListBoxProps<T>, 'renderEmptyState'> {
  ref?: Ref<HTMLDivElement>;
  /** What to show when there is nothing to choose from. */
  emptyState?: ReactNode;
  /** Replaces the list's built-in words. */
  strings?: Strings<'listBox'>;
}

/**
 * A list of options to choose from. It is what Select and ComboBox open,
 * and it stands on its own for a short, always-visible list.
 *
 * It is one tab stop. Arrow keys move, Home and End jump, typing a few
 * letters finds an option, and Space or Enter chooses.
 * With one selection allowed the choice carries a tick; with several, every
 * option leads with a checkbox.
 */
export function ListBox<T extends object>({ emptyState, strings, className, ...rest }: ListBoxProps<T>) {
  const m = useMessages('listBox', strings);
  const customRow = useKit().web.rowHeight !== undefined;
  // React Aria populates its collection in the first commit. Don't paint
  // or announce the empty state while its children are still registering.
  const [registered, setRegistered] = useState(false);
  useLayoutEffect(() => setRegistered(true), []);
  return (
    <AriaListBox
      {...rest}
      ref={useHighlight(rest.ref)}
      data-row-height={customRow || undefined}
      className={rx('able-ListBox', className)}
      renderEmptyState={() => registered && (
        <EmptyState size="small" className="able-ListBox-empty" title={emptyState ?? m.empty} />
      )}
    />
  );
}

export interface ListBoxEmptyProps {
  /** What is missing, in a few words: "No saved filters yet". */
  title: ReactNode;
  /** How it gets filled, or why it is empty. */
  description?: ReactNode;
  /** An icon for the kind of thing the list holds. */
  icon?: IconName;
}

/**
 * What an empty list on the page shows, passed as its `emptyState`. It names
 * what belongs there and how to add it. Put the button that adds it beside
 * the list, not inside: a list box can hold options and nothing else.
 *
 * Inside a Select or ComboBox a plain string is enough.
 */
export function ListBoxEmpty({ title, description, icon }: ListBoxEmptyProps) {
  return (
    <div className="able-ListBoxEmpty">
      {icon && <Icon name={icon} size="large" />}
      <span className="able-ListBoxEmpty-title">{title}</span>
      {description != null && <>{' '}<span className="able-ListBoxEmpty-description">{description}</span></>}
    </div>
  );
}

export interface ListBoxItemProps<T extends object = object> extends Omit<AriaListBoxItemProps<T>, 'children'> {
  /** The option's label. */
  children?: ReactNode;
  /** A second line of help under the label. Read out as part of the option. */
  description?: ReactNode;
  /** An icon before the label, centred on its first line. Prefer `media` for new code. */
  icon?: ReactNode;
  /**
   * A small picture before the label: an `Icon`, or an `Avatar` with
   * `decorative` and `size="small"`. It is decoration, hidden from assistive
   * technology, so the label must say everything. A ComboBox shows the chosen
   * option's media in its field and on its pills.
   */
  media?: ReactNode;
}

/** One option. A string child doubles as the text used for typeahead and for the value shown in a Select. */
export function ListBoxItem<T extends object = object>({ children, description, icon, media, textValue, className, ...rest }: ListBoxItemProps<T>) {
  // `media` rides along on the collection node, so a field can show the chosen option's picture.
  const node = { media } as object;
  return (
    <AriaListBoxItem
      {...rest}
      {...node}
      onPressStart={useOverlayPressStart(rest.onPressStart)}
      textValue={textValue ?? (typeof children === 'string' ? children : undefined)}
      className={rx('able-ListBoxItem', className)}
    >
      {({ selectionMode }) => (
        <>
          {selectionMode === 'multiple' && (
            <span className="able-ListBoxItem-box" aria-hidden="true">
              <svg viewBox="0 0 16 16" fill="none" focusable="false"><path d="M3.5 8.5l3 3 6-6.5" /></svg>
            </span>
          )}
          {media != null
            ? <span className="able-ListBoxItem-icon able-ListBoxItem-media" aria-hidden="true">{media}</span>
            : icon != null && <span className="able-ListBoxItem-icon">{icon}</span>}
          <span className="able-ListBoxItem-text">
            {/* Plain text, not label and description slots: everything visible in the row is part of the option's name. */}
            <span className="able-ListBoxItem-label">{children}</span>
            {description != null && <>{' '}<span className="able-ListBoxItem-description">{description}</span></>}
          </span>
          {selectionMode === 'single' && (
            <svg className="able-ListBoxItem-check" viewBox="0 0 16 16" fill="none" aria-hidden="true" focusable="false">
              <path d="M3.5 8.5l3 3 6-6.5" />
            </svg>
          )}
        </>
      )}
    </AriaListBoxItem>
  );
}

export interface ListBoxSectionProps<T extends object> extends AriaListBoxSectionProps<T> {
  /** The section's heading. Without one, pass `aria-label`. */
  title?: ReactNode;
}

/** A titled group of options. */
export function ListBoxSection<T extends object>({ title, className, children, ...rest }: ListBoxSectionProps<T>) {
  return (
    <AriaListBoxSection {...rest} className={cx('able-ListBoxSection', className)}>
      {title != null && <AriaHeader className="able-ListBoxSection-title">{title}</AriaHeader>}
      {children as ReactNode}
    </AriaListBoxSection>
  );
}
