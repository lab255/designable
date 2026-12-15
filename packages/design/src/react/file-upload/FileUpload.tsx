'use client';

import { useEffect, useId, useRef, useState, type ClipboardEvent, type ReactNode } from 'react';
import {
  FieldErrorContext,
  FileTrigger,
  isFileDropItem,
  LabelContext,
  Provider,
  TextContext,
  useDrop,
  useLocale,
} from 'react-aria-components';
import { Button } from '../button/Button';
import { FieldFrame, type FieldProps } from '../field/Field';
import { Icon } from '../icon/Icon';
import { useLiveRegion } from '../live-region/useLiveRegion';
import { ProgressBar } from '../progress-bar/ProgressBar';
import { cx } from '../shared';
import type { UploadItem } from './useFileUpload';

export interface FileUploadProps extends Omit<FieldProps, 'errorMessage'> {
  /** The files so far, newest last. `useFileUpload` keeps this list for you. */
  files: UploadItem[];
  /** Called with the files that passed `accept`, `maxSize` and `maxFiles`. */
  onSelect: (files: File[]) => void;
  onRemove: (id: string) => void;
  /** Offers "Try again" on a file that failed. */
  onRetry?: (id: string) => void;
  /** MIME types or extensions: `['image/*', '.pdf']`. */
  accept?: string[];
  /** The largest file allowed, in bytes. */
  maxSize?: number;
  /** The most files allowed. `1` takes a single file. */
  maxFiles?: number;
  /** On a phone, open the camera straight away. */
  camera?: 'user' | 'environment';
  /** The button's text. Defaults to "Choose a file" or "Choose files". */
  buttonLabel?: string;
  /** Names the field in a native form. Its value is the ids of the uploaded files. */
  name?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  isInvalid?: boolean;
  errorMessage?: ReactNode;
  className?: string;
}

const matches = (file: File, accept: string[]) =>
  accept.some((type) =>
    type.startsWith('.')
      ? file.name.toLowerCase().endsWith(type.toLowerCase())
      : type.endsWith('/*')
        ? file.type.startsWith(type.slice(0, -1))
        : file.type === type);

/** "JPG, PNG or PDF", from what `accept` lists. */
function describeTypes(accept: string[]): string {
  const names = accept.map((type) => (type.endsWith('/*') ? `any ${type.slice(0, -2)}` : type.replace(/^.*[./]/, '').replace('jpeg', 'jpg').toUpperCase()));
  return new Intl.ListFormat('en', { type: 'disjunction' }).format([...new Set(names)]);
}

/** "733 bytes", "890 kB", "2.4 MB". The short form of a byte has no plural, so bytes are spelled out. */
function formatSize(bytes: number, locale: string): string {
  const [value, unit] = bytes >= 1e6 ? [bytes / 1e6, 'megabyte'] : bytes >= 1e3 ? [bytes / 1e3, 'kilobyte'] : [bytes, 'byte'];
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: unit === 'byte' ? 'long' : 'short', maximumFractionDigits: unit === 'megabyte' ? 1 : 0 }).format(value);
}

/**
 * Add files with a button, by dropping them, or by pasting while the button
 * has focus. The button does everything the others do: dragging is only a
 * shortcut.
 *
 * Each file has its own row with its progress, its own error and a way to
 * try again, so one bad file never holds up the rest. A file that breaks a
 * rule is refused by name with the rule it broke. Finishing, failing and
 * removal are announced.
 */
export function FileUpload({
  label, description, errorMessage, necessityIndicator,
  files, onSelect, onRemove, onRetry, accept, maxSize, maxFiles = Infinity, camera,
  buttonLabel = maxFiles === 1 ? 'Choose a file' : 'Choose files',
  name, isRequired, isDisabled, isInvalid, className,
}: FileUploadProps) {
  const { locale } = useLocale();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const [refused, setRefused] = useState<string[]>([]);
  const [live, announce] = useLiveRegion();

  const uploaded = files.filter((file) => file.status === 'done');
  const isFull = files.length >= maxFiles;
  const canAdd = !isDisabled && !isFull;

  const take = (chosen: File[]) => {
    const problems: string[] = [];
    const good: File[] = [];
    for (const file of chosen) {
      if (accept && !matches(file, accept)) problems.push(`${file.name} is not ${describeTypes(accept)}.`);
      else if (maxSize && file.size > maxSize) problems.push(`${file.name} is ${formatSize(file.size, locale)}. The limit is ${formatSize(maxSize, locale)}.`);
      else if (files.length + good.length >= maxFiles) problems.push(`${file.name} was not added. The limit is ${maxFiles} ${maxFiles === 1 ? 'file' : 'files'}.`);
      else good.push(file);
    }
    setRefused(problems);
    if (good.length > 0) onSelect(good);
    const said = [good.length > 0 && `Adding ${good.map((file) => file.name).join(', ')}`, ...problems].filter(Boolean).join('. ');
    if (said) announce(said);
  };

  const { dropProps, isDropTarget } = useDrop({
    ref: zone,
    isDisabled: !canAdd,
    getDropOperation: (types) => (!accept || accept.some((type) => type.startsWith('.') || type.endsWith('/*') || types.has(type)) ? 'copy' : 'cancel'),
    onDrop: async ({ items }) => take(await Promise.all(items.filter(isFileDropItem).map((item) => item.getFile()))),
  });

  const onPaste = (event: ClipboardEvent) => {
    const pasted = Array.from(event.clipboardData.files);
    if (pasted.length === 0 || !canAdd) return;
    event.preventDefault();
    take(pasted);
  };

  // Say when a file finishes or fails: it can happen long after focus has moved on.
  const before = useRef(new Map(files.map((file) => [file.id, file.status])));
  useEffect(() => {
    const news = files.flatMap((file) => {
      const last = before.current.get(file.id);
      if (last === file.status) return [];
      if (file.status === 'done' && last) return [`${file.name} uploaded`];
      return file.status === 'error' ? [`${file.name} failed. ${file.error ?? ''}`] : [];
    });
    before.current = new Map(files.map((file) => [file.id, file.status]));
    if (news.length > 0) announce(news.join('. '));
  }, [files, announce]);

  // Take part in native form validation, like every other field.
  const isBusy = files.some((file) => file.status === 'queued' || file.status === 'uploading');
  const missing = isDisabled ? '' : isBusy ? 'Wait for the files to finish uploading.' : isRequired && uploaded.length === 0 ? 'Add a file.' : '';
  const [isRefusedByForm, setRefusedByForm] = useState(false);
  useEffect(() => { hidden.current?.setCustomValidity(missing); }, [missing]);
  useEffect(() => {
    const input = hidden.current;
    if (!input) return;
    const onInvalid = (event: Event) => {
      setRefusedByForm(true);
      const first = Array.from(input.form?.elements ?? []).find((element) => !(element as HTMLInputElement).validity?.valid);
      if (!event.defaultPrevented && first === input) trigger.current?.focus();
      event.preventDefault();
    };
    input.addEventListener('invalid', onInvalid);
    return () => input.removeEventListener('invalid', onInvalid);
  }, []);
  useEffect(() => { if (!missing) setRefusedByForm(false); }, [missing]);

  const formError = isRefusedByForm && missing ? (isBusy ? missing : errorMessage ?? missing) : isInvalid ? errorMessage : undefined;
  const shown = refused.length > 0 ? refused.map((text) => <span key={text} className="able-FileUpload-refusal">{text}</span>) : formError;
  const hasError = shown != null;

  const removeFile = (index: number) => {
    const file = files[index]!;
    onRemove(file.id);
    setRefused([]);
    announce(`${file.name} removed`);
    // The button that was pressed is going: hand focus to its neighbour, or back to the start.
    const buttons = root.current?.querySelectorAll<HTMLElement>('.able-FileUpload-remove') ?? [];
    const neighbour = buttons[index + 1] ?? buttons[index - 1];
    if (neighbour) neighbour.focus();
    else requestAnimationFrame(() => trigger.current?.focus());
  };

  return (
    <Provider
      values={[
        [LabelContext, { id: `${id}-label`, elementType: 'span' }],
        [TextContext, { slots: { description: { id: `${id}-description` }, errorMessage: { id: `${id}-error` } } }],
        [FieldErrorContext, { isInvalid: hasError, validationErrors: [], validationDetails: { ...VALID, valid: !hasError } }],
      ]}
    >
      <div
        ref={root}
        role="group"
        aria-labelledby={label != null ? `${id}-label` : undefined}
        className={cx('able-Field able-FileUpload', className)}
        data-invalid={hasError || undefined}
        data-disabled={isDisabled || undefined}
        onPaste={onPaste}
      >
        <FieldFrame label={label} description={description} errorMessage={shown} necessityIndicator={necessityIndicator} isRequired={isRequired}>
          <div
            {...dropProps}
            ref={zone}
            className="able-FileUpload-zone"
            data-drop-target={isDropTarget || undefined}
            data-full={isFull || undefined}
          >
            <Icon name="upload" className="able-FileUpload-glyph" />
            {isFull ? (
              <span className="able-FileUpload-hint">{maxFiles === 1 ? 'Remove the file to choose another.' : `${files.length} of ${maxFiles} files added.`}</span>
            ) : (
              <>
                <FileTrigger
                  acceptedFileTypes={accept}
                  allowsMultiple={maxFiles > 1}
                  defaultCamera={camera}
                  onSelect={(list) => list && take(Array.from(list))}
                >
                  <Button
                    ref={trigger}
                    isDisabled={isDisabled}
                    aria-describedby={cx(description != null && !hasError && `${id}-description`, hasError && `${id}-error`) || undefined}
                  >
                    {buttonLabel}
                  </Button>
                </FileTrigger>
                <span className="able-FileUpload-hint" aria-hidden="true">{isDropTarget ? 'Drop to add' : maxFiles === 1 ? 'or drop it here' : 'or drop them here'}</span>
              </>
            )}
          </div>
        </FieldFrame>
        <input ref={hidden} type="text" hidden readOnly={false} name={name} value={uploaded.map((file) => file.id).join(',')} onChange={() => {}} disabled={isDisabled} />

        {files.length > 0 && (
          <ul className="able-FileUpload-list" role="list" aria-label="Files">
            {files.map((file, index) => (
              <li key={file.id} className="able-FileUpload-file" data-status={file.status}>
                <span className="able-FileUpload-thumb" aria-hidden="true">
                  {file.previewUrl ? <img src={file.previewUrl} alt="" /> : <Icon name="file" />}
                </span>
                <div className="able-FileUpload-info">
                  <span className="able-FileUpload-name">{file.name}</span>
                  <span className="able-FileUpload-meta">
                    {file.status === 'done' && <><Icon name="success" size="small" /> Uploaded, {formatSize(file.size, locale)}</>}
                    {file.status === 'error' && <><Icon name="danger" size="small" /> {file.error}</>}
                    {file.status === 'queued' && <>Waiting, {formatSize(file.size, locale)}</>}
                    {file.status === 'uploading' && <>Uploading{file.progress != null && `, ${Math.round(file.progress)}%`} of {formatSize(file.size, locale)}</>}
                  </span>
                  {file.status === 'uploading' && (
                    <ProgressBar aria-label={`Uploading ${file.name}`} value={file.progress} isIndeterminate={file.progress == null} showValue={false} />
                  )}
                </div>
                <div className="able-FileUpload-actions">
                  {file.status === 'error' && onRetry && (
                    <Button variant="ghost" iconOnly aria-label={`Try again: ${file.name}`} onPress={() => { onRetry(file.id); root.current?.querySelectorAll<HTMLElement>('.able-FileUpload-remove')[index]?.focus(); }}>
                      <Icon name="retry" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    iconOnly
                    isDisabled={isDisabled}
                    className="able-FileUpload-remove"
                    aria-label={`${file.status === 'uploading' ? 'Cancel' : 'Remove'} ${file.name}`}
                    onPress={() => removeFile(index)}
                  >
                    <Icon name="close" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
        {live}
      </div>
    </Provider>
  );
}

const VALID = {
  badInput: false, customError: false, patternMismatch: false, rangeOverflow: false, rangeUnderflow: false,
  stepMismatch: false, tooLong: false, tooShort: false, typeMismatch: false, valueMissing: false, valid: true,
} satisfies Record<keyof ValidityState, boolean>;
