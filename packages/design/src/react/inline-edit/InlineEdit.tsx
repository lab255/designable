'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import {
  Button as AriaButton,
  Group as AriaGroup,
  Input as AriaInput,
  TextField as AriaTextField,
} from 'react-aria-components';
import { Button } from '../button/Button';
import { FieldError } from '../field/Field';
import { Icon } from '../icon/Icon';
import { useLiveRegion } from '../live-region/useLiveRegion';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { cx } from '../shared';

export interface InlineEditProps {
  /** Preview text at rest and hint in an empty editor. Never used as the draft. */
  ghostValue?: string;
  /** Start with a draft when the editor mounts. */
  initialDraft?: string;
  /** Called when editing begins or ends, including unmount. */
  onEditingChange?: (editing: boolean) => void;
  /** What is being edited: "Project name". Announced, and shown when `showLabel` is set. */
  label: string;
  /** Show the label above the value. */
  showLabel?: boolean;
  value: string;
  /**
   * Save the new value. Return a promise and the field stays open and busy
   * until it settles; reject with an `Error` to show its message and keep
   * what was typed.
   */
  onSave: (value: string) => void | Promise<void>;
  /** Return what is wrong with a value to refuse it. */
  validate?: (value: string) => string | null | undefined;
  /** Shown when the value is empty: "Add a description". */
  placeholder?: string;
  /** `title` for the name of the thing the page is about; `body` for a property of it. */
  look?: 'body' | 'title';
  isRequired?: boolean;
  isDisabled?: boolean;
  /** Replaces the control's built-in words. */
  strings?: Strings<'inlineEdit'>;
  className?: string;
}

/**
 * Text that can be edited where it stands. Press it, or press Enter on it,
 * to edit; Enter or leaving the field saves and Escape puts the old value
 * back. The text does not move between the two.
 *
 * Use it for one value people rename now and then. For several fields that
 * are saved together, use a Form.
 */
export function InlineEdit({
  ghostValue,
  initialDraft, onEditingChange, label, showLabel, value, onSave, validate, placeholder: emptyText, look = 'body', isRequired, isDisabled, strings, className,
}: InlineEditProps) {
  const m = useMessages('inlineEdit', strings);
  const placeholder = emptyText ?? m.placeholder;
  const [draft, setDraft] = useState<string | null>(isDisabled ? null : initialDraft ?? null);
  const [problem, setProblem] = useState<ReactNode>(null);
  const [isSaving, setSaving] = useState(false);
  const [live, announce] = useLiveRegion();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const returnsFocus = useRef(false);
  const isEditing = draft !== null;

  const notify = useRef(onEditingChange);
  notify.current = onEditingChange;
  useLayoutEffect(() => {
    if (!isEditing) return;
    notify.current?.(true);
    return () => notify.current?.(false);
  }, [isEditing]);

  // The value is only visible again once the closed state has rendered, which after
  // an awaited save can be later than the next frame.
  useLayoutEffect(() => {
    if (isEditing || !returnsFocus.current) return;
    returnsFocus.current = false;
    trigger.current?.focus();
  }, [isEditing]);

  const close = (message: string, returnFocus: boolean) => {
    setDraft(null);
    setProblem(null);
    announce(message);
    // Someone who moved on while it saved is left where they are.
    returnsFocus.current = returnFocus && !!root.current?.contains(document.activeElement);
  };

  const save = async (returnFocus: boolean) => {
    if (draft === null || isSaving) return;
    const next = draft.trim();
    if (draft === value || next === value) return close(m.unchanged, returnFocus);
    const wrong = isRequired && !next ? m.required(label) : validate?.(next);
    if (wrong) {
      setProblem(wrong);
      return;
    }
    try {
      const saving = onSave(next);
      if (saving) {
        setSaving(true);
        announce(m.saving, { delay: 500 });
        await saving;
      }
      setSaving(false);
      close(m.saved(label), returnFocus);
    } catch (error) {
      setSaving(false);
      setProblem(error instanceof Error && error.message ? error.message : m.failed);
      input.current?.focus();
    }
  };

  return (
    <div
      ref={root}
      className={cx('able-InlineEdit', className)}
      data-look={look}
      data-editing={isEditing || undefined}
      onBlur={(event) => {
        if (isEditing && problem == null && !event.currentTarget.contains(event.relatedTarget) && document.hasFocus()) void save(false);
      }}
    >
      {showLabel && <span className="able-Field-label" aria-hidden="true">{label}</span>}
      <AriaButton
        ref={trigger}
        className="able-InlineEdit-value"
        aria-labelledby={`${id}-verb ${id}-text`}
        isDisabled={isDisabled}
        onPress={() => setDraft(value)}
      >
        <span id={`${id}-verb`} hidden>{m.edit(label)}</span>
        <span id={`${id}-text`} className="able-InlineEdit-text" data-placeholder={value ? undefined : ''}>
          <span>{value || placeholder}</span>
          {ghostValue != null && <span aria-hidden className="able-InlineEdit-ghost" data-ghost-value={ghostValue} />}
        </span>
        <Icon name="edit" className="able-InlineEdit-pencil" />
      </AriaButton>
      {isEditing && (
        <AriaTextField
          aria-label={label}
          value={draft}
          onChange={(text) => { setDraft(text); setProblem(null); }}
          isInvalid={problem != null}
          isReadOnly={isSaving}
          isRequired={isRequired}
          validationBehavior="aria"
          autoFocus
          className="able-InlineEdit-field"
          onKeyDown={(event) => {
            if (event.key === 'Enter') { event.preventDefault(); void save(true); }
            else if (event.key === 'Escape' && !isSaving) { event.preventDefault(); close(m.discarded, true); }
            else event.continuePropagation();
          }}
        >
          <AriaGroup className="able-InlineEdit-control">
            <AriaInput ref={input} className="able-Field-input able-InlineEdit-input" placeholder={ghostValue ?? placeholder} enterKeyHint="done" onFocus={(event) => event.currentTarget.select()} />
          </AriaGroup>
          <div className="able-InlineEdit-actions">
            <Button size="small" iconOnly variant="soft" aria-label={m.save} isPending={isSaving} onPress={() => void save(true)}><Icon name="check" /></Button>
            <Button size="small" iconOnly variant="ghost" aria-label={m.cancel} isDisabled={isSaving} onPress={() => close(m.discarded, true)}><Icon name="close" /></Button>
          </div>
          <FieldError className="able-InlineEdit-error">{problem}</FieldError>
        </AriaTextField>
      )}
      {live}
    </div>
  );
}

InlineEdit.ghostValue = 'text' as const;
