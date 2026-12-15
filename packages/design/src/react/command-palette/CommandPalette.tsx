'use client';
import { useEffect, useState, type ComponentPropsWithRef } from 'react';
import { Autocomplete, Dialog, Modal, ModalOverlay } from 'react-aria-components';
import { Menu, MenuSection, MenuItem, MenuHeader } from '../menu/Menu';
import { SearchField } from '../search-field/SearchField';
import { Button } from '../button/Button';
import { useKitScope } from '../provider/DesignProvider';
import { cx } from '../shared';
export interface Command {
  id: string;
  label: string;
  group: string;
  shortcut?: string;
}
export interface CommandPaletteProps extends Omit<ComponentPropsWithRef<'div'>, 'onSelect'> {
  commands: readonly Command[];
  recent?: readonly string[];
  search?: (query: string, signal: AbortSignal) => Promise<readonly Command[]>;
  onSelect: (command: Command) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}
/** Mount once per app. Command or Control + K opens search. Arrows preview results and Enter opens the destination. */
export function CommandPalette({
  commands,
  recent = [],
  search,
  onSelect,
  isOpen,
  onOpenChange,
  className,
  ...rest
}: CommandPaletteProps) {
  const [local, setLocal] = useState(false);
  const open = isOpen ?? local;
  const [input, setInput] = useState('');
  const [history, remember] = useState(recent);
  const [results, setResults] = useState<{ query: string; items: readonly Command[]; failed?: boolean }>();
  const q = input.trim();
  function change(next: boolean) {
    setLocal(next);
    onOpenChange?.(next);
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (!e.defaultPrevented && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        change(!open);
      }
    }
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  useEffect(() => {
    if (!open) {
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
      : commands.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
  const groups = new Map<string, Command[]>();
  const latest = history.flatMap((id) => items.filter((c) => c.id === id));
  if (!q && latest.length) groups.set('Recent', latest);
  for (const c of items) {
    if (!q && latest.includes(c)) continue;
    if (!groups.has(c.group)) groups.set(c.group, []);
    groups.get(c.group)!.push(c);
  }
  return (
    <div {...rest} className={cx('able-CommandPalette', className)}>
      <Button aria-keyshortcuts="Meta+k Control+k" aria-haspopup="dialog" onPress={() => change(true)}>
        Search <kbd aria-hidden="true">⌘ K</kbd>
      </Button>
      <ModalOverlay
        {...useKitScope()}
        className="able-ModalOverlay"
        isDismissable
        isOpen={open}
        onOpenChange={change}
      >
        <Modal className="able-Modal">
          <Dialog aria-label="Command palette" className="able-CommandPalette-dialog">
            <Autocomplete inputValue={input} onInputChange={setInput}>
              <SearchField autoFocus aria-label="Search commands" placeholder="Find a page or action" />
              <div role="status">
                {pending
                  ? 'Searching…'
                  : q && results?.failed
                    ? 'Search failed. Try again.'
                    : items.length
                      ? items.length + (items.length === 1 ? ' result' : ' results')
                      : 'No results. Try a different name.'}
              </div>
              <Menu
                aria-label="Commands"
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
                      <MenuItem key={c.id} id={c.id} shortcut={c.shortcut}>
                        {c.label}
                      </MenuItem>
                    ))}
                  </MenuSection>
                ))}
              </Menu>
            </Autocomplete>
            <Button slot="close" variant="ghost">
              Close
            </Button>
          </Dialog>
        </Modal>
      </ModalOverlay>
    </div>
  );
}
