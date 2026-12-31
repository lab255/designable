/** Shared prop vocabulary and tiny helpers for every component. */

export type Size = 'small' | 'regular' | 'large';
export type Variant = 'solid' | 'soft' | 'outline' | 'ghost' | 'link';
export type Tone = 'accent' | 'neutral' | 'danger';
export type Status = 'info' | 'success' | 'warning' | 'danger';

/**
 * One of the kit's six categorical colours, the same set as the chart series.
 * A hue tells kinds of things apart; it says nothing about their state, and it
 * always goes with a word, a picture or a shape. Which thing gets which hue is
 * the app's to decide, once, and to keep.
 */
export type Hue = 1 | 2 | 3 | 4 | 5 | 6;

export function hueColor(hue: Hue | undefined): string | undefined {
  return hue && `var(--able-color-chart-${hue})`;
}

/** Steps of the spacing scale, plus the semantic spaces. */
export type Space =
  | 'none'
  | 'xxs' | 'xs' | 'sm' | 'md' | 'lg' | 'xl' | 'xxl'
  | '3xl' | '4xl' | '5xl' | '6xl'
  | 'control' | 'related' | 'group' | 'section-header' | 'button' | 'gutter' | 'section';

export function space(value: Space | undefined): string | undefined {
  if (value === undefined) return undefined;
  return value === 'none' ? '0px' : `var(--able-space-${value})`;
}

/** Joins class names, skipping falsy parts. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  let out = '';
  for (const part of parts) if (part) out += out ? ` ${part}` : part;
  return out;
}

/**
 * React Aria accepts `className` as a string or a function of render state.
 * This prefixes the system's class while keeping either form working.
 */
export function rx<S>(
  base: string,
  className: string | ((state: S & { defaultClassName: string | undefined }) => string) | undefined,
): string | ((state: S & { defaultClassName: string | undefined }) => string) {
  if (typeof className === 'function') return (state) => cx(base, className(state));
  return cx(base, className);
}
