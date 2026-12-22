'use client';

import { FieldGhost } from '../field/FieldGhost';

import {
  Children,
  isValidElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ContextType,
  type ComponentType,
  type KeyboardEvent,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import {
  Button as AriaButton,
  ButtonContext,
  Collection as AriaCollection,
  ComboBox as AriaComboBox,
  ComboBoxStateContext,
  Input as AriaInput,
  ListBox as AriaListBox,
  ListBoxItem as AriaListBoxItem,
  ListBoxLoadMoreItem as AriaListBoxLoadMoreItem,
  type ComboBoxProps as AriaComboBoxProps,
  type Key,
  type InputProps,
} from 'react-aria-components';
import { Avatar } from '../avatar/Avatar';
import { FieldControl, FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { ListBox } from '../listbox/ListBox';
import { useLiveRegion } from '../live-region/useLiveRegion';
import { type Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { Popover } from '../popover/Popover';
import { useOverlayPressStart } from '../provider/OverlayContainer';
import { rx, type Size } from '../shared';
import { Spinner, type SpinnerStyle } from '../spinner/Spinner';
import { Tag, TagGroup } from '../tag/Tag';

type Mode = 'single' | 'multiple';
type State = NonNullable<ContextType<typeof ComboBoxStateContext>>;
type Value = Key | null | readonly Key[];

/** The key of the row that offers to create what was typed. Never a value. */
const CREATE = 'able-ComboBox-create';

export interface ComboBoxProps<T extends object, M extends Mode = 'single'> extends Omit<AriaComboBoxProps<T, M>, 'children'>, FieldProps {
  /** Paint this text over the current value without changing it. */
  ghostValue?: string;
  placeholder?: string;
  /** Provide a custom popover for the list, such as one prepared before focus. */
  popover?: ComponentType<{ children: ReactNode; 'data-size': Size; offset: number }>;
  /** Render the text input with React Aria’s props and ref, for example to echo typing during a transition. */
  renderInput?: InputProps['render'];
  size?: Size;
  /**
   * Content inside the field before the text: usually an icon. When the
   * options carry `media`, it stands in for the chosen option's media until
   * there is one.
   */
  prefix?: ReactNode;
  /**
   * Content inside the field after the text and before the chevron, with one
   * choice: usually a clear button (`className="able-Field-button"`). Keep it
   * laid out in every state, hidden when it has nothing to do, so the text
   * never reflows.
   */
  suffix?: ReactNode;
  /**
   * `'multiple'` lets people choose several options. Each choice becomes a
   * removable pill in the field, the list stays open, and `value` is an array
   * of keys.
   */
  selectionMode?: M;
  /** Shown in the list when there is nothing to choose from at all. */
  emptyState?: ReactNode;
  /** Shown in the list when nothing matches what was typed. Receives the text. */
  noMatchesState?: (text: string) => ReactNode;
  /**
   * More options are on their way: the list ends with a loading row, and what
   * has arrived stays usable. The field shows a spinner too: in the leading
   * icon or portrait slot when it has one, otherwise in place of the chevron,
   * at the chevron's size. Neither slot changes size.
   */
  isLoading?: boolean;
  /**
   * How the loading spinners are drawn: `ring`, `dots` or `slashes`. Leave it
   * out to follow the kit's `spinner`.
   */
  spinnerVariant?: SpinnerStyle;
  /**
   * Offer to create what was typed when it names no option exactly. The list
   * ends with a "Create" row; choosing it calls this with the text. Add the
   * new option to `items` and to the value yourself.
   */
  onCreate?: (text: string) => void;
  /** The words on the create row. */
  createLabel?: (text: string) => ReactNode;
  /** Replaces the built-in words (empty and no-match text, create row, loading, announcements) for this field; a MessagesProvider translates them everywhere. */
  strings?: Strings<'comboBox'>;
  /** `ListBoxItem` elements, or a function that renders one from an item. */
  children?: ReactNode | ((item: T) => ReactNode);
}

/**
 * A text field that filters a list as you type, for choosing from many
 * options. Escape closes the list and then clears the text.
 *
 * Keys, with one choice or several:
 * - Typing filters the list and highlights the top match (virtual focus, so
 *   it is announced while focus stays in the text).
 * - Enter takes the highlighted option.
 * - Tab takes the top match when there is typed text, then moves on as usual.
 *   With nothing typed, Tab just moves on.
 * - Down and Up move the highlight.
 * - Space toggles the highlighted option, but only when an arrow key last
 *   moved the highlight. After any typed character it is a space again, since
 *   names have spaces in them.
 *
 * With one choice, leaving the field with text that matches nothing puts the
 * last choice back, unless `allowsCustomValue` lets people enter something
 * new. Options with `media` show the chosen one's icon or portrait in the field.
 *
 * With `selectionMode="multiple"` each choice is a pill before the text, and
 * the list stays open to choose more; choosing a ticked option again removes
 * it. Backspace in the empty field removes the last pill; Shift + Tab or a
 * click reaches the pills, where arrow keys move and Delete removes. Every
 * change is announced.
 */
export function ComboBox<T extends object, M extends Mode = 'single'>(props: ComboBoxProps<T, M>) {
  const {
    ghostValue, label, description, errorMessage, necessityIndicator, descriptionDisplay, placeholder, size = 'regular', prefix, suffix,
    popover: Popup = Popover, renderInput, emptyState: emptyOverride, noMatchesState: noMatchesOverride, strings,
    isLoading = false, spinnerVariant, onCreate, createLabel: createOverride, children, className,
    selectionMode, value, defaultValue, selectedKey, defaultSelectedKey, onChange, onSelectionChange, onInputChange, name,
    ...rest
  } = props as ComboBoxProps<T, Mode>;
  const multiple = selectionMode === 'multiple';
  const m = useMessages('comboBox', strings);
  const emptyState = emptyOverride ?? m.empty;
  const noMatchesState = noMatchesOverride ?? m.noMatches;
  const createLabel = createOverride ?? m.create;

  // The value is held here, not in React Aria, so the create row can never become it
  // and every change made by the person can be announced.
  const controlled: Value | undefined = value !== undefined ? value : multiple ? undefined : selectedKey;
  const [inner, setInner] = useState<Value>(() => defaultValue !== undefined ? defaultValue : multiple ? [] : defaultSelectedKey ?? null);
  const current = controlled !== undefined ? controlled : inner;
  const keys = multiple ? (current as readonly Key[]) : [];

  const [typed, setTyped] = useState(rest.inputValue ?? rest.defaultInputValue ?? '');
  const text = rest.inputValue ?? typed;
  const [exact, setExact] = useState(false);
  const state = useRef<State | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [live, announce] = useLiveRegion();

  // Changes the person made are announced once the value has caught up, so a
  // created option is named by its new label.
  const pending = useRef(false);
  const created = useRef('');
  const previous = useRef(current);
  const labelOf = (key: Key) => state.current?.selectionManager.collection.getItem(key)?.textValue || created.current || String(key);
  useEffect(() => {
    const before = previous.current;
    previous.current = current;
    if (!multiple || !pending.current || before === current) return;
    pending.current = false;
    const was = before as readonly Key[];
    const now = current as readonly Key[];
    const added = now.filter((key) => !was.includes(key)).map(labelOf);
    const removed = was.filter((key) => !now.includes(key)).map(labelOf);
    created.current = '';
    const said = [added.length > 0 && m.added(added.join(', ')), removed.length > 0 && m.removed(removed.join(', '))].filter(Boolean);
    if (said.length > 0) announce(said.join('. '));
  });

  // A loading row is not announced by the list itself.
  useEffect(() => {
    if (isLoading && state.current?.isFocused) announce(m.loading);
  }, [isLoading, announce, m.loading]);

  const create = () => {
    const what = (state.current?.inputValue ?? text).trim();
    if (!what || !onCreate) return;
    pending.current = multiple;
    created.current = what;
    onCreate(what);
  };

  const change = (next: Value) => {
    if (Array.isArray(next) ? next.includes(CREATE) : next === CREATE) return create();
    pending.current = multiple;
    setInner(next);
    (onChange as ((value: Value) => void) | undefined)?.(next);
  };

  const remove = (gone: Set<Key>) => {
    const next = keys.filter((key) => !gone.has(key));
    change(next);
    if (next.length === 0) input.current?.focus();
  };

  const canEdit = !rest.isDisabled && !rest.isReadOnly;
  const createPressStart = useOverlayPressStart();
  const showCreate = onCreate != null && canEdit && text.trim() !== '' && !exact;
  const items = rest.items ?? rest.defaultItems;
  const options = typeof children === 'function' ? <AriaCollection items={items}>{children}</AriaCollection> : children;

  return (
    <AriaComboBox
      // With nothing to show, say so: a list that silently vanishes reads as a broken field.
      allowsEmptyCollection={!rest.allowsCustomValue}
      {...(rest as AriaComboBoxProps<T, Mode>)}
      selectionMode={selectionMode}
      value={current as never}
      defaultValue={(defaultValue ?? defaultSelectedKey) as never}
      onChange={change as never}
      onSelectionChange={onSelectionChange && ((key: Key | null) => key !== CREATE && onSelectionChange(key))}
      onInputChange={(next: string) => { setTyped(next); onInputChange?.(next); }}
      // Several choices submit one value each, and nothing at all when there are none.
      name={multiple ? undefined : name}
      className={rx('able-Field able-ComboBox', className)}
      data-size={size}
      data-multiple={multiple || undefined}
    >
      <FieldFrame label={label} description={description} errorMessage={errorMessage} necessityIndicator={necessityIndicator} descriptionDisplay={descriptionDisplay} isRequired={rest.isRequired}>
        <Control
          multiple={multiple}
          prefix={prefix}
          suffix={suffix}
          ghostValue={ghostValue}
          placeholder={placeholder}
          tagsLabel={typeof label === 'string' ? m.chosen(label) : rest['aria-label'] ? m.chosen(rest['aria-label']) : m.chosenUnlabelled}
          keys={keys}
          canEdit={canEdit}
          isDisabled={rest.isDisabled}
          stateRef={state}
          inputRef={input}
          renderInput={renderInput}
          isLoading={isLoading}
          spinnerVariant={spinnerVariant}
          onRemove={remove}
          onExact={onCreate ? setExact : undefined}
        />
      </FieldFrame>
      <Popup offset={6} data-size={size}>
        <List isLoading={isLoading} emptyState={emptyState} noMatchesState={noMatchesState}>
          {options}
          {showCreate && (
            // The typed text is its text value, so whatever filter the field uses keeps it.
            <AriaListBoxItem onPressStart={createPressStart} id={CREATE} textValue={text} className="able-ListBoxItem able-ComboBox-create">
              <span className="able-ListBoxItem-icon able-ComboBox-createIcon" aria-hidden="true"><Icon name="add" /></span>
              <span className="able-ListBoxItem-text"><span className="able-ListBoxItem-label">{createLabel(text.trim())}</span></span>
            </AriaListBoxItem>
          )}
          {isLoading && (
            <AriaListBoxLoadMoreItem isLoading className="able-ListBoxItem able-ComboBox-loading">
              {/* Leads the row in the media column when options have media; otherwise it trails the words, quietly. */}
              <span className="able-ListBoxItem-icon able-ComboBox-loadingIcon" aria-hidden="true"><Spinner aria-label={m.loading} variant={spinnerVariant} /></span>
              <span className="able-ListBoxItem-text">{m.loading}</span>
            </AriaListBoxLoadMoreItem>
          )}
        </List>
      </Popup>
      {multiple && name && keys.map((key) => (
        <input key={String(key)} type="hidden" name={name} value={String(key)} form={rest.form} disabled={rest.isDisabled} />
      ))}
      {/* React Aria hides everything but the text and the list while it is open; the announcements must still be heard. */}
      <span data-live-announcer="">{live}</span>
    </AriaComboBox>
  );
}

/** Says why the list is empty: nothing typed means nothing to choose from; otherwise nothing matched. */
function List({ isLoading, emptyState, noMatchesState, children }: { isLoading: boolean; emptyState: ReactNode; noMatchesState: (text: string) => ReactNode; children: ReactNode }) {
  const state = useContext(ComboBoxStateContext);
  const text = state?.inputValue.trim() ?? '';
  // The loading row is itself the placeholder until the first result.
  if (isLoading && state?.collection.size === 0) return <AriaListBox className="able-ListBox">{children}</AriaListBox>;
  return <ListBox emptyState={text ? noMatchesState(text) : emptyState}>{children}</ListBox>;
}

interface ControlProps {
  renderInput?: InputProps['render'];
  ghostValue?: string;
  multiple: boolean;
  prefix: ReactNode;
  suffix?: ReactNode;
  placeholder?: string;
  tagsLabel: string;
  keys: readonly Key[];
  canEdit: boolean;
  isDisabled?: boolean;
  stateRef: MutableRefObject<State | null>;
  inputRef: MutableRefObject<HTMLInputElement | null>;
  isLoading: boolean;
  spinnerVariant?: SpinnerStyle;
  onRemove: (keys: Set<Key>) => void;
  onExact?: (exact: boolean) => void;
}

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** What the field box holds. It reads React Aria's state, so it lives inside the ComboBox. */
function Control(props: ControlProps) {
  // React Aria renders the children once more, without state, to collect the options. The box has none.
  const state = useContext(ComboBoxStateContext);
  return state ? <ControlBox {...props} state={state} /> : null;
}

function ControlBox({ renderInput, ghostValue, multiple, prefix, suffix, placeholder, tagsLabel, keys, canEdit, isDisabled, stateRef, inputRef, isLoading, spinnerVariant, onRemove, onExact, state }: ControlProps & { state: State }) {
  stateRef.current = state;

  // Every option, not just the ones that match: decides whether the media slot exists,
  // and whether the typed text already names an option.
  const all = state.selectionManager.collection;
  const media = useMemo(() => {
    let kind: 'icon' | 'avatar' | undefined;
    for (const key of all.getKeys()) {
      const node = all.getItem(key);
      const picture = node?.type === 'item' && node.key !== CREATE ? (node.props as { media?: ReactNode } | undefined)?.media : undefined;
      if (picture == null) continue;
      if (isAvatar(picture)) return 'avatar';
      kind = 'icon';
    }
    return kind;
  }, [all]);
  let exact = false;
  if (onExact && state.inputValue.trim()) {
    for (const key of all.getKeys()) {
      const node = all.getItem(key);
      if (node?.type === 'item' && node.key !== CREATE && same(node.textValue, state.inputValue)) { exact = true; break; }
    }
  }
  useLayoutEffect(() => onExact?.(exact), [exact, onExact]);

  // Typed text with matches: the first match is highlighted, so Enter or Tab takes it.
  // React Aria clears the highlight when the text changes, after this runs, so this
  // tries again until the highlight it set has held for this text.
  const typedFor = useRef<string | null>(null);
  const arrowed = useRef(false);
  const manager = state.selectionManager;
  useEffect(() => {
    const typed = state.inputValue;
    if (!state.isOpen || typed.trim() === '' || arrowed.current) return;
    const first = firstMatch(state.collection);
    if (first == null) return;
    if (manager.focusedKey === first && typedFor.current === typed) return;
    if (manager.focusedKey == null || typedFor.current !== typed) {
      typedFor.current = typed;
      manager.setFocusedKey(first);
    }
  });

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      arrowed.current = true;
      return;
    }
    // Space toggles the highlighted option only when an arrow key put the highlight there.
    // After a typed character it is a character: names have spaces in them.
    if (event.key === ' ' && arrowed.current && state.isOpen && manager.focusedKey != null && manager.focusedKey !== CREATE && canEdit) {
      event.preventDefault();
      if (multiple) manager.select(manager.focusedKey);
      else state.commit();
      return;
    }
    if (event.key.length === 1 || event.key === 'Backspace' || event.key === 'Delete') arrowed.current = false;
    if (!multiple || event.key !== 'Backspace' || event.repeat) return;
    if (state.inputValue === '' && keys.length > 0 && canEdit) {
      event.preventDefault();
      onRemove(new Set([keys.at(-1)!]));
    }
  };
  // With nothing typed, Tab just moves on: it never takes an option the arrows were resting on.
  const onKeyDownCapture = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab' || event.target !== inputRef.current) return;
    if (state.inputValue === '' && manager.focusedKey != null) event.stopPropagation();
  };
  // A list opened afresh starts from typing again.
  useEffect(() => {
    if (!state.isOpen) arrowed.current = false;
  }, [state.isOpen]);

  // Where the spinner goes while options load: the leading slot when the field has one, else the chevron's place.
  const leads = (!multiple && media != null) || prefix != null;
  const busy = <span className="able-ComboBox-busy" aria-hidden="true"><Spinner variant={spinnerVariant} /></span>;
  const button = (
    <AriaButton onPressStart={useOverlayPressStart()} className="able-Field-button able-ComboBox-button" data-loading={(isLoading && !leads) || undefined}>
      <Icon name="chevron-down" />
      {isLoading && !leads && busy}
    </AriaButton>
  );
  // A prefix shares its slot with the spinner: both are laid out, one shows, so nothing moves.
  const lead = (content: ReactNode) => (
    <span className="able-ComboBox-lead" data-loading={isLoading || undefined}>
      <span className="able-ComboBox-leadContent">{content}</span>
      {isLoading && busy}
    </span>
  );

  if (multiple) {
    const chosen = state.selectedItems;
    return (
      <FieldControl className="able-TagField-control able-ComboBox-control" data-multiline="" onKeyDownCapture={onKeyDownCapture}>
        <div className="able-ComboBox-values">
          {prefix != null && <span className="able-Field-adornment" data-slot="prefix">{lead(prefix)}</span>}
          {chosen.length > 0 && (
            <TagGroup
              className="able-TagField-tags"
              aria-label={tagsLabel}
              // The pills are the value: they stay readable while the list is open.
              data-react-aria-top-layer=""
              onRemove={canEdit ? onRemove : undefined}
              disabledKeys={isDisabled ? keys : undefined}
            >
              {chosen.map((node) => {
                const picture = (node.props as { media?: ReactNode } | undefined)?.media;
                return (
                  <Tag key={node.key} id={node.key} textValue={node.textValue}>
                    {picture != null && <span className="able-ComboBox-tagMedia" aria-hidden="true">{picture}</span>}
                    <span className="able-TagField-text">{node.textValue}</span>
                  </Tag>
                );
              })}
            </TagGroup>
          )}
          <AriaInput
            render={renderInput}
            ref={inputRef}
            className="able-Field-input able-TagField-input"
            placeholder={chosen.length === 0 ? placeholder : undefined}
            onKeyDown={onKeyDown}
          />
        </div>
        {button}
        {ghostValue != null && <FieldGhost value={ghostValue} />}
      </FieldControl>
    );
  }

  // The chosen option's media, while the text still names it. The slot is kept
  // whenever options have media, so the text never moves.
  const selected = state.selectedItem;
  const picture = (selected?.props as { media?: ReactNode } | undefined)?.media;
  const showsChoice = picture != null && selected != null && state.inputValue === selected.textValue;
  return (
    <FieldControl className="able-ComboBox-control" onKeyDownCapture={onKeyDownCapture}>
      {media ? (
        <span className="able-Field-adornment able-ComboBox-media" data-slot="prefix" data-kind={media} aria-hidden="true">
          {lead(showsChoice ? picture : prefix ?? <span className="able-ComboBox-placeholder" />)}
        </span>
      ) : prefix != null && <span className="able-Field-adornment" data-slot="prefix">{lead(prefix)}</span>}
      <AriaInput render={renderInput} ref={inputRef} className="able-Field-input" placeholder={placeholder} onKeyDown={onKeyDown} />
      {/* The suffix's buttons are its own: not the list toggle, and not named by the field's label. */}
      {suffix != null && <ButtonContext.Provider value={null}>{suffix}</ButtonContext.Provider>}
      {button}
      {ghostValue != null && <FieldGhost value={ghostValue} />}
    </FieldControl>
  );
}

/** The first option in what the list shows now: the best match for the text. Never the create or loading row. */
function firstMatch(collection: State['collection']): Key | null {
  for (const node of collection) {
    if (node.type === 'item' && node.key !== CREATE) return node.key;
    if (node.type === 'section') {
      for (const child of collection.getChildren?.(node.key) ?? []) if (child.type === 'item') return child.key;
    }
  }
  return null;
}

function isAvatar(node: ReactNode): boolean {
  return Children.toArray(node).some((child) => isValidElement(child) && child.type === Avatar);
}

ComboBox.ghostValue = 'text' as const;
