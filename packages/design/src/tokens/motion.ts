import type { Easing } from '../engine/kit';
import type { AbleKit, Durations } from '../kit/kit';
import { buildTokens, SPRING } from './build';

/** A cubic Bézier as `[x1, y1, x2, y2]`. */
export type Bezier = [number, number, number, number];

/** A spring with a mass of 1, as `motion/react`, React Spring and others take it. */
export interface SpringValue {
  type: 'spring';
  stiffness: number;
  damping: number;
  mass: number;
}

/** A transition in the shape `motion/react` takes. Durations are in seconds. */
export type TransitionValue = SpringValue | { duration: number; ease: Bezier };

export interface MotionValues {
  /** In ms, as the CSS tokens are. */
  duration: Durations;
  ease: {
    standard: Bezier;
    out: Bezier;
    in: Bezier;
    /** The crisp emphasis curve. A kit with `springs` uses those instead. */
    emphasis: Bezier;
  };
  /**
   * The emphasis spring, for a movement that takes the short, medium or long
   * duration. `null` when the kit is crisp or still.
   */
  springs: Record<keyof Durations, SpringValue> | null;
  /** Ready-made transitions for the four kinds of movement. */
  transitions: {
    /** Hover, press, toggle. */
    state: TransitionValue;
    /** A popover, dialog or toast arriving. */
    enter: TransitionValue;
    /** The same leaving: faster than it came. */
    exit: TransitionValue;
    /** A page section revealed by scrolling. */
    reveal: TransitionValue;
  };
  /** `0` still, `0.5` functional, `1` expressive: multiply travel and zoom by it. */
  expression: number;
  /** How far a reveal travels, in px at the default root font size. */
  distance: number;
}

export interface KitMotionOptions {
  /** The person asked for less motion: every duration and distance is zero. */
  reduced?: boolean;
}

const CURVES: Record<Extract<Easing, string>, Bezier> = {
  linear: [0, 0, 1, 1],
  easeIn: [0.42, 0, 1, 1],
  easeOut: [0, 0, 0.58, 1],
  easeInOut: [0.42, 0, 0.58, 1],
};

const places = (value: number, digits: number) => Number(value.toFixed(digits));

/**
 * A kit's motion as numbers, for a library that animates from JavaScript, so
 * its movements match the ones in CSS. Ask the person's preference yourself
 * (`useReducedMotion` in `motion/react`) and pass it on as `reduced`.
 *
 * ```tsx
 * const { transitions } = kitMotion(kit, { reduced: useReducedMotion() ?? false });
 * <motion.div animate={{ opacity: 1 }} transition={transitions.enter} />
 * ```
 */
export function kitMotion(kit: AbleKit, { reduced = false }: KitMotionOptions = {}): MotionValues {
  const { theme, vars } = buildTokens(kit);
  const { easing } = theme.motion;
  const duration: Durations = reduced ? { short: 0, medium: 0, long: 0 } : { short: Math.round(theme.motion.short), medium: Math.round(theme.motion.medium), long: Math.round(theme.motion.long) };
  const ease: MotionValues['ease'] = {
    standard: typeof easing === 'string' ? [...CURVES[easing]] : [...easing.cubicBezier],
    out: [0.16, 1, 0.3, 1],
    in: [0.4, 0, 1, 1],
    emphasis: [0.2, 0, 0, 1],
  };
  const springy = !reduced && kit.web.emphasis === 'spring' && kit.web.expression !== 'still';
  // The CSS curve is this spring drawn over the duration; the same one in
  // seconds has a frequency of omega / duration.
  const spring = (ms: number): SpringValue => {
    const rate = SPRING.omega / Math.max(ms / 1000, 0.001);
    return { type: 'spring', stiffness: places(rate * rate, 1), damping: places(2 * SPRING.zeta * rate, 2), mass: 1 };
  };
  const springs = springy ? { short: spring(duration.short), medium: spring(duration.medium), long: spring(duration.long) } : null;
  const tween = (ms: number, curve: Bezier): TransitionValue => ({ duration: ms / 1000, ease: curve });
  return {
    duration,
    ease,
    springs,
    transitions: {
      state: tween(duration.short, ease.standard),
      enter: springs?.medium ?? tween(duration.medium, ease.emphasis),
      exit: tween(duration.short, ease.in),
      reveal: tween(duration.long, ease.out),
    },
    expression: reduced ? 0 : Number(vars['--able-expression']),
    distance: reduced ? 0 : parseFloat(vars['--able-motion-distance']!) * 16,
  };
}
