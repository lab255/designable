'use client';

import { useCallback, useEffect, useId, useRef, useState, type ComponentPropsWithRef, type FormEvent, type ReactNode } from 'react';
import { useLocale } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { Link } from '../link/Link';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { cx } from '../shared';

export interface FormProblem {
  /**
   * The field: its `id` or `name`, or the element itself. Use the `id` when the
   * page may be read without JavaScript: the link points to `#id`.
   */
  field: string | HTMLElement;
  /** The same words as the message beside the field. */
  message: ReactNode;
}

export interface ErrorSummaryProps extends Omit<ComponentPropsWithRef<'div'>, 'title' | 'children'> {
  /** What has to be fixed, in the order the fields appear. Nothing is rendered while it is empty. */
  errors: FormProblem[];
  /** Defaults to "Fix 2 problems to continue". */
  title?: ReactNode;
  /** The outline level of the title. */
  headingLevel?: 2 | 3 | 4;
  /** Replaces the summary's built-in words. */
  strings?: Strings<'errorSummary'>;
}

const FIELD = '.able-Field, .able-Checkbox, [data-able-field]';
const FOCUSABLE = ':is(input:not([type="hidden"], [type="file"], [hidden]), select, textarea, [role="spinbutton"], button, [tabindex="0"]):not([disabled], [aria-hidden="true"], [tabindex="-1"])';

/** The labelled control a form element belongs to. A checkbox in a group belongs to the group. */
const fieldOf = (element: Element): HTMLElement =>
  element.closest<HTMLElement>('.able-Field') ?? element.closest<HTMLElement>(FIELD) ?? element.parentElement ?? (element as HTMLElement);

/** The element to focus for a field: the control itself, or the first one inside the field it belongs to. */
const controlOf = (named: HTMLElement): HTMLElement | null =>
  named.matches(FOCUSABLE) ? named : fieldOf(named).querySelector<HTMLElement>(FOCUSABLE) ?? named.querySelector<HTMLElement>(FOCUSABLE);

/** Where the link goes by itself, before or without any script. */
const hrefOf = (field: string | HTMLElement): string =>
  `#${typeof field === 'string' ? encodeURIComponent(field) : controlOf(field)?.id || field.id || fieldOf(field).id}`;

/** Moves focus to a field, whichever kind of control it is built from. */
export function focusField(field: string | HTMLElement, root: ParentNode = document): boolean {
  const named = typeof field === 'string'
    ? root.querySelector<HTMLElement>(`[name="${CSS.escape(field)}"], #${CSS.escape(field)}`)
    : field;
  if (!named) return false;
  const target = controlOf(named);
  if (!target) return false;
  // Bring the label into view too, not just the box under it.
  fieldOf(target).scrollIntoView({ block: 'nearest' });
  target.focus();
  return true;
}

/**
 * The list of what stopped a form, shown above it after a failed submit. Each
 * item is a link that puts focus in the field it names. With two or more
 * problems the summary takes focus when it appears, so it is the next thing
 * read. With exactly one, focus goes to that field instead, where its message
 * is read out with it.
 *
 * Pair it with `useErrorSummary`, which collects the errors from the form.
 * Every field keeps its own message as well: the summary is a map, not a
 * replacement.
 */
export function ErrorSummary({ errors, title, headingLevel = 2, strings, className, ...rest }: ErrorSummaryProps) {
  const m = useMessages('errorSummary', strings);
  const { locale } = useLocale();
  const root = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const Title = `h${headingLevel}` as 'h2';

  // Each failed attempt is a new list, so each one moves focus again. One problem needs no map:
  // focus goes straight to its field, which reads its own message. A problem put right is not an attempt.
  useEffect(() => {
    if (errors.length === 0 || resolved.has(errors)) return;
    if (errors.length === 1 && focusField(errors[0]!.field, root.current?.closest('form') ?? document)) return;
    root.current?.focus();
  }, [errors]);

  if (errors.length === 0) return null;
  return (
    <div role="group" aria-labelledby={titleId} tabIndex={-1} {...rest} ref={root} className={cx('able-ErrorSummary', className)}>
      <Icon name="danger" className="able-ErrorSummary-icon" />
      <div className="able-ErrorSummary-body">
        <Title id={titleId} className="able-ErrorSummary-title">
          {title ?? m.title(errors.length, locale)}
        </Title>
        <ul className="able-ErrorSummary-list" role="list">
          {errors.map(({ field, message }, index) => (
            <li
              key={index}
              // On the way down, because a press link reports Enter only after the browser has followed it.
              onClickCapture={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                if (!(event.target as Element).closest('a')) return;
                // Focus is better than the jump: it adds no history entry and lands in fields made of parts.
                if (focusField(field, root.current?.closest('form') ?? document)) event.preventDefault();
              }}
            >
              <Link tone="danger" href={hrefOf(field)}>{message}</Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

let unnamed = 0;

/** Lists made by putting one problem right, which leave focus where the person is working. */
const resolved = new WeakSet<readonly FormProblem[]>();

const nameOf = (field: FormProblem['field']) => (typeof field === 'string' ? field : (field as HTMLInputElement).name || field.id);

/** Whether every invalid field shows its own message yet. */
const messagesReady = (form: HTMLFormElement): boolean =>
  (Array.from(form.elements) as HTMLInputElement[]).every(
    (control) => !control.willValidate || control.validity.valid || Boolean(fieldOf(control).querySelector('.able-Field-error')?.textContent),
  );

function collect(form: HTMLFormElement): FormProblem[] {
  const seen = new Set<Element>();
  const problems: FormProblem[] = [];
  for (const control of Array.from(form.elements) as HTMLInputElement[]) {
    if (!control.willValidate || control.validity.valid) continue;
    const field = fieldOf(control);
    if (seen.has(field)) continue;
    seen.add(field);
    const message = field.querySelector('.able-Field-error')?.textContent || control.validationMessage;
    // A checkbox, say, may have no id. Its link needs somewhere to point.
    const target = controlOf(control);
    if (target && !target.id) target.id = `able-field-${++unnamed}`;
    problems.push({ field: control, message });
  }
  return problems;
}

/**
 * Collects a form's errors for an `ErrorSummary`. Spread `formProps` on the
 * `Form` and pass `errors` to the summary. The messages are the ones the
 * fields show, so they are written once.
 *
 * On a failed submit, focus goes to the summary, or to the field when only
 * one is wrong.
 * Use `report` for problems that come back from a server, `resolve` when one
 * of them is put right without a new submit (it leaves the list and focus
 * stays put), and `clear` when the form starts again.
 */
export function useErrorSummary() {
  const [errors, setErrors] = useState<FormProblem[]>([]);
  const pending = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(pending.current), []);

  const clear = useCallback(() => setErrors((last) => (last.length === 0 ? last : [])), []);
  const report = useCallback((problems: FormProblem[]) => setErrors([...problems]), []);
  const resolve = useCallback((field: string) => setErrors((last) => {
    const next = last.filter((problem) => nameOf(problem.field) !== field);
    if (next.length === last.length) return last;
    resolved.add(next);
    return next;
  }), []);

  const onInvalidCapture = useCallback((event: FormEvent<HTMLFormElement>) => {
    // Tells the fields that focus is taken care of; each still shows its message.
    event.preventDefault();
    const form = event.currentTarget;
    // One event arrives per field. Read the messages once, after all of them have rendered: a field
    // commits its error over a render or two, and until then only the browser's own wording is there.
    const read = (tries: number) => {
      clearTimeout(pending.current);
      pending.current = setTimeout(() => {
        if (tries > 0 && !messagesReady(form)) read(tries - 1);
        else setErrors(collect(form));
      }, 16);
    };
    read(6);
  }, []);

  return { errors, report, resolve, clear, formProps: { onInvalidCapture, onSubmitCapture: clear } };
}
