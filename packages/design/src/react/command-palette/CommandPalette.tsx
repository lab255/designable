'use client';
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useState,
  type ReactNode,
  type ComponentPropsWithRef,
} from 'react';
import { useMessages } from '../messages/Messages';
import type { Strings } from '../messages/catalogue';
import {
  useLocale,
  Autocomplete,
  AutocompleteStateContext,
  Dialog,
  Modal,
  ModalOverlay,
} from 'react-aria-components';
import { Menu, MenuSection, MenuItem, MenuHeader } from '../menu/Menu';
import { SearchField } from '../search-field/SearchField';
import { Avatar } from '../avatar/Avatar';
import { Badge } from '../badge/Badge';
import { EmptyState } from '../empty-state/EmptyState';
import { Button } from '../button/Button';
import { useKitScope } from '../provider/DesignProvider';
import { useOverlayContainer } from '../provider/OverlayContainer';
import { quietReturn } from '../quietReturn';
import { cx } from '../shared';
export interface Command {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
  /** Decorative icon or avatar beside the title. */
  leading?: ReactNode;
  /** Portrait with a decorative monogram fallback. */
  avatar?: { initials: string; src?: string };
  description?: string;
  /** A short excerpt under the description, such as the line a search matched. Two lines at most. */
  snippet?: string;
  tags?: readonly string[];
  /** A short, non-interactive snippet. Keep essential details in the description. */
  preview?: ReactNode;
}
export interface CommandPaletteProps extends Omit<ComponentPropsWithRef<'div'>, 'onSelect'> {
  strings?: Strings<'commandPalette'>;
  /** Uncontrolled palettes show a Search button. Controlled palettes omit it unless requested.
   * A custom trigger receives props to spread onto a system Button. */
  trigger?:
    | boolean
    | null
    | ((props: { onPress: () => void; 'aria-haspopup': 'dialog'; 'aria-keyshortcuts'?: string }) => ReactNode);
  /** Off by default. True registers Command+K on Apple platforms and Control+K elsewhere. */
  shortcut?: boolean | { key?: string; allowInEditable?: boolean };
  commands: readonly Command[];
  /**
   * How much of each result shows beside its title. `line` (the default): one
   * column, each result with its icon, title, tags and one line under the
   * title, the snippet a search matched or else the description. `pane`: the
   * description and snippet in the list, and a second pane that shows the
   * highlighted result's `preview` when the dialog is wide enough.
   */
  preview?: 'line' | 'pane';
  /** @deprecated Use `preview="pane"`. */
  showPreview?: boolean;
  recent?: readonly string[];
  search?: (query: string, signal: AbortSignal) => Promise<readonly Command[]>;
  onSelect: (command: Command) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}
function Preview({ items, hovered, label }: { label: string; items: Command[]; hovered?: string }) {
  // Autocomplete keeps DOM focus in the search field while its active descendant changes.
  const focused = useContext(AutocompleteStateContext)?.focusedNodeId;
  const [key, setKey] = useState<string>();
  useLayoutEffect(() => {
    setKey(focused ? document.getElementById(focused)?.dataset.command : undefined);
  }, [focused]);
  const item = items.find((c) => c.id === (hovered ?? key)) ?? items[0];
  return (
    <div className="able-CommandPalette-preview" tabIndex={0} role="group" aria-label={label}>
      {item && (
        <div key={item.id}>
          <strong>{item.label}</strong>
          {item.preview ?? item.description}
        </div>
      )}
    </div>
  );
}
/** Mount once per app. Opt into a shortcut or control opening from your own navigation. Arrows preview results and Enter opens the destination. */
export function CommandPalette({
  commands,
  recent = [],
  showPreview: legacyPreview,
  preview = legacyPreview ? 'pane' : 'line',
  search,
  onSelect,
  isOpen,
  onOpenChange,
  className,
  trigger = isOpen === undefined,
  shortcut,
  strings,
  ...rest
}: CommandPaletteProps) {
  const m = useMessages('commandPalette', strings);
  const { locale } = useLocale();
  const [apple, setApple] = useState<boolean>();

  const key = shortcut ? (typeof shortcut === 'object' ? (shortcut.key ?? 'k') : 'k').toLowerCase() : '';
  const allowInEditable = typeof shortcut === 'object' && shortcut.allowInEditable;
  const [local, setLocal] = useState(false);
  const open = isOpen ?? local;
  const [hovered, setHovered] = useState<string>();
  const [input, setInput] = useState('');
  const [history, remember] = useState(recent);
  const [results, setResults] = useState<{ query: string; items: readonly Command[]; failed?: boolean }>();
  const q = input.trim();
  function change(next: boolean) {
    if (isOpen === undefined) setLocal(next);
    onOpenChange?.(next);
  }
  useLayoutEffect(() => {
    if (!key) return;
    const isApple = /Mac|iPhone|iPad|iPod/.test(navigator.platform);
    setApple(isApple);
    function handleShortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.shiftKey ||
        e.altKey ||
        (isApple ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey) ||
        e.key.toLowerCase() !== key
      )
        return;
      if (
        !allowInEditable &&
        e
          .composedPath()
          .some(
            (node) =>
              node instanceof HTMLElement &&
              (node.isContentEditable ||
                node.matches(
                  'input,textarea,select,[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"]',
                )),
          )
      )
        return;
      e.preventDefault();
      change(!open);
    }
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, [key, allowInEditable, open, onOpenChange, isOpen]);
  useEffect(() => {
    if (!open) {
      setHovered(undefined);
      setInput('');
      setResults(undefined);
      return;
    }
    if (!q || !search) return;
    const controller = new AbortController();
    setResults(undefined);
    search(q, controller.signal).then(
      (items) => {
        if (!controller.signal.aborted) setResults({ query: q, items });
      },
      () => {
        if (!controller.signal.aborted) setResults({ query: q, items: [], failed: true });
      },
    );
    return () => controller.abort();
  }, [q, open, search]);
  const pending = search && q && results?.query !== q;
  const items =
    q && search
      ? pending
        ? []
        : (results?.items ?? [])
      : commands.filter((c) =>
          [c.label, c.description, c.snippet, ...(c.tags ?? [])].join(' ').toLowerCase().includes(q.toLowerCase()),
        );
  const status = pending
    ? m.searching
    : q && results?.failed
      ? m.failed
      : items.length
        ? m.resultCount(items.length, locale)
        : null;
  const groups = new Map<string, Command[]>();
  const latest = history.flatMap((id) => items.filter((c) => c.id === id));
  if (!q && latest.length) groups.set(m.recent, latest);
  for (const c of items) {
    if (!q && latest.includes(c)) continue;
    if (!groups.has(c.group)) groups.set(c.group, []);
    groups.get(c.group)!.push(c);
  }
  const showPreview = preview === 'pane';
  /** One line under a title: the snippet when the search matched it, else the description. */
  const line = (c: Command) =>
    (q && c.snippet?.toLowerCase().includes(q.toLowerCase()) ? c.snippet : c.description) ?? c.snippet;
  const triggerProps = {
    'aria-keyshortcuts': key && apple !== undefined ? (apple ? 'Meta+' : 'Control+') + key : undefined,
    'aria-haspopup': 'dialog' as const,
    onPress: () => change(true),
  };
  return (
    <>
      {trigger && (
        <div {...rest} className={cx('able-CommandPalette', className)}>
          {typeof trigger === 'function' ? (
            trigger(triggerProps)
          ) : (
            <Button
              {...triggerProps}
              render={(props) => <button {...props} aria-keyshortcuts={triggerProps['aria-keyshortcuts']} />}
            >
              {m.search}
              {key && apple !== undefined && (
                <kbd aria-hidden="true">
                  {apple ? '⌘' : m.control} {key.toUpperCase()}
                </kbd>
              )}
            </Button>
          )}
        </div>
      )}
      <ModalOverlay
        ref={quietReturn}
        {...useKitScope()}
        {...useOverlayContainer()}
        className="able-ModalOverlay"
        isDismissable
        isOpen={open}
        onOpenChange={change}
      >
        <Modal
          className="able-Modal able-CommandPalette-modal"
          data-preview={showPreview || undefined}
          data-layout={preview}
        >
          <Dialog aria-label={m.title} className="able-CommandPalette-dialog">
            <Autocomplete inputValue={input} onInputChange={setInput}>
              <div onKeyDownCapture={() => setHovered(undefined)}>
                <SearchField
                  autoFocus
                  aria-label={m.input}
                  placeholder={m.placeholder}
                  clearLabel={m.clearSearch}
                />
              </div>
              <div role="status" className="able-CommandPalette-status">{status}</div>
              <div className="able-CommandPalette-results">
                <div className="able-CommandPalette-scroll" tabIndex={0} role="region" aria-label={m.results}>
                  {/* A long no-match message wraps inside the results pane without moving the search field. */}
                  <div role="status">
                    {status === null && <EmptyState size="small" title={m.empty} />}
                  </div>
                  <Menu
                    aria-label={m.commands}
                    onAction={(id) => {
                      const c = items.find((c) => c.id === id);
                      if (c) {
                        remember([c.id, ...history.filter((i) => i !== id)].slice(0, 5));
                        change(false);
                        onSelect(c);
                      }
                    }}
                  >
                    {Array.from(groups, ([name, entries]) => (
                      <MenuSection key={name}>
                        <MenuHeader>{name}</MenuHeader>
                        {entries.map((c) => (
                          <MenuItem
                            key={c.id}
                            id={c.id}
                            data-command={c.id}
                            onHoverStart={() => setHovered(c.id)}
                            onHoverEnd={() => setHovered(undefined)}
                            shortcut={c.shortcut}
                            textValue={c.label}
                            iconStart={
                              c.avatar ? (
                                <Avatar
                                  name={c.label}
                                  src={c.avatar.src}
                                  decorative
                                  size="small"
                                  initials=""
                                  data-monogram={c.avatar.initials}
                                />
                              ) : (
                                c.leading && (
                                  <span className="able-CommandPalette-leading" aria-hidden>
                                    {c.leading}
                                  </span>
                                )
                              )
                            }
                          >
                            <span className="able-CommandPalette-caption">
                              {showPreview ? (
                                <span>
                                  {c.label}
                                  {c.description && (
                                    <span className="able-MenuItem-description">{c.description}</span>
                                  )}
                                  {c.snippet && <span className="able-CommandPalette-snippet">{c.snippet}</span>}
                                </span>
                              ) : (
                                <span>
                                  {c.label}
                                  {line(c) && <span className="able-CommandPalette-line">{line(c)}</span>}
                                </span>
                              )}
                              {c.tags?.length ? (
                                <span className="able-CommandPalette-tags">
                                  {c.tags.map((tag) => (
                                    <Badge key={tag}>{tag}</Badge>
                                  ))}
                                </span>
                              ) : null}
                            </span>
                          </MenuItem>
                        ))}
                      </MenuSection>
                    ))}
                  </Menu>
                </div>
                {showPreview && (
                  <Preview label={m.preview} hovered={hovered} items={Array.from(groups.values()).flat()} />
                )}
              </div>
            </Autocomplete>
            <Button slot="close" variant="ghost">
              {m.close}
            </Button>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </>
  );
}
