'use client';

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  type Ref,
} from 'react';
import {
  Button as AriaButton,
  Link as AriaLink,
  type ButtonProps as AriaButtonProps,
  type LinkProps as AriaLinkProps,
  type PressEvent,
} from 'react-aria-components';
import { Icon } from '../icon/Icon';
import { announce } from '../live-region/announce';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { TextMorph } from '../text-morph/TextMorph';
import { rx, type Size, type Tone, type Variant } from '../shared';
import { SpinnerShapes, type SpinnerStyle } from '../spinner/SpinnerShapes';
import { useMergedRef } from '../useMergedRef';

export interface ButtonLook {
  /** `solid` is the one primary action in a view. */
  variant?: Variant;
  tone?: Tone;
  size?: Size;
  /** An icon before the label. */
  iconStart?: ReactNode;
  /** An icon after the label. */
  iconEnd?: ReactNode;
  /** Fill the width of the container. */
  fullWidth?: boolean;
  /**
   * Icon-only: square, with no visible label. Requires `aria-label`.
   * Pass the icon as the child.
   */
  iconOnly?: boolean;
  /**
   * In a `ButtonGroup` that runs out of room: buttons with a higher priority
   * stay in the row longer. Equal priorities leave from the end. Default `0`.
   */
  priority?: number;
  /**
   * In a `ButtonGroup`: move this button into the More menu whenever the
   * group is narrower than this many CSS pixels, whether or not it would fit.
   */
  collapseBelow?: number;
}

/** What a button is doing about its last press. */
export type ButtonState = 'idle' | 'pending' | 'success' | 'error';

export interface LongPressEvent {
  /** How it was asked for: a held press, or the keyboard or mouse way of opening a context menu. */
  pointerType: 'mouse' | 'pen' | 'touch' | 'keyboard';
}

export interface ButtonProps extends Omit<AriaButtonProps, 'children'>, ButtonLook {
  children?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
  /**
   * What the button is doing: waiting (`pending`), finished (`success`) or
   * failed (`error`). Set it to control the button yourself; it then stays in
   * a state until you change it. Leave it out and pass `action` to have the
   * button follow a promise by itself.
   */
  state?: ButtonState;
  /** The same as `state="pending"`. */
  isPending?: boolean;
  /**
   * Work to do on press. The button shows `pending` until the promise
   * settles, then `success` or `error` for `resetDelay`, then returns to
   * rest. A rejection is shown, not rethrown: report what went wrong beside
   * the button as well.
   */
  action?: (event: PressEvent) => Promise<unknown> | unknown;
  /** The label while pending: "Saving…". Also what is announced. */
  pendingLabel?: ReactNode;
  /** The label after success: "Saved". Also what is announced. */
  successLabel?: ReactNode;
  /** The label after a failure: "Couldn’t save". Also what is announced. */
  errorLabel?: ReactNode;
  /**
   * How a state shows.
   * - `icon`: a spinner, tick or alert. It takes the place of the button's
   *   icon, or of the label when there is no icon. The default when the
   *   button has an icon, or no state labels.
   * - `label`: only the words change. The default for a button with state
   *   labels and no icon.
   *
   * Either way the button keeps its size: it is as wide as its longest label
   * from the start.
   */
  stateIndicator?: 'icon' | 'label';
  /** Replaces the kit's spinner. Decorative: the state is announced in words. */
  spinner?: ReactNode;
  /**
   * How the default spinner is drawn: `ring`, `dots` or `slashes`. Leave it
   * out to follow the kit's `spinner` (a ring unless the kit says otherwise).
   */
  spinnerVariant?: SpinnerStyle;
  /** Replaces the tick shown on success. */
  successIcon?: ReactNode;
  /** Replaces the alert shown on failure. */
  errorIcon?: ReactNode;
  /**
   * How the icon changes between states.
   * - `fade`: a cross-fade. The default.
   * - `morph`: the outgoing icon's strokes are drawn out and the next drawn
   *   in. It works on SVG icons made of strokes, such as the system set; a
   *   filled or bitmap icon, and the spinner, keep the fade. Shapes are
   *   redrawn, not interpolated into one another.
   */
  iconTransition?: 'fade' | 'morph';
  /**
   * How the words, and the state's glyph, change between states.
   * - `fade`: the old words fade out, then the new ones fade in, in place.
   *   Nothing grows or moves. The default.
   * - `zoom`: the words cross-fade while the glyph grows in from smaller.
   *   Livelier; the behaviour before `labelTransition` existed.
   * - `morph`: the part two labels start with slides sideways to its new
   *   centred place while the rest cross-fades, so "Verify" becomes
   *   "Verifying…" and then "Verified". At rest every label is centred, as
   *   with `fade`, and nothing moves up or down. Needs labels that are plain
   *   text; anything else fades. See `TextMorph`.
   * - `none`: an instant swap.
   *
   * Under reduced motion every one is an instant swap.
   */
  labelTransition?: 'fade' | 'zoom' | 'morph' | 'none';
  /** How long `success` and `error` stay after an `action` settles, in milliseconds. */
  resetDelay?: number;
  /** Called with each state an `action` moves the button through. */
  onStateChange?: (state: ButtonState) => void;
  /**
   * Called when the button is held down for half a second, and for the
   * equivalent on other inputs: the context-menu key or Shift + F10, and a
   * secondary click. The press that was held does not also fire `onPress`.
   * While focused, the button consumes Shift + F10. Call `preventDefault()`
   * from `onKeyDown` to handle the shortcut yourself.
   *
   * Never make this the only way to reach something: a held press is
   * invisible, and impossible for some people. Put the same options behind a
   * visible control too, as `SplitButton` does with its menu button.
   */
  onLongPress?: (event: LongPressEvent) => void;
  /** Read after the button's name, so the hidden gesture is not a secret. */
  longPressDescription?: string;
  /** Replaces the button's built-in words: the state names it announces and the long-press hint. */
  strings?: Strings<'button'>;
}

const LONG_PRESS_MS = 500;

/** Follows an `action` through pending to its outcome and back to rest, unless `state` is given. */
function useActionState(
  controlled: ButtonState | undefined,
  action: ButtonProps['action'],
  resetDelay: number,
  onStateChange: ButtonProps['onStateChange'],
): [ButtonState, (event: PressEvent) => void] {
  const [own, setOwn] = useState<ButtonState>('idle');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const run = useRef(0);
  const notify = useRef(onStateChange);
  notify.current = onStateChange;

  useEffect(() => () => {
    clearTimeout(timer.current);
    run.current += 1;
  }, []);

  const start = useCallback((event: PressEvent) => {
    if (!action) return;
    const token = ++run.current;
    const move = (next: ButtonState) => {
      if (run.current !== token) return;
      setOwn(next);
      notify.current?.(next);
    };
    clearTimeout(timer.current);
    let outcome: Promise<unknown>;
    try {
      outcome = Promise.resolve(action(event));
    } catch (thrown) {
      outcome = Promise.reject(thrown);
    }
    move('pending');
    outcome.then(() => 'success' as const, () => 'error' as const).then((settled) => {
      move(settled);
      timer.current = setTimeout(() => move('idle'), resetDelay);
    });
  }, [action, resetDelay]);

  return [controlled ?? own, start];
}

type ButtonKeyEvent = Parameters<NonNullable<ButtonProps['onKeyDown']>>[0];

/** The native menu can target the newly focused menu item after the shortcut opens a popover. */
function suppressNativeMenu(event: ButtonKeyEvent) {
  const doc: Document = event.currentTarget.ownerDocument;
  const controller = new AbortController();
  const options = { capture: true, signal: controller.signal };
  const clear = () => {
    controller.abort();
    clearTimeout(timer);
  };
  // Windows can dispatch contextmenu as the default action of keyup.
  // If focus leaves the window first, that keyup may never arrive.
  const timer = setTimeout(clear, event.type === 'keyup' ? 500 : 1000);
  doc.defaultView?.addEventListener('blur', clear, { signal: controller.signal });
  doc.addEventListener('visibilitychange', clear, options);
  doc.addEventListener('contextmenu', (native) => {
    if (native.detail !== 0) return;
    native.preventDefault();
    native.stopPropagation();
    clear();
  }, options);
  doc.addEventListener('pointerdown', clear, options);
  doc.addEventListener('keyup', (up) => {
    if (up.key === event.key) setTimeout(clear, 0);
  }, options);
}

/** A held press, and the other ways of asking for the same thing. */
function useLongPress(onLongPress: ButtonProps['onLongPress'], isDisabled: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const held = useRef(false);
  const last = useRef(0);
  const menuKey = useRef(false);
  const handler = useRef(onLongPress);
  handler.current = onLongPress;
  useEffect(() => () => clearTimeout(timer.current), []);

  const fire = (pointerType: LongPressEvent['pointerType']) => {
    // A held touch can also raise the browser's context-menu event: one gesture, one call.
    const now = Date.now();
    if (now - last.current < 800) return;
    last.current = now;
    handler.current?.({ pointerType });
  };

  return {
    start(event: PressEvent) {
      held.current = false;
      clearTimeout(timer.current);
      if (isDisabled || !handler.current) return;
      const { pointerType } = event;
      if (pointerType !== 'mouse' && pointerType !== 'touch' && pointerType !== 'pen') return;
      timer.current = setTimeout(() => {
        held.current = true;
        fire(pointerType);
      }, LONG_PRESS_MS);
    },
    end() {
      clearTimeout(timer.current);
    },
    /** True once per held press: the release that follows is not a press. */
    wasHeld() {
      const was = held.current;
      held.current = false;
      return was;
    },
    key(event: ButtonKeyEvent, consumer?: ButtonProps['onKeyDown']) {
      consumer?.(event);
      const down = event.type === 'keydown';
      const context = event.key === 'ContextMenu';
      const shortcut = down && event.key === 'F10' && event.shiftKey;
      if (isDisabled || !handler.current || event.isDefaultPrevented() || !(context || shortcut)) {
        if (context) menuKey.current = false;
        if (!consumer) event.continuePropagation();
        return;
      }
      event.preventDefault();
      if (event.repeat) return;
      if (context && down) {
        menuKey.current = true;
        return;
      }
      if (context && !menuKey.current) return;
      menuKey.current = false;
      suppressNativeMenu(event);
      handler.current({ pointerType: 'keyboard' });
    },
    contextMenu(event: ReactMouseEvent) {
      if (isDisabled || !handler.current) return;
      event.preventDefault();
      clearTimeout(timer.current);
      // The keyboard's context-menu key reports no pointer position.
      const keyboard = event.detail === 0 && event.button === 0;
      if (!keyboard) held.current = true;
      fire(keyboard ? 'keyboard' : 'mouse');
    },
  };
}

/**
 * The kit's spinner for a button: a ring turning smoothly unless the kit or
 * `variant` asks for dots or slashes. It takes the size and colour of the
 * text beside it. Decorative; say what is happening in words.
 */
export function ButtonSpinner({ variant }: { variant?: SpinnerStyle } = {}) {
  return (
    <svg className="able-Button-spinner" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false" data-spinner={variant}>
      <circle className="able-Button-spinner-arc" cx="12" cy="12" r="8.5" pathLength={100} />
      <SpinnerShapes size={24} />
    </svg>
  );
}

interface GlyphsProps {
  current: ButtonState;
  /** The button's own icon, when the states borrow its box. */
  idle?: ReactNode;
  spinner?: ReactNode;
  spinnerVariant?: SpinnerStyle;
  successIcon?: ReactNode;
  errorIcon?: ReactNode;
}

/** Every state's glyph in one cell; only the current one shows. */
function Glyphs({ current, idle, spinner, spinnerVariant, successIcon, errorIcon }: GlyphsProps) {
  const glyph = (state: ButtonState, content: ReactNode) => (
    <span
      className="able-Button-glyph"
      data-for={state}
      data-active={current === state || undefined}
      aria-hidden={state === 'idle' ? undefined : true}
    >
      {content}
    </span>
  );
  return (
    <>
      {idle !== undefined && glyph('idle', idle)}
      {glyph('pending', spinner ?? <ButtonSpinner variant={spinnerVariant} />)}
      {glyph('success', successIcon ?? <Icon name="check" />)}
      {glyph('error', errorIcon ?? <Icon name="danger" />)}
    </>
  );
}

function Content({ iconStart, iconEnd, children }: Pick<ButtonLook, 'iconStart' | 'iconEnd'> & { children?: ReactNode }) {
  return (
    <>
      {iconStart != null && <span className="able-Button-icon" data-slot="start">{iconStart}</span>}
      <span className="able-Button-label">{children}</span>
      {iconEnd != null && <span className="able-Button-icon" data-slot="end">{iconEnd}</span>}
    </>
  );
}

const SHAPES = 'path, circle, line, polyline, polygon, rect, ellipse';

/** Measures the strokes of each icon so CSS can draw them in and out. Anything that is not a stroked SVG is left to fade. */
function measureStrokes(button: HTMLElement) {
  for (const glyph of button.querySelectorAll<HTMLElement>('.able-Button-glyph')) {
    // The spinner's dashes are its drawing.
    const shapes = glyph.dataset.for === 'pending' ? [] : Array.from(glyph.querySelectorAll<SVGGeometryElement>(SHAPES));
    let drawable = shapes.length > 0;
    for (const shape of shapes) {
      if (typeof shape.getTotalLength !== 'function' || getComputedStyle(shape).stroke === 'none') {
        drawable = false;
        break;
      }
      shape.style.setProperty('--able-_length', String(Math.ceil(shape.getTotalLength()) + 1));
    }
    glyph.toggleAttribute('data-draw', drawable);
  }
}

/**
 * A button. Press it with a pointer, Space or Enter; it responds on
 * press-down and fires on release, and cancels if the pointer leaves.
 *
 * It can show what became of the press: `pending`, then `success` or
 * `error`. Pass `action` and it follows the promise; pass `state` to drive
 * it yourself. While pending it keeps focus and ignores presses. No state
 * changes its size, and each is announced.
 *
 * Its shape comes from the kit's `radius` and `corners`, its depth from
 * `relief`, and how far it gives under a press from `press`. Ghost and link
 * buttons have no body, so they stay flat.
 */
export function Button({
  variant = 'outline',
  tone = variant === 'outline' || variant === 'ghost' ? 'neutral' : 'accent',
  size = 'regular',
  iconStart,
  iconEnd,
  fullWidth,
  iconOnly,
  priority: _priority,
  collapseBelow: _collapseBelow,
  state,
  isPending,
  action,
  pendingLabel,
  successLabel,
  errorLabel,
  stateIndicator,
  spinner,
  spinnerVariant,
  successIcon,
  errorIcon,
  iconTransition = 'fade',
  labelTransition = 'fade',
  resetDelay = 2000,
  onStateChange,
  onLongPress,
  longPressDescription,
  strings,
  onPress,
  onPressStart,
  onPressEnd,
  onFocusChange,
  className,
  children,
  ref,
  id: idProp,
  ...rest
}: ButtonProps) {
  const m = useMessages('button', strings);
  const ownId = useId();
  const id = idProp ?? ownId;
  const statusId = `${ownId}-status`;
  const hintId = `${ownId}-hint`;
  const element = useRef<HTMLButtonElement>(null);
  const mergedRef = useMergedRef(element, ref);
  const focused = useRef(false);

  const [current, start] = useActionState(state ?? (isPending ? 'pending' : undefined), action, resetDelay, onStateChange);
  const long = useLongPress(onLongPress, Boolean(rest.isDisabled) || current === 'pending');

  const hasLabels = pendingLabel != null || successLabel != null || errorLabel != null;
  // A button that never shows a state keeps the plain markup.
  const stateful = state !== undefined || isPending !== undefined || action != null || hasLabels || stateIndicator !== undefined;
  const labels: Record<ButtonState, ReactNode> = { idle: children, pending: pendingLabel, success: successLabel, error: errorLabel };
  const hasIcon = Boolean(iconOnly) || iconStart != null || iconEnd != null;
  const indicator = stateIndicator ?? (hasIcon || !hasLabels ? 'icon' : 'label');
  // Where the spinner, tick and alert go: the button's own icon box, or over the label when it has none.
  const place = !stateful || indicator !== 'icon' ? null : iconOnly ? 'only' : iconStart != null ? 'start' : iconEnd != null ? 'end' : 'overlay';
  const stacked = stateful && hasLabels && !iconOnly && place !== 'overlay';
  const worded = stacked && current !== 'idle' && labels[current] != null;
  // When the words on the button do not change, the state is still part of its name.
  const status = current === 'idle' || worded ? null : labels[current] ?? m[current];

  const name = typeof children === 'string' ? children : rest['aria-label'];
  const stateLabel = current === 'idle' ? null : labels[current];
  const said = current === 'idle' ? '' : typeof stateLabel === 'string' ? stateLabel : m.status(name ?? '', m[current]);
  const previous = useRef(current);
  useEffect(() => {
    const was = previous.current;
    previous.current = current;
    if (was === current || current === 'idle') return;
    // React Aria reads the button's name out itself when a focused button starts or stops waiting.
    if (focused.current && (was === 'pending') !== (current === 'pending')) return;
    announce(said, current === 'error' ? 'assertive' : 'polite');
  }, [current, said]);

  // Morphing words needs words: every label plain text. Otherwise the labels fade.
  const morphText = (() => {
    if (!stacked || labelTransition !== 'morph') return null;
    const all = (['idle', 'pending', 'success', 'error'] as const)
      .map((each) => labels[each])
      .filter((label) => label != null);
    if (!all.every((label) => typeof label === 'string' || typeof label === 'number')) return null;
    const now = worded ? labels[current] : labels.idle;
    return { all: all.map(String), now: String(now ?? '') };
  })();

  const morph = stateful && iconTransition === 'morph' && place !== null;
  useLayoutEffect(() => {
    if (morph && element.current) measureStrokes(element.current);
  });

  const glyphs = { current, spinner, spinnerVariant, successIcon, errorIcon };
  const icon = (slot: 'start' | 'end', content: ReactNode) =>
    content != null && (
      <span className="able-Button-icon" data-slot={slot} data-stack={place === slot ? '' : undefined}>
        {place === slot ? <Glyphs {...glyphs} idle={content} /> : content}
      </span>
    );

  // With an `aria-label`, the label wins over the contents, so the state is added by reference.
  const labelledBy = status != null && (rest['aria-labelledby'] || rest['aria-label'])
    ? `${rest['aria-labelledby'] ?? id} ${statusId}`
    : rest['aria-labelledby'];
  const describedBy = [rest['aria-describedby'], onLongPress ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <AriaButton
      {...rest}
      {...(onLongPress ? { onContextMenu: long.contextMenu } : null)}
      onKeyDown={onLongPress ? (event) => long.key(event, rest.onKeyDown) : rest.onKeyDown}
      onKeyUp={onLongPress ? (event) => long.key(event, rest.onKeyUp) : rest.onKeyUp}
      id={id}
      ref={mergedRef}
      isPending={current === 'pending'}
      onPressStart={(event) => {
        long.start(event);
        onPressStart?.(event);
      }}
      onPressEnd={(event) => {
        long.end();
        onPressEnd?.(event);
      }}
      onPress={(event) => {
        if (long.wasHeld()) return;
        onPress?.(event);
        start(event);
      }}
      onFocusChange={(isFocused) => {
        focused.current = isFocused;
        onFocusChange?.(isFocused);
      }}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className={rx('able-Button', className)}
      data-variant={variant}
      data-tone={tone}
      data-size={size}
      data-full-width={fullWidth || undefined}
      data-icon-only={iconOnly || undefined}
      data-state={stateful ? current : undefined}
      data-label-transition={stateful ? labelTransition : undefined}
      data-indicator={place === 'overlay' ? 'overlay' : undefined}
    >
      {iconOnly ? (
        <span className="able-Button-icon" data-stack={place === 'only' ? '' : undefined}>
          {place === 'only' ? <Glyphs {...glyphs} idle={children} /> : children}
        </span>
      ) : !stateful ? (
        <Content iconStart={iconStart} iconEnd={iconEnd}>{children}</Content>
      ) : (
        <>
          {icon('start', iconStart)}
          {stacked && morphText ? (
            <span className="able-Button-label" data-morph="">
              <TextMorph reserve={morphText.all}>{morphText.now}</TextMorph>
            </span>
          ) : stacked ? (
            <span className="able-Button-label" data-stack="">
              {(['idle', 'pending', 'success', 'error'] as const).map((each) => {
                if (each !== 'idle' && labels[each] == null) return null;
                const active = worded ? each === current : each === 'idle';
                return (
                  <span key={each} className="able-Button-text" data-active={active || undefined} aria-hidden={active ? undefined : true}>
                    {labels[each]}
                  </span>
                );
              })}
            </span>
          ) : (
            <span className="able-Button-label">{children}</span>
          )}
          {icon('end', iconEnd)}
        </>
      )}
      {place === 'overlay' && (
        <span className="able-Button-indicator">
          <Glyphs {...glyphs} />
        </span>
      )}
      {status != null && <span id={statusId} className="able-visually-hidden">{status}</span>}
      {onLongPress && <span id={hintId} hidden>{longPressDescription ?? m.longPress}</span>}
    </AriaButton>
  );
}

export interface ButtonLinkProps extends Omit<AriaLinkProps, 'children'>, ButtonLook {
  children?: ReactNode;
  ref?: Ref<HTMLAnchorElement>;
}

/** A link that looks like a button: for navigation that deserves a button's weight. */
export function ButtonLink({
  variant = 'outline',
  tone = variant === 'outline' || variant === 'ghost' ? 'neutral' : 'accent',
  size = 'regular',
  iconStart,
  iconEnd,
  fullWidth,
  iconOnly,
  priority: _priority,
  collapseBelow: _collapseBelow,
  className,
  children,
  ...rest
}: ButtonLinkProps) {
  return (
    <AriaLink
      {...rest}
      className={rx('able-Button', className)}
      data-variant={variant}
      data-tone={tone}
      data-size={size}
      data-full-width={fullWidth || undefined}
      data-icon-only={iconOnly || undefined}
    >
      {iconOnly ? (
        <span className="able-Button-icon">{children}</span>
      ) : (
        <Content iconStart={iconStart} iconEnd={iconEnd}>{children}</Content>
      )}
    </AriaLink>
  );
}
