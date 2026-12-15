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
import { cx } from '../shared';

export interface InlineEditProps {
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
  label, showLabel, value, onSave, validate, placeholder = 'Add text', look = 'body', isRequired, isDisabled, className,
}: InlineEditProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const [problem, setProblem] = useState<ReactNode>(null);
  const [isSaving, setSaving] = useState(false);
  const [live, announce] = useLiveRegion();
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const returnsFocus = useRef(false);
  const isEditing = draft !== null;

  // The value only exists again once the closed state has rendered, which after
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
    if (next === value) return close('No change', returnFocus);
    const wrong = isRequired && !next ? `Enter a ${label.toLowerCase()}.` : validate?.(next);
    if (wrong) {
      setProblem(wrong);
      return;
    }
    try {
      const saving = onSave(next);
      if (saving) {
        setSaving(true);
        announce('Saving', { delay: 500 });
        await saving;
      }
      setSaving(false);
      close(`${label} saved`, returnFocus);
    } catch (error) {
      setSaving(false);
      setProblem(error instanceof Error && error.message ? error.message : 'It was not saved. Try again.');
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
      {isEditing ? (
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
            else if (event.key === 'Escape' && !isSaving) { event.preventDefault(); close('Change discarded', true); }
            else event.continuePropagation();
          }}
        >
          <AriaGroup className="able-InlineEdit-control">
            <AriaInput ref={input} className="able-Field-input able-InlineEdit-input" placeholder={placeholder} enterKeyHint="done" onFocus={(event) => event.currentTarget.select()} />
          </AriaGroup>
          <div className="able-InlineEdit-actions">
            <Button size="small" iconOnly variant="soft" aria-label="Save" isPending={isSaving} onPress={() => void save(true)}><Icon name="check" /></Button>
            <Button size="small" iconOnly variant="ghost" aria-label="Cancel" isDisabled={isSaving} onPress={() => close('Change discarded', true)}><Icon name="close" /></Button>
          </div>
          <FieldError className="able-InlineEdit-error">{problem}</FieldError>
        </AriaTextField>
      ) : (
        <AriaButton
          ref={trigger}
          className="able-InlineEdit-value"
          aria-labelledby={`${id}-verb ${id}-text`}
          isDisabled={isDisabled}
          onPress={() => setDraft(value)}
        >
          <span id={`${id}-verb`} hidden>{`Edit ${label}:`}</span>
          <span id={`${id}-text`} className="able-InlineEdit-text" data-placeholder={value ? undefined : ''}>{value || placeholder}</span>
          <Icon name="edit" className="able-InlineEdit-pencil" />
        </AriaButton>
      )}
      {live}
    </div>
  );
}
