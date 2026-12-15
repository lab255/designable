'use client';

import { useId, useRef, useState, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import {
  Input as AriaInput,
  TextField as AriaTextField,
  useLocale,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import { FieldControl, FieldError, FieldHelp, FieldLabelRow, necessityOf, type FieldProps } from '../field/Field';
import { useLiveRegion } from '../live-region/useLiveRegion';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { rx, type Size } from '../shared';
import { Tag, TagGroup } from '../tag/Tag';

export interface TagFieldProps extends Omit<AriaTextFieldProps, 'children' | 'value' | 'defaultValue' | 'onChange' | 'validate' | 'type' | 'name'>, FieldProps {
  value?: string[];
  defaultValue?: string[];
  onChange?: (tags: string[]) => void;
  /** Submits each tag under this name in a native form. */
  name?: string;
  placeholder?: string;
  size?: Size;
  /** Return what is wrong with a tag to refuse it. The text stays in the field to be fixed. */
  validateTag?: (tag: string) => ReactNode | null | undefined;
  /** The most tags allowed. */
  maxTags?: number;
  /** Replaces the field's built-in words. */
  strings?: Strings<'tagField'>;
}

/**
 * A list built by typing: recipients, labels, part numbers. Enter or a comma
 * adds what was typed, and so does leaving the field, so nothing is lost. A
 * pasted list is split into tags.
 *
 * Backspace in the empty field removes the last tag; Shift + Tab or a click
 * goes to the tags, where arrow keys move and Delete removes. Everything
 * added or removed is announced.
 */
export function TagField({
  label, description, errorMessage, necessityIndicator, descriptionDisplay = 'inline', placeholder, size = 'regular',
  value, defaultValue = [], onChange, name, validateTag, maxTags = Infinity, strings,
  className, isRequired, isInvalid, isDisabled, isReadOnly, onBlur, ...rest
}: TagFieldProps) {
  const m = useMessages('tagField', strings);
  const { locale } = useLocale();
  const display = label != null ? descriptionDisplay : 'inline';
  const [inner, setInner] = useState(defaultValue);
  const [draft, setDraft] = useState('');
  const [problem, setProblem] = useState<ReactNode>(null);
  const [live, announce] = useLiveRegion();
  const input = useRef<HTMLInputElement>(null);
  const labelId = useId();
  const tags = value ?? inner;

  const change = (next: string[]) => {
    setInner(next);
    onChange?.(next);
  };

  /** Adds what it can and returns the text it had to refuse. */
  const add = (texts: string[]): string => {
    const next = [...tags];
    const added: string[] = [];
    const refused: string[] = [];
    let reason: ReactNode = null;
    for (const raw of texts) {
      const tag = raw.trim();
      if (!tag) continue;
      const wrong = next.some((other) => other.toLowerCase() === tag.toLowerCase())
        ? m.duplicate(tag)
        : next.length >= maxTags
          ? m.full(maxTags, locale)
          : validateTag?.(tag);
      if (wrong) {
        refused.push(tag);
        reason ??= wrong;
      } else {
        next.push(tag);
        added.push(tag);
      }
    }
    if (added.length > 0) {
      change(next);
      announce(m.added(added));
    }
    setProblem(reason);
    setDraft(refused.join(', '));
    return refused.join(', ');
  };

  const remove = (gone: string[]) => {
    const next = tags.filter((tag) => !gone.includes(tag));
    change(next);
    setProblem(null);
    announce(m.removed(gone));
    if (next.length === 0) input.current?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if ((event.key === 'Enter' && draft.trim()) || event.key === ',') {
      event.preventDefault();
      add([draft]);
    } else if (event.key === 'Backspace' && draft === '' && tags.length > 0 && !event.repeat && !isReadOnly) {
      event.preventDefault();
      remove(tags.slice(-1));
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const parts = event.clipboardData.getData('text').split(/[,;\t\n\r]+/).filter((part) => part.trim());
    if (parts.length < 2) return;
    event.preventDefault();
    add(parts);
  };

  const canEdit = !isDisabled && !isReadOnly;
  return (
    <AriaTextField
      {...rest}
      value={draft}
      onChange={(text) => { setDraft(text); if (problem) setProblem(null); }}
      onBlur={(event) => { if (draft.trim()) add([draft]); onBlur?.(event); }}
      isRequired={isRequired && tags.length === 0}
      isInvalid={isInvalid || problem != null || undefined}
      isDisabled={isDisabled}
      isReadOnly={isReadOnly}
      autoComplete={rest.autoComplete ?? 'off'}
      className={rx('able-Field able-TagField', className)}
      data-size={size}
    >
      {label != null && <FieldLabelRow id={labelId} necessity={necessityOf(necessityIndicator, isRequired)} tip={display === 'tip' ? description : undefined}>{label}</FieldLabelRow>}
      <FieldControl className="able-TagField-control" data-multiline="">
        {tags.length > 0 && (
          <TagGroup
            className="able-TagField-tags"
            aria-label={typeof label === 'string' ? m.list(label) : rest['aria-label'] ?? m.listUnlabelled}
            onRemove={canEdit ? (keys) => remove([...keys].map(String)) : undefined}
            disabledKeys={isDisabled ? tags : undefined}
          >
            {tags.map((tag) => <Tag key={tag} id={tag} textValue={tag}><span className="able-TagField-text">{tag}</span></Tag>)}
          </TagGroup>
        )}
        <AriaInput
          ref={input}
          className="able-Field-input able-TagField-input"
          placeholder={tags.length === 0 ? placeholder : undefined}
          onKeyDown={onKeyDown}
          onPaste={onPaste}
          enterKeyHint="enter"
        />
      </FieldControl>
      {description != null && <FieldHelp display={display}>{description}</FieldHelp>}
      <FieldError>{problem ?? errorMessage}</FieldError>
      {name && tags.map((tag) => <input key={tag} type="hidden" name={name} value={tag} disabled={isDisabled} />)}
      {live}
    </AriaTextField>
  );
}
