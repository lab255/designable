/**
 * The design kit: a dozen parameters that `buildTheme` turns into a complete
 * theme. `CoreKit` mirrors Aluminium's `DesignKit`
 * (`crates/aluminium-core/src/theme/kit/mod.rs`) field for field, in
 * camelCase; `toAluminiumKit` / `toAluminiumToml` (./aluminium) write the
 * form Aluminium reads.
 *
 * A kit is plain data. Out-of-range numbers are not rejected: `buildTheme`
 * clamps them exactly as the native build does, and `validateKit` reports
 * what was clamped.
 */

import { formatHex, tryParseHex } from './color';

/** A colour as `"#RRGGBB"` (or `"#RRGGBBAA"`; alpha on a seed is ignored). */
export type HexColor = string;

/**
 * The accent: a seed colour, or `'system'` for the user's system accent.
 *
 * Natively `'system'` maps the accent tokens to platform system colours.
 * The web has no such colours, so `buildTheme` derives them from
 * `SYSTEM_ACCENT_FALLBACK` instead (see ./build).
 */
export type Accent = HexColor | 'system';

/** A host's opaque page colours. Omitted schemes keep the kit's own window. */
export interface Canvas {
  light?: HexColor;
  dark?: HexColor;
  /** Omitted values follow the regular canvas within the higher contrast limits. */
  highContrast?: { light?: HexColor; dark?: HexColor };
}

/** Stable key order keeps a kit's identity independent of how the host supplied its colours. */
export function normalizeCanvas(input?: Canvas | null): Canvas | undefined {
  if (input == null) return;
  function pair(value: Canvas): Canvas {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new RangeError('Expected canvas colours by scheme');
    const result: Canvas = {};
    for (const scheme of ['light', 'dark'] as const) {
      const hex = value[scheme];
      if (hex === undefined) continue;
      const color = typeof hex === 'string' && tryParseHex(hex);
      if (!color || color.a !== 255) throw new RangeError(`Expected opaque #RRGGBB for canvas ${scheme}`);
      result[scheme] = formatHex(color);
    }
    return result;
  }
  const canvas = pair(input);
  if (input.highContrast !== undefined) {
    const high = pair(input.highContrast);
    if (high.light || high.dark) canvas.highContrast = high;
  }
  return canvas.light || canvas.dark || canvas.highContrast ? canvas : undefined;
}

/** The neutral ramp: greys, optionally tinted towards a hue. */
export interface Neutral {
  /** The tint's hue in degrees (OKLCH). */
  hue: number;
  /** OKLCH chroma of the tint: 0 is pure grey, 0.01-0.03 a visible tint. Clamped to 0-0.08. */
  chroma: number;
  /** How far apart backgrounds and labels sit, 0-1 (0.5 is the default). */
  contrast: number;
}

/** Seeds for the status colours; `null` uses the kit's default hue. */
export interface StatusColors {
  danger: HexColor | null;
  warning: HexColor | null;
  success: HexColor | null;
  info: HexColor | null;
}

export type RadiusStyle = 'sharp' | 'rounded' | 'pill';

/**
 * The radius scale: a base radius (the control radius) and a style.
 * small = base/2, medium = base, large = base*2, xl = base*3, group = base*1.5.
 * `sharp` zeroes them all; `pill` makes medium (controls) fully rounded.
 */
export interface RadiusScale {
  /** Clamped to 0-48. */
  base: number;
  style: RadiusStyle;
}

/** x0.85, x1, x1.15, or any factor (clamped to 0.5-2). */
export type Density = 'compact' | 'regular' | 'comfortable' | number;

export type FontFamily = 'system' | 'mono' | 'monoDigits';

/**
 * The type ramp. Body is `base`; title 3 to large title are
 * `base * ratio^1..4`; callout, footnote and caption are
 * `base / ratio^0.5, 1, 1.5`; sizes round to whole points.
 */
export interface TypeRamp {
  family: FontFamily;
  /** The body size in points, clamped to 8-32. */
  base: number;
  /** The ratio between steps, clamped to 1-2. */
  ratio: number;
  /** The weight of body text (1-1000). */
  regular: number;
  /** The weight of headlines and titles (1-1000). */
  emphasis: number;
  /** Natively: scale the ramp to the platform's body font. Carried through, not applied, on the web. */
  relativeToPlatformBody: boolean;
}

export type ElevationStyle = 'flat' | 'shadow' | 'tinted';

export interface Stroke {
  /** Hairline and regular width in points (strong is twice it), clamped to 0.5-4. */
  width: number;
  /** How visible separators and borders are, 0-1 (0.5 is the default). */
  contrast: number;
}

/** A CSS-style cubic Bézier through (0,0), (x1,y1), (x2,y2), (1,1). */
export interface CubicBezier {
  cubicBezier: readonly [number, number, number, number];
}

export type Easing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | CubicBezier;

export interface MotionStyle {
  /** A multiplier on speed: 2 halves every duration. Clamped to 0.25-4. */
  speed: number;
  easing: Easing;
}

export type FocusRingStyle = 'outline' | 'twoTone' | 'inset';

export interface FocusRing {
  /** Width in points, clamped to 1-6. */
  width: number;
  /** Gap between the control and the ring, clamped to -4-6. */
  offset: number;
  /** The ring's colour; `null` derives it from the accent. Either way it is moved to 3:1 against the backgrounds. */
  color: HexColor | null;
  style: FocusRingStyle;
}

export type Contrast = 'standard' | 'high' | 'system';

/** The parameters of a design system: Aluminium's `DesignKit`. */
export interface CoreKit {
  /** The theme's display name. */
  name: string;
  accent: Accent;
  neutral: Neutral;
  status: StatusColors;
  radius: RadiusScale;
  density: Density;
  typeScale: TypeRamp;
  /** Regular control height at regular density, in points; clamped to 16-64. Small is x0.8, large x1.2. */
  controlHeight: number;
  /** Raise the regular control height (after density) to the platform's minimum hit target. */
  fitHitTarget: boolean;
  elevation: ElevationStyle;
  stroke: Stroke;
  motion: MotionStyle;
  focusRing: FocusRing;
  /** The built theme's contrast mode: `system` follows the platform / `prefers-contrast`. */
  contrast: Contrast;
  canvas?: Canvas;
}

/** The accent `DesignKit::new` uses: rgb(0, 112, 230). */
export const DEFAULT_ACCENT: HexColor = '#0070E6';

/** `MotionStyle::default()`'s easing. */
export const DEFAULT_EASING: CubicBezier = { cubicBezier: [0.2, 0.0, 0.0, 1.0] };

export function defaultNeutral(): Neutral {
  return { hue: 0, chroma: 0, contrast: 0.5 };
}

export function defaultStatus(): StatusColors {
  return { danger: null, warning: null, success: null, info: null };
}

export function defaultRadius(): RadiusScale {
  return { base: 6, style: 'rounded' };
}

export function defaultTypeRamp(): TypeRamp {
  return {
    family: 'system',
    base: 13,
    ratio: 1.2,
    regular: 400,
    emphasis: 600,
    relativeToPlatformBody: false,
  };
}

export function defaultStroke(): Stroke {
  return { width: 1, contrast: 0.5 };
}

export function defaultMotion(): MotionStyle {
  return { speed: 1, easing: { cubicBezier: [0.2, 0.0, 0.0, 1.0] } };
}

export function defaultFocusRing(): FocusRing {
  return { width: 2, offset: 2, color: null, style: 'outline' };
}

/**
 * `DesignKit::new(name)`: every parameter at its default. A blue accent,
 * grey neutrals, 6pt rounded corners, regular density, a 13pt system type
 * ramp at ratio 1.2, 28pt controls, shadows.
 */
export function defaultKit(name = 'Custom'): CoreKit {
  return {
    name,
    accent: DEFAULT_ACCENT,
    neutral: defaultNeutral(),
    status: defaultStatus(),
    radius: defaultRadius(),
    density: 'regular',
    typeScale: defaultTypeRamp(),
    controlHeight: 28,
    fitHitTarget: false,
    elevation: 'shadow',
    stroke: defaultStroke(),
    motion: defaultMotion(),
    focusRing: defaultFocusRing(),
    contrast: 'system',
  };
}

/** A kit with only some parameters given; the rest take `defaultKit`'s values. */
export interface KitInput {
  name?: string;
  accent?: Accent;
  neutral?: Partial<Neutral>;
  status?: Partial<StatusColors>;
  radius?: Partial<RadiusScale>;
  density?: Density;
  typeScale?: Partial<TypeRamp>;
  controlHeight?: number;
  fitHitTarget?: boolean;
  elevation?: ElevationStyle;
  stroke?: Partial<Stroke>;
  motion?: Partial<MotionStyle>;
  focusRing?: Partial<FocusRing>;
  contrast?: Contrast;
  canvas?: Canvas | null;
}

/**
 * A complete kit from a partial one, as Aluminium reads a partial TOML
 * file: each missing field (and each missing field of a nested table)
 * takes its default.
 */
export function defineKit(input: KitInput = {}): CoreKit {
  const base = defaultKit();
  const canvas = normalizeCanvas(input.canvas);
  return {
    name: input.name ?? base.name,
    accent: input.accent ?? base.accent,
    neutral: { ...base.neutral, ...input.neutral },
    status: { ...base.status, ...input.status },
    radius: { ...base.radius, ...input.radius },
    density: input.density ?? base.density,
    typeScale: { ...base.typeScale, ...input.typeScale },
    controlHeight: input.controlHeight ?? base.controlHeight,
    fitHitTarget: input.fitHitTarget ?? base.fitHitTarget,
    elevation: input.elevation ?? base.elevation,
    stroke: { ...base.stroke, ...input.stroke },
    motion: { ...base.motion, ...input.motion },
    focusRing: { ...base.focusRing, ...input.focusRing },
    contrast: input.contrast ?? base.contrast,
    ...(canvas && { canvas }),
  };
}

/**
 * Aluminium's house style: a quiet cobalt accent on a cool steel-grey
 * neutral, 8pt rounded corners (12pt groups), 30pt controls raised to the
 * platform's hit target, a 14pt ramp at ratio 1.2 with semibold titles.
 */
export function aluminium(): CoreKit {
  return defineKit({
    name: 'Aluminium',
    accent: '#3A5AD8',
    neutral: { hue: 250, chroma: 0.012, contrast: 0.55 },
    radius: { base: 8, style: 'rounded' },
    typeScale: { base: 14, ratio: 1.2 },
    controlHeight: 30,
    fitHitTarget: true,
  });
}

/**
 * The Fluent 2 (WinUI 3) look as a kit: Windows blue on neutral greys,
 * Fluent's 2/4/8/12 radius scale, 32pt controls, a 14pt ramp, Fluent's
 * decelerate curve and its 83 ms step, a two-tone focus ring.
 */
export function fluent(): CoreKit {
  return defineKit({
    name: 'Fluent',
    accent: '#0078D4',
    radius: { base: 4, style: 'rounded' },
    typeScale: { base: 14, ratio: 1.25 },
    controlHeight: 32,
    motion: { speed: 1.2, easing: { cubicBezier: [0.0, 0.0, 0.0, 1.0] } },
    focusRing: { width: 2, offset: 1, style: 'twoTone' },
  });
}

/**
 * A dense professional tool: a teal accent on near-neutral greys with
 * strong contrast, 3pt corners, compact density, a 12pt ramp at ratio 1.15,
 * 26pt controls, flat surfaces, strong strokes, a focus ring that touches
 * the control.
 */
export function graphite(): CoreKit {
  return defineKit({
    name: 'Graphite',
    accent: '#1F9E8F',
    neutral: { hue: 250, chroma: 0.004, contrast: 0.8 },
    radius: { base: 3, style: 'rounded' },
    density: 'compact',
    typeScale: { base: 12, ratio: 1.15, regular: 400, emphasis: 600 },
    controlHeight: 26,
    elevation: 'flat',
    stroke: { width: 1, contrast: 0.8 },
    focusRing: { width: 2, offset: 0 },
  });
}

/**
 * A friendly consumer app: a tangerine accent on warm, soft greys,
 * pill-shaped controls, comfortable density, a 15pt ramp at ratio 1.25 with
 * bold titles, 34pt controls, shadows, light strokes, a wide focus ring.
 */
export function sorbet(): CoreKit {
  return defineKit({
    name: 'Sorbet',
    accent: '#E8590C',
    neutral: { hue: 55, chroma: 0.015, contrast: 0.4 },
    radius: { base: 12, style: 'pill' },
    density: 'comfortable',
    typeScale: { base: 15, ratio: 1.25, regular: 400, emphasis: 700 },
    controlHeight: 34,
    elevation: 'shadow',
    stroke: { width: 1, contrast: 0.3 },
    focusRing: { width: 3, offset: 2 },
  });
}

/**
 * A reading and writing app: an ink-red accent on warm paper greys at full
 * contrast, square corners, a 14pt ramp at ratio 1.333 with bold titles,
 * 30pt controls, tinted surfaces and full-strength strokes.
 */
export function paper(): CoreKit {
  return defineKit({
    name: 'Paper',
    accent: '#B3261E',
    neutral: { hue: 85, chroma: 0.012, contrast: 1.0 },
    radius: { base: 0, style: 'sharp' },
    density: 'regular',
    typeScale: { base: 14, ratio: 1.333, regular: 400, emphasis: 700 },
    controlHeight: 30,
    elevation: 'tinted',
    stroke: { width: 1, contrast: 1.0 },
    focusRing: { width: 2, offset: 2 },
  });
}

/** The built-in kits, in Aluminium's order. */
export const BUILTIN_KIT_NAMES = ['aluminium', 'graphite', 'sorbet', 'paper', 'fluent'] as const;

export type BuiltinKitName = (typeof BUILTIN_KIT_NAMES)[number];

/** A fresh copy of a built-in kit. */
export function builtinKit(name: BuiltinKitName): CoreKit {
  switch (name) {
    case 'aluminium':
      return aluminium();
    case 'graphite':
      return graphite();
    case 'sorbet':
      return sorbet();
    case 'paper':
      return paper();
    case 'fluent':
      return fluent();
  }
}

/** Whether `accent` is the system accent (`"system"`, any case, as Aluminium reads it). */
export function isSystemAccent(accent: Accent): boolean {
  return accent.trim().toLowerCase() === 'system';
}
