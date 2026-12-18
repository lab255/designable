'use client';

import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button as AriaButton, ButtonContext, Provider, TooltipTrigger } from 'react-aria-components';
import { Icon } from '../icon/Icon';
import type { Strings } from '../messages/catalogue';
import { useMessages } from '../messages/Messages';
import { cx } from '../shared';
import { Tooltip, type TooltipProps } from '../tooltip/Tooltip';

export interface HelpTipProps {
  /** The help text. Text only: the bubble cannot hold links, buttons or anything else to interact with. */
  children: ReactNode;
  /** What the help is about, usually the label beside it. The button is then named "About <label>". */
  label?: string;
  /** The button's whole accessible name, when "About <label>" or "Help" does not fit. */
  'aria-label'?: string;
  /** Where the bubble opens. It flips when there is no room. */
  placement?: TooltipProps['placement'];
  /** Turn the button off, for example while the field beside it is disabled. */
  isDisabled?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Replace the button's default names ("Help", "About <label>"), for example to translate them. */
  strings?: Strings<'helpTip'>;
}

/** Opening one tip closes every other in the document: each listens for this and steps aside. */
const OPENED = 'able-helptip-open';

/**
 * A small info button that shows a line or two of help in a bubble. Use it
 * where help under every control would make a dense layout uneven, such as a
 * list of settings or a compact form; prefer help text in the layout when
 * there is room, because nobody has to find it.
 *
 * It opens on hover and on keyboard focus, like a tooltip, and a press, tap,
 * Enter or Space pins it open, so it works on touch screens where tooltips
 * never show. Escape, a press elsewhere or moving focus away closes it. The
 * pointer can move onto the bubble without closing it. At most one tip is
 * open in a document: opening one, by pointer, focus or press, closes any
 * other.
 *
 * The bubble is the button's description, and it holds text only: nothing in
 * it can be focused or pressed. A control's own help that lives in a tip is
 * still announced with the control (see `descriptionDisplay` on fields).
 */
export function HelpTip({ children, label, 'aria-label': ariaLabel, placement = 'top', isDisabled, className, style, strings }: HelpTipProps) {
  const m = useMessages('helpTip', strings);
  // Hover and focus open it the way they open any tooltip; a press pins it.
  const [shown, setShown] = useState(false);
  const [pinned, setPinned] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const bubble = useRef<HTMLDivElement>(null);
  // Pressing on the bubble (to select its text, say) blurs the button without leaving it.
  const onBubble = useRef(false);
  // Whether the tip was pinned when the current press began: that press unpins it, any other pins it.
  const wasPinned = useRef(false);

  const own = useId();
  const open = !isDisabled && (pinned || shown);
  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    document.dispatchEvent(new CustomEvent(OPENED, { detail: own }));
  }, [open, own]);
  useEffect(() => {
    const onOpened = (event: Event) => {
      if ((event as CustomEvent<string>).detail === own) return;
      setPinned(false);
      setShown(false);
    };
    document.addEventListener(OPENED, onOpened);
    return () => document.removeEventListener(OPENED, onOpened);
  }, [own]);

  useEffect(() => {
    if (!pinned) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPinned(false);
    };
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      onBubble.current = !!bubble.current?.contains(target);
      if (!trigger.current?.contains(target) && !onBubble.current) setPinned(false);
    };
    const onPointerUp = () => {
      onBubble.current = false;
    };
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('pointerup', onPointerUp, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('pointerup', onPointerUp, true);
    };
  }, [pinned]);

  return (
    // A tip often sits inside another field (a select, a number field) whose buttons are wired by context. This one is its own.
    <Provider values={[[ButtonContext, null]]}>
      <TooltipTrigger isOpen={open} onOpenChange={setShown} delay={300} closeDelay={300} isDisabled={isDisabled}>
        <AriaButton
          ref={trigger}
          className={cx('able-HelpTip', className)}
          style={style}
          aria-label={ariaLabel ?? (label ? m.about(label) : m.help)}
          isDisabled={isDisabled}
          data-pinned={pinned || undefined}
          // Pin as the press begins, in the same update in which the tooltip asks to close for the press,
          // so a tip already open from hover stays open: it never closes and reopens.
          onPressStart={() => {
            wasPinned.current = pinned;
            setPinned(true);
          }}
          onPress={() => { if (wasPinned.current) setPinned(false); }}
          onBlur={() => { if (!onBubble.current) setPinned(false); }}
        >
          <Icon name="info" className="able-HelpTip-icon" />
        </AriaButton>
        <Tooltip ref={bubble} placement={placement} className="able-HelpTip-bubble">{children}</Tooltip>
      </TooltipTrigger>
    </Provider>
  );
}
