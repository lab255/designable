'use client';

import { createContext, useContext, useImperativeHandle, useLayoutEffect, useRef, useState, type ReactNode, type Ref, type RefObject } from 'react';
import {
  RadioButton as AriaRadioButton,
  RadioField as AriaRadioField,
  RadioGroup as AriaRadioGroup,
  SelectionIndicator as AriaSelectionIndicator,
  SharedElementTransition,
  type RadioFieldProps as AriaRadioFieldProps,
  type RadioGroupProps as AriaRadioGroupProps,
} from 'react-aria-components';
import { rx, type Size } from '../shared';

const Ghost = /* @__PURE__ */ createContext<string | undefined>(undefined);

export interface SegmentedControlProps extends Omit<AriaRadioGroupProps, 'children' | 'orientation'> {
  /** Draw the proposed position without changing the selection. */
  ghostValue?: string;
  size?: Size;
  ref?: Ref<HTMLDivElement>;
  /**
   * Fill the width of the container with segments of equal width. Where that
   * would cut a label short, segments take the width their labels need instead.
   */
  fullWidth?: boolean;
  /** `Segment` elements. Two to five; past that, use a Select. */
  children?: ReactNode;
}

/** Whether every label fits when the width is split equally. Only layout can say, so it is measured. */
function useEqualFits(root: RefObject<HTMLElement | null>, enabled: boolean, children: ReactNode): boolean {
  const [fits, setFits] = useState(true);
  useLayoutEffect(() => {
    const el = root.current;
    if (!enabled || !el) return;
    const measure = () => {
      const buttons = [...el.querySelectorAll<HTMLElement>('.able-Segment-button')];
      const style = getComputedStyle(el);
      const share = (el.clientWidth - parseFloat(style.paddingInlineStart) - parseFloat(style.paddingInlineEnd)) / buttons.length;
      setFits(buttons.every((button) => {
        const label = button.querySelector<HTMLElement>('.able-Segment-label');
        if (!label) return true;
        const icon = button.querySelector<HTMLElement>('.able-Segment-icon');
        const gap = parseFloat(getComputedStyle(label).marginInlineStart) || 0;
        const edge = getComputedStyle(button);
        const padding = parseFloat(edge.paddingInlineStart) + parseFloat(edge.paddingInlineEnd);
        return label.scrollWidth + gap + (icon?.offsetWidth ?? 0) + padding <= share;
      }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    // The control for the room there is; its labels for the room they need (a font arriving, a translation).
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    for (const label of el.querySelectorAll('.able-Segment-label')) observer.observe(label);
    return () => observer.disconnect();
  }, [root, enabled, children]);
  return fits;
}

/**
 * Switches between a few views or modes of the same thing: List or Board,
 * Day, Week or Month. Exactly one segment is selected, so give it a
 * `defaultValue`; the change applies at once and the selection slides to
 * where you pressed.
 *
 * It is a radio group: one tab stop that lands on the selected segment, and
 * arrow keys move and select together. Name it with `aria-label` or
 * `aria-labelledby`. Inside a form, where the choice needs a visible label,
 * help or validation, use a RadioGroup.
 */
export function SegmentedControl({ ghostValue, size = 'regular', fullWidth, className, children, ref, ...rest }: SegmentedControlProps) {
  const root = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  const equal = useEqualFits(root, Boolean(fullWidth), children);
  return (
    <AriaRadioGroup
      {...rest}
      ref={root}
      orientation="horizontal"
      className={rx('able-SegmentedControl', className)}
      data-size={size}
      data-full-width={fullWidth ? (equal ? 'equal' : 'content') : undefined}
    >
      <SharedElementTransition><Ghost.Provider value={ghostValue}>{children}</Ghost.Provider></SharedElementTransition>
    </AriaRadioGroup>
  );
}

export interface SegmentProps extends Omit<AriaRadioFieldProps, 'children'> {
  /** The label. For an icon alone, pass `icon` and an `aria-label`. */
  children?: ReactNode;
  /** An icon before the label. */
  icon?: ReactNode;
}

/** One option of a SegmentedControl. */
export function Segment({ children, icon, className, ...rest }: SegmentProps) {
  return (
    <AriaRadioField {...rest} className={rx('able-Segment', className)}>
      <AriaRadioButton data-ghost={useContext(Ghost) === rest.value || undefined} className="able-Segment-button">
        {({ isSelected }) => (
          <>
            <AriaSelectionIndicator className="able-Segment-indicator" isSelected={isSelected} />
            <span className="able-Segment-content">
              {icon != null && <span className="able-Segment-icon">{icon}</span>}
              {children != null && <span className="able-Segment-label">{children}</span>}
            </span>
          </>
        )}
      </AriaRadioButton>
    </AriaRadioField>
  );
}

SegmentedControl.ghostValue = 'position' as const;
