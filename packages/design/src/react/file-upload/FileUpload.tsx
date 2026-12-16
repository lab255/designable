'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type ClipboardEvent, type ReactNode } from 'react';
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
import type { MessageCatalogue, Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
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
  /** Replaces the field's built-in words. */
  strings?: Strings<'fileUpload'>;
  /**
   * How the drop area lays out its picture, words and button.
   * - `horizontal`: in a row, for a wide form.
   * - `vertical`: the picture above, the words centred, the button below, for a narrow column or a tall drop area.
   * - `auto` (default): vertical when the area is narrow or taller than it is wide, otherwise horizontal.
   */
  orientation?: 'horizontal' | 'vertical' | 'auto';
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
function describeTypes(accept: string[], m: MessageCatalogue['fileUpload'], locale: string): string {
  const names = accept.map((type) => (type.endsWith('/*') ? m.anyKind(type.slice(0, -2)) : type.replace(/^.*[./]/, '').replace('jpeg', 'jpg').toUpperCase()));
  return new Intl.ListFormat(locale, { type: 'disjunction' }).format([...new Set(names)]);
}

/** "733 bytes", "890 kB", "2.4 MB". The short form of a byte has no plural, so bytes are spelled out. */
function formatSize(bytes: number, locale: string): string {
  const [value, unit] = bytes >= 1e6 ? [bytes / 1e6, 'megabyte'] : bytes >= 1e3 ? [bytes / 1e3, 'kilobyte'] : [bytes, 'byte'];
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: unit === 'byte' ? 'long' : 'short', maximumFractionDigits: unit === 'megabyte' ? 1 : 0 }).format(value);
}

const formatPercent = (percent: number, locale: string) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 }).format(percent / 100);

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
  buttonLabel, name, isRequired, isDisabled, isInvalid, strings, orientation = 'auto', className,
}: FileUploadProps) {
  const m = useMessages('fileUpload', strings);
  const { locale } = useLocale();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const hidden = useRef<HTMLInputElement>(null);
  const [refused, setRefused] = useState<string[]>([]);
  const [live, announce] = useLiveRegion();

  // Narrow is a container query and needs no script. Tall depends on a height set from outside,
  // which no query can read without fixing the area's height, so it is measured.
  const [isTall, setTall] = useState(false);
  useLayoutEffect(() => {
    const el = zone.current;
    if (orientation !== 'auto' || !el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setTall(el.offsetHeight > el.offsetWidth);
    // Once before the first paint, so a tall area never shows the row first.
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [orientation]);

  const uploaded = files.filter((file) => file.status === 'done');
  const isFull = files.length >= maxFiles;
  const canAdd = !isDisabled && !isFull;

  const take = (chosen: File[]) => {
    const problems: string[] = [];
    const good: File[] = [];
    for (const file of chosen) {
      if (accept && !matches(file, accept)) problems.push(m.wrongType(file.name, describeTypes(accept, m, locale)));
      else if (maxSize && file.size > maxSize) problems.push(m.tooBig(file.name, formatSize(file.size, locale), formatSize(maxSize, locale)));
      else if (files.length + good.length >= maxFiles) problems.push(m.tooMany(file.name, maxFiles, locale));
      else good.push(file);
    }
    setRefused(problems);
    if (good.length > 0) onSelect(good);
    const said = [good.length > 0 && m.adding(good.map((file) => file.name)), ...problems].filter(Boolean).join(' ');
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
  const words = useRef(m);
  useEffect(() => { words.current = m; });
  const before = useRef(new Map(files.map((file) => [file.id, file.status])));
  useEffect(() => {
    const news = files.flatMap((file) => {
      const last = before.current.get(file.id);
      if (last === file.status) return [];
      if (file.status === 'done' && last) return [words.current.finished(file.name)];
      return file.status === 'error' ? [words.current.failed(file.name, file.error ?? words.current.unknownError)] : [];
    });
    before.current = new Map(files.map((file) => [file.id, file.status]));
    if (news.length > 0) announce(news.join(' '));
  }, [files, announce]);

  // Take part in native form validation, like every other field.
  const isBusy = files.some((file) => file.status === 'queued' || file.status === 'uploading');
  const missing = isDisabled ? '' : isBusy ? m.busy : isRequired && uploaded.length === 0 ? m.missing : '';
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
    announce(m.removed(file.name));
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
            data-orientation={orientation}
            data-tall={(orientation === 'auto' && isTall) || undefined}
          >
            <div className="able-FileUpload-content">
              <Icon name="upload" className="able-FileUpload-glyph" />
              {isFull ? (
                <span className="able-FileUpload-hint">{maxFiles === 1 ? m.removeFirst : m.full(files.length, maxFiles, locale)}</span>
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
                      {buttonLabel ?? (maxFiles === 1 ? m.chooseOne : m.chooseMany)}
                    </Button>
                  </FileTrigger>
                  <span className="able-FileUpload-hint" aria-hidden="true">
                    {isDropTarget ? m.drop : (
                      // After the button, "or drop it here"; above it, when stacked, "Drop a file here".
                      <>
                        <span className="able-FileUpload-hintAfter">{maxFiles === 1 ? m.dropOne : m.dropMany}</span>
                        <span className="able-FileUpload-hintAbove">{maxFiles === 1 ? m.dropOneAbove : m.dropManyAbove}</span>
                      </>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>
        </FieldFrame>
        <input ref={hidden} type="text" hidden readOnly={false} name={name} value={uploaded.map((file) => file.id).join(',')} onChange={() => {}} disabled={isDisabled} />

        {files.length > 0 && (
          <ul className="able-FileUpload-list" role="list" aria-label={m.list}>
            {files.map((file, index) => (
              <li key={file.id} className="able-FileUpload-file" data-status={file.status}>
                <span className="able-FileUpload-thumb" aria-hidden="true">
                  {file.previewUrl ? <img src={file.previewUrl} alt="" /> : <Icon name="file" />}
                </span>
                <div className="able-FileUpload-info">
                  <span className="able-FileUpload-name">{file.name}</span>
                  <span className="able-FileUpload-meta">
                    {file.status === 'done' && <><Icon name="success" size="small" /> {m.done(formatSize(file.size, locale))}</>}
                    {file.status === 'error' && <><Icon name="danger" size="small" /> {file.error ?? m.unknownError}</>}
                    {file.status === 'queued' && m.waiting(formatSize(file.size, locale))}
                    {file.status === 'uploading' && m.uploading(formatSize(file.size, locale), file.progress == null ? undefined : formatPercent(file.progress, locale))}
                  </span>
                  {file.status === 'uploading' && (
                    <ProgressBar aria-label={m.progress(file.name)} value={file.progress} isIndeterminate={file.progress == null} showValue={false} />
                  )}
                </div>
                <div className="able-FileUpload-actions">
                  {file.status === 'error' && onRetry && (
                    <Button variant="ghost" iconOnly aria-label={m.retry(file.name)} onPress={() => { onRetry(file.id); root.current?.querySelectorAll<HTMLElement>('.able-FileUpload-remove')[index]?.focus(); }}>
                      <Icon name="retry" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    iconOnly
                    isDisabled={isDisabled}
                    className="able-FileUpload-remove"
                    aria-label={file.status === 'uploading' ? m.cancel(file.name) : m.remove(file.name)}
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
