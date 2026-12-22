/**
 * `buildTheme`: kit parameters -> reference ramps -> semantic tokens.
 *
 * A faithful port of Aluminium's `DesignKit::build_for`
 * (`crates/aluminium-core/src/theme/kit/build.rs`): the same algorithm in
 * the same order of operations, so one kit gives the same colours and
 * metrics on the web as it does natively. `build.test.ts` holds it to
 * goldens printed by the Rust build (`native/kit-golden`).
 *
 * Numeric model. Aluminium keeps kit parameters and metrics as `f32` and
 * does colour maths in `f64`. JavaScript numbers are `f64`, so:
 *  - every kit parameter is first rounded to `f32` (`Math.fround`), as it
 *    would be when stored in the Rust struct;
 *  - metric arithmetic (`f32` in Rust) rounds each intermediate result with
 *    `Math.fround` (exact for + - * / and sqrt);
 *  - colour arithmetic uses the `f32` parameters widened to `f64`, like
 *    `f64::from(x)`.
 */

import type { Oklch, Rgba } from './color';
import {
  WHITE,
  composite,
  contrastRatio,
  ensureContrast,
  formatHex,
  oklch,
  parseHex,
  rgb,
  rgba,
  shortestF32,
  toOklch,
  toRgba,
  withAlpha,
  withC,
  withL,
} from './color';
import { contrastIssues } from './contrast';
import type { ContrastIssue } from './contrast';
import type {
  Contrast,
  CoreKit,
  Easing,
  FocusRingStyle,
  FontFamily,
  HexColor,
  RadiusStyle,
} from './kit';
import { isSystemAccent, normalizeCanvas } from './kit';
import type { AbleKit } from '../kit/kit';
import { validateTexture } from '../kit/texture';
import { canvasGround, TEXTURE_INK, type CanvasGround, type CanvasWarning } from './canvas';

// ---------------------------------------------------------------------------
// The shape of a built theme

/** Aluminium's `ColorToken` variants in declaration order, in camelCase. */
export const COLOR_TOKENS = [
  'label',
  'secondaryLabel',
  'tertiaryLabel',
  'accent',
  'onAccent',
  'windowBackground',
  'controlBackground',
  'elevatedBackground',
  'separator',
  'fillHover',
  'fillPressed',
  'fillDisabled',
  'focusRing',
  'danger',
  'warning',
  'success',
  'link',
  'selectedBackground',
  'selectedLabel',
  'groupBackground',
  'sidebarBackground',
  'placeholder',
  'scrim',
  'info',
  'dangerBackground',
  'warningBackground',
  'successBackground',
  'infoBackground',
  'border',
  'strongBorder',
  'accentText',
  'groupBorder',
] as const;

export type ColorTokenName = (typeof COLOR_TOKENS)[number];

/** Aluminium's `TextRole` variants, largest first, in camelCase. */
export const TEXT_ROLES = [
  'largeTitle',
  'title1',
  'title2',
  'title3',
  'headline',
  'body',
  'callout',
  'footnote',
  'caption',
] as const;

export type TextRoleName = (typeof TEXT_ROLES)[number];

/** Aluminium's elevation levels above `none`, lowest first. */
export const ELEVATION_LEVELS = ['raised', 'overlay', 'dialog', 'drag'] as const;

export type ElevationLevelName = (typeof ELEVATION_LEVELS)[number];

export type Platform = 'macos' | 'windows' | 'linux';

/** One colour per appearance, as `#RRGGBB` or (when translucent) `#RRGGBBAA`. */
export interface ColorPair {
  light: HexColor;
  dark: HexColor;
}

/** The font of one text role. Sizes are in logical points (CSS px on the web). */
export interface TypeStyle {
  family: FontFamily;
  size: number;
  weight: number;
  lineHeight: number;
}

export interface Spacing {
  xxs: number;
  xs: number;
  sm: number;
  md: number;
  lg: number;
  xl: number;
  xxl: number;
}

/** The six-step radius scale. `none` is always 0; `full` is 999 (clamp to half the shorter side). */
export interface Radii {
  none: number;
  small: number;
  medium: number;
  large: number;
  xl: number;
  full: number;
}

export interface ThemeMetrics {
  spacing: Spacing;
  radius: Radii;
  /** The corner radius of a group, card or boxed list. */
  radiusGroup: number;
  /** Hairline border width (the same value as `stroke.hairline`). */
  borderWidth: number;
  stroke: { hairline: number; regular: number; strong: number };
  controlHeight: { small: number; regular: number; large: number };
  focusRing: { width: number; offset: number; style: FocusRingStyle };
}

/** Aluminium's `LayoutMetrics`: what each semantic space resolves to. */
export interface LayoutMetrics {
  /** Content to the window's leading and trailing edges. */
  windowMargin: number;
  /** Content to the window's top and bottom edges. */
  windowMarginBlock: number;
  /** Between sibling controls. */
  control: number;
  /** A label to its control; a control to its help text. */
  related: number;
  /** Between groups or sections. */
  group: number;
  /** A section header to its body. */
  sectionHeader: number;
  /** Between adjacent push buttons. */
  button: number;
  rowInsetHorizontal: number;
  rowInsetVertical: number;
  rowHeightSmall: number;
  rowHeightRegular: number;
  rowHeightLarge: number;
  formRowMinHeight: number;
  sidebarRowHeight: number;
  /** Gap between the rows of a grouped form; 0 means rows join inside one group. */
  rowGap: number;
  rowIconSize: number;
  /** The widest a readable column grows; `null` for no limit. */
  contentMaxWidth: number | null;
  sidebarWidth: { min: number; ideal: number; max: number };
  /** The platform's minimum hit target (20 macOS, 32 Windows, 34 GNOME), never the kit's own. */
  minHitTarget: number;
}

export interface Shadow {
  color: ColorPair;
  offsetX: number;
  offsetY: number;
  blur: number;
}

/** How one elevation level is drawn. */
export interface ElevationLevel {
  /** The shadow, if the level casts one. */
  shadow: Shadow | null;
  /** The surface's fill, resolved. */
  background: ColorPair | null;
  /** The token `background` is an alias of, when it is one (so a token layer can alias too). */
  backgroundToken: ColorTokenName | null;
}

export interface Motion {
  /** Micro-interactions: hover and press feedback. Milliseconds. */
  short: number;
  /** Most state transitions. Milliseconds. */
  medium: number;
  /** Larger movements: panels, sheets. Milliseconds. */
  long: number;
  easing: Easing;
}

/** A kit built into plain data: every token a web or native layer needs. */
export interface ResolvedTheme {
  /** The kit's name. */
  name: string;
  /** The platform whose conventions (minimum hit target) the theme was built for. */
  platform: Platform;
  /**
   * Which palette applies: `standard` is `colors`; `high` is `colors`
   * overlaid with `highContrast`; `system` follows the user's setting
   * (`prefers-contrast: more` on the web).
   */
  contrast: Contrast;
  /**
   * The kit asked for the system accent. On the web the accent tokens are
   * then derived from `SYSTEM_ACCENT_FALLBACK`; a token layer may substitute
   * CSS system colours (`AccentColor`, `AccentColorText`, `LinkText`) here.
   */
  accentIsSystem: boolean;
  /** Every colour token at standard contrast. */
  colors: Record<ColorTokenName, ColorPair>;
  /** Sparse: only the tokens whose colour differs at high contrast. */
  highContrast: Partial<Record<ColorTokenName, ColorPair>>;
  typeScale: Record<TextRoleName, TypeStyle>;
  /** Natively, the type scale is rescaled to the platform's body font. Not applied here. */
  typeRelativeToPlatformBody: boolean;
  metrics: ThemeMetrics;
  layout: LayoutMetrics;
  elevation: Record<ElevationLevelName, ElevationLevel>;
  motion: Motion;
}

/**
 * The stand-in seed for `accent: 'system'`: rgb(0, 122, 255), macOS system
 * blue. It is the seed Aluminium's own build derives from under
 * `Accent::System` before it swaps the accent tokens for platform system
 * colours, so every token that is *not* system-backed natively is identical
 * here.
 */
export const SYSTEM_ACCENT_FALLBACK: HexColor = '#007AFF';

// ---------------------------------------------------------------------------
// Parameters

const f = Math.fround;

/** Something `validateKit` found. */
export type KitWarning =
  | CanvasWarning
  | { kind: 'canvas-native' }
  | { kind: 'texture'; reason: 'machine' }
  | {
      kind: 'parameter';
      /** The parameter's path as in Aluminium's TOML (`radius.base`). */
      name: string;
      value: number;
      used: number;
    }
  | { kind: 'hitTarget'; platform: Platform; controlHeight: number; minimum: number }
  | ({ kind: 'contrast' } & ContrastIssue);

type ParameterWarning = Extract<KitWarning, { kind: 'parameter' }>;

/** The kit's parameters after clamping, as the build uses them (all `f32` values). */
interface Params {
  neutralHue: number;
  neutralChroma: number;
  neutralContrast: number;
  radiusBase: number;
  density: number;
  typeBase: number;
  typeRatio: number;
  controlHeight: number;
  strokeWidth: number;
  strokeContrast: number;
  motionSpeed: number;
  easing: Easing;
  focusWidth: number;
  focusOffset: number;
}

/**
 * Clamp `value` (as `f32`) into `lo..=hi`; a non-finite value becomes
 * `fallback`. Notes a warning when it changed.
 */
function clampParam(
  warnings: ParameterWarning[],
  name: string,
  value: number,
  lo: number,
  hi: number,
  fallback: number,
): number {
  const v = f(value);
  const lo32 = f(lo);
  const hi32 = f(hi);
  const used = Number.isFinite(v) ? (v < lo32 ? lo32 : v > hi32 ? hi32 : v) : f(fallback);
  if (used !== v) {
    warnings.push({ kind: 'parameter', name, value: shortestF32(v), used: shortestF32(used) });
  }
  return used;
}

/** A font weight as Rust's `u16`. */
function weightU16(weight: number): number {
  if (!Number.isFinite(weight)) return Number.isNaN(weight) ? 0 : weight > 0 ? 65535 : 0;
  const n = Math.trunc(weight);
  return n < 0 ? 0 : n > 65535 ? 65535 : n;
}

function clampWeight(weight: number): number {
  const w = weightU16(weight);
  return w < 1 ? 1 : w > 1000 ? 1000 : w;
}

const DEFAULT_EASING: Easing = { cubicBezier: [0.2, 0.0, 0.0, 1.0] };

function params(kit: CoreKit): [Params, ParameterWarning[]] {
  const w: ParameterWarning[] = [];
  let hue = f(kit.neutral.hue);
  if (!Number.isFinite(hue)) {
    w.push({ kind: 'parameter', name: 'neutral.hue', value: hue, used: 0 });
    hue = 0;
  }
  let density: number;
  if (typeof kit.density === 'number') {
    density = clampParam(w, 'density', kit.density, 0.5, 2.0, 1.0);
  } else {
    density = kit.density === 'compact' ? f(0.85) : kit.density === 'comfortable' ? f(1.15) : 1.0;
  }
  let easing: Easing = kit.motion.easing;
  if (typeof easing !== 'string') {
    const curve = easing.cubicBezier.map((v) => f(v));
    if (!curve.every((v) => Number.isFinite(v))) {
      w.push({ kind: 'parameter', name: 'motion.easing', value: Number.NaN, used: 0 });
      easing = DEFAULT_EASING;
    }
  }
  for (const [name, weight] of [
    ['type_scale.regular', kit.typeScale.regular],
    ['type_scale.emphasis', kit.typeScale.emphasis],
  ] as const) {
    const raw = weightU16(weight);
    const used = clampWeight(weight);
    if (used !== raw) {
      w.push({ kind: 'parameter', name, value: raw, used });
    }
  }
  // Field order is the order of the warnings, as in the Rust struct literal.
  const neutralChroma = clampParam(w, 'neutral.chroma', kit.neutral.chroma, 0.0, 0.08, 0.0);
  const neutralContrast = clampParam(w, 'neutral.contrast', kit.neutral.contrast, 0.0, 1.0, 0.5);
  const radiusBase = clampParam(w, 'radius.base', kit.radius.base, 0.0, 48.0, 6.0);
  const typeBase = clampParam(w, 'type_scale.base', kit.typeScale.base, 8.0, 32.0, 13.0);
  const typeRatio = clampParam(w, 'type_scale.ratio', kit.typeScale.ratio, 1.0, 2.0, 1.2);
  const controlHeight = clampParam(w, 'control_height', kit.controlHeight, 16.0, 64.0, 28.0);
  const strokeWidth = clampParam(w, 'stroke.width', kit.stroke.width, 0.5, 4.0, 1.0);
  const strokeContrast = clampParam(w, 'stroke.contrast', kit.stroke.contrast, 0.0, 1.0, 0.5);
  const motionSpeed = clampParam(w, 'motion.speed', kit.motion.speed, 0.25, 4.0, 1.0);
  const focusWidth = clampParam(w, 'focus_ring.width', kit.focusRing.width, 1.0, 6.0, 2.0);
  const focusOffset = clampParam(w, 'focus_ring.offset', kit.focusRing.offset, -4.0, 6.0, 2.0);
  return [
    {
      neutralHue: hue,
      neutralChroma,
      neutralContrast,
      radiusBase,
      density,
      typeBase,
      typeRatio,
      controlHeight,
      strokeWidth,
      strokeContrast,
      motionSpeed,
      easing,
      focusWidth,
      focusOffset,
    },
    w,
  ];
}

/** The density factor a kit builds with (after clamping). */
export function densityFactor(kit: CoreKit): number {
  return shortestF32(params(kit)[0].density);
}

// ---------------------------------------------------------------------------
// Colour

/** The default seeds for the status colours (OKLCH): red, amber, green, blue. */
const DANGER: Oklch = { l: 0.58, c: 0.2, h: 27.0 };
const WARNING: Oklch = { l: 0.72, c: 0.16, h: 70.0 };
const SUCCESS: Oklch = { l: 0.6, c: 0.15, h: 150.0 };
const INFO: Oklch = { l: 0.58, c: 0.15, h: 250.0 };

/**
 * One appearance's neutral ramp: `t` runs from the background end (0) to
 * the foreground end (1). Light runs L 1 -> 0.22, dark mirrors it
 * L 0.16 -> 0.98. Chroma peaks mid-ramp and is zero at both ends.
 */
interface Ramp {
  dark: boolean;
  hue: number;
  chroma: number;
}

function rampOklch(ramp: Ramp, t0: number): Oklch {
  const t = t0 < 0.0 ? 0.0 : t0 > 1.0 ? 1.0 : t0;
  const l = ramp.dark ? 0.16 + 0.82 * t : 1.0 - 0.78 * t;
  const x = 2.0 * t - 1.0;
  const taper = 1.0 - x * x;
  return oklch(l, ramp.chroma * taper, ramp.hue);
}

function rampAt(ramp: Ramp, t: number): Rgba {
  return toRgba(rampOklch(ramp, t));
}

/** The foreground end at `alpha`: a translucent ink for separators and state fills. */
function rampInk(ramp: Ramp, alpha: number): Rgba {
  return withAlpha(rampAt(ramp, 1.0), alpha);
}

/**
 * The colour along `seed` that contrasts by `min` with every background in
 * `against`.
 */
function passing(seed: Oklch, against: readonly Rgba[], min: number): Rgba {
  let color = toRgba(seed);
  for (const bg of against) {
    color = ensureContrast(withC(toOklch(color), seed.c), bg, min);
  }
  return color;
}

function statusSeed(seed: HexColor | null | undefined, fallback: Oklch): Oklch {
  return seed === null || seed === undefined ? fallback : toOklch(parseHex(seed));
}

/**
 * An accent and the text on it. Light: the accent darkens until white
 * reaches 4.5:1 (unless near-black already does). Dark: the accent stays if
 * white reaches 4.5:1, else it lightens until near-black does. Either way
 * the accent first contrasts 3:1 with the window.
 */
function accentPair(seed0: Oklch, window: Rgba, ink: Rgba, dark: boolean): [Rgba, Rgba] {
  const seed = dark
    ? withL(seed0, seed0.l > 0.62 ? seed0.l : 0.62)
    : withL(seed0, seed0.l < 0.35 ? 0.35 : seed0.l > 0.72 ? 0.72 : seed0.l);
  const accent = ensureContrast(seed, window, 3.0);
  const ok = (a: Rgba, on: Rgba): boolean => contrastRatio(on, a) >= 4.5;
  const accentOklch = withC(toOklch(accent), seed.c);
  if (dark) {
    if (ok(accent, WHITE)) {
      return [accent, WHITE];
    }
    return [ensureContrast(accentOklch, ink, 4.5), ink];
  }
  if (ok(accent, ink) && !ok(accent, WHITE)) {
    return [accent, ink];
  }
  return [ensureContrast(accentOklch, WHITE, 4.5), WHITE];
}

/** Every colour one appearance needs, standard and high contrast. */
interface Side {
  std: Record<ColorTokenName, Rgba>;
  high: Record<ColorTokenName, Rgba>;
  /** The status colours before `solveStates` turns them into text. */
  fills: Record<StatusName, Rgba>;
}

export type StatusName = 'danger' | 'warning' | 'success' | 'info';

/** The strength of the trough at high contrast in light appearance. */
const HIGH_TROUGH = 0.2;

/** `color` moved along its lightness until it reaches `min` on every background. */
function readable(color: Rgba, backgrounds: readonly Rgba[], min: number): Rgba {
  let out = color;
  for (let pass = 0; pass < 4; pass += 1) {
    let worst = Infinity;
    let against = out;
    for (const bg of backgrounds) {
      const ratio = contrastRatio(out, bg);
      if (ratio < worst) {
        worst = ratio;
        against = bg;
      }
    }
    if (worst >= min) break;
    out = ensureContrast(toOklch(out), against, min);
  }
  return out;
}

/** The fills of the kit's floating levels: a tinted kit's are lighter than any named background. */
function raisedSurfaces(kit: CoreKit, p: Params, c: Record<ColorTokenName, Rgba>, dark: boolean): Rgba[] {
  if (kit.elevation !== 'tinted') return [c.elevatedBackground];
  const n: Ramp = { dark, hue: p.neutralHue, chroma: p.neutralChroma };
  return (dark ? [0.08, 0.12, 0.16] : [0.0]).map((t) => rampAt(n, t));
}

/** Solve the text colours again for the states a person can put them in (Rust: `solve_states`). */
function solveStates(c: Record<ColorTokenName, Rgba>, raised: readonly Rgba[], dark: boolean, high: boolean, anchored: boolean): void {
  const minimum = high ? 7.0 : 4.5;
  const aim = minimum + 0.1;
  const states = (bgs: readonly Rgba[]): Rgba[] =>
    bgs.flatMap((bg) => [bg, composite(c.fillHover, bg), composite(c.fillPressed, bg)]);
  const window = c.windowBackground;
  const surfaces = [window, c.controlBackground, c.elevatedBackground, c.groupBackground, c.sidebarBackground, ...raised];
  const everywhere = states(surfaces);
  if (anchored) {
    c.label = readable(c.label, everywhere, high ? 12 : 7.1);
    c.tertiaryLabel = c.placeholder = readable(c.tertiaryLabel, surfaces, 4.6);
    c.strongBorder = readable(c.strongBorder, surfaces, high ? 4.6 : 3.1);
    c.focusRing = readable(c.focusRing, surfaces, high ? 4.6 : 3.1);
  }

  if (high) {
    // The fill gives way and the label stays, unless the fill would then
    // fade into the window: there the label turns white.
    let label = c.onAccent;
    let accent = readable(c.accent, [label], aim);
    if (contrastRatio(accent, window) < 3.0) {
      label = WHITE;
      accent = readable(c.accent, [label], aim);
    }
    c.accent = accent;
    c.selectedBackground = accent;
    c.onAccent = label;
    c.selectedLabel = label;
  }

  // A bright canvas can leave too little room between the accent and its
  // dark label. Use the opposite label and move the fill away from the page.
  if (anchored && (contrastRatio(c.accent, window) < 3 || contrastRatio(c.accent, c.onAccent) < minimum)) {
    c.onAccent = c.selectedLabel = dark ? rgb(0, 0, 0) : WHITE;
    c.accent = c.selectedBackground = readable(readable(c.accent, [window], 3.1), [c.onAccent], aim);
  }

  const troughs = high && !dark ? surfaces.map((bg) => composite(withAlpha(c.label, HIGH_TROUGH), bg)) : [];
  const secondary = readable(c.secondaryLabel, [...everywhere, ...troughs], aim);
  const onTint = (hundredths: number): Rgba =>
    readable(secondary, states(surfaces.map((bg) => composite(withAlpha(c.accent, hundredths / 100), bg))), aim);
  let tint = dark ? 16 : 12;
  while (tint > 6 && Math.abs(toOklch(onTint(tint)).l - toOklch(secondary).l) > 0.04) tint -= 1;
  c.secondaryLabel = onTint(tint);

  for (const token of ['accentText', 'link'] as const) c[token] = readable(c[token], everywhere, aim);
  for (const token of ['danger', 'warning', 'success', 'info'] as const) {
    c[token] = readable(c[token], [...everywhere, ...states([c[`${token}Background`]])], aim);
  }
}

function accentColor(kit: CoreKit) {
  return toOklch(parseHex(isSystemAccent(kit.accent) ? SYSTEM_ACCENT_FALLBACK : kit.accent));
}

function side(kit: CoreKit, p: Params, dark: boolean, ground?: CanvasGround): Side {
  const n: Ramp = { dark, hue: ground?.hue ?? p.neutralHue, chroma: p.neutralChroma };
  const k = p.neutralContrast;
  const s = p.strokeContrast;
  const c = {} as Record<ColorTokenName, Rgba>;
  const set = (token: ColorTokenName, color: Rgba): void => {
    c[token] = color;
  };

  // Backgrounds.
  let window: Rgba;
  let control: Rgba;
  let elevated: Rgba;
  let group: Rgba;
  let sidebar: Rgba;
  if (ground) {
    ({ window, control, elevated, group, sidebar } = ground);
  } else if (dark) {
    window = rampAt(n, 0.03 - 0.02 * k);
    control = rampAt(n, 0.07);
    elevated = rampAt(n, 0.12);
    group = rampAt(n, 0.07);
    sidebar = rampAt(n, 0.0);
  } else {
    window = rampAt(n, 0.015 + 0.025 * k);
    control = rampAt(n, 0.0);
    elevated = rampAt(n, 0.0);
    group = rampAt(n, 0.0);
    sidebar = rampAt(n, 0.05 + 0.03 * k);
  }
  const statusBg = (seed: Oklch): Rgba =>
    dark
      ? toRgba(oklch(ground?.statusLightness ?? 0.3, Math.min(seed.c, 0.06), seed.h))
      : toRgba(oklch(ground?.statusLightness ?? 0.95, Math.min(seed.c, 0.04), seed.h));
  const dangerSeed = statusSeed(kit.status.danger, DANGER);
  const warningSeed = statusSeed(kit.status.warning, WARNING);
  const successSeed = statusSeed(kit.status.success, SUCCESS);
  const infoSeed = statusSeed(kit.status.info, INFO);
  const dangerBg = statusBg(dangerSeed);
  const warningBg = statusBg(warningSeed);
  const successBg = statusBg(successSeed);
  const infoBg = statusBg(infoSeed);
  const textBgs = [window, control, elevated, group, sidebar, dangerBg, warningBg, successBg, infoBg];
  const contentBgs = [window, control, elevated, group];
  // Every background a label can sit on: content and the sidebar.
  const labelBgs = [window, control, elevated, group, sidebar];

  // Labels: each is pushed away from every background it is checked on,
  // aiming above the minimum (4.6, not 4.5: 8-bit rounding can land just
  // under the target).
  const label = passing(rampOklch(n, 1.0), textBgs, 7.0);
  const secondary = passing(rampOklch(n, 0.62 + 0.15 * k), labelBgs, 4.6);
  const tertiary = passing(rampOklch(n, 0.45 + 0.1 * k), labelBgs, 4.6);
  const strongBorder = passing(rampOklch(n, 0.5), [control, window], 3.0);
  const ink = dark ? rampAt(n, 0.0) : rampAt(n, 1.0);

  set('label', label);
  set('secondaryLabel', secondary);
  set('tertiaryLabel', tertiary);
  set('placeholder', tertiary);
  set('windowBackground', window);
  set('controlBackground', control);
  set('elevatedBackground', elevated);
  set('groupBackground', group);
  set('sidebarBackground', sidebar);
  const hover = dark ? 0.06 : 0.05;
  const pressed = dark ? 0.1 : 0.08;
  const disabled = dark ? 0.05 : 0.04;
  set('fillHover', rampInk(n, hover));
  set('fillPressed', rampInk(n, pressed));
  set('fillDisabled', rampInk(n, disabled));
  set('separator', rampInk(n, 0.08 + 0.12 * s));
  set('border', rampInk(n, 0.12 + 0.16 * s));
  set('strongBorder', strongBorder);
  set('scrim', withAlpha(rgb(0, 0, 0), dark ? 0.55 : 0.35));

  // Accent.
  const accentSeed = accentColor(kit);
  const [accent, onAccent] = accentPair(accentSeed, window, ink, dark);
  set('accent', accent);
  set('onAccent', onAccent);
  set('selectedBackground', accent);
  set('selectedLabel', onAccent);
  set('link', passing(accentSeed, labelBgs, 4.6));
  // The accent as text: the seed moved to 4.5:1 against every background
  // accent text sits on, the way `link` is.
  set('accentText', passing(accentSeed, labelBgs, 4.6));
  // The hairline around a group is the kit's separator.
  set('groupBorder', rampInk(n, 0.08 + 0.12 * s));
  const focusColor = kit.focusRing.color;
  const focusSeed =
    focusColor === null || focusColor === undefined ? accentSeed : toOklch(parseHex(focusColor));
  const focusBgs = [window, control, elevated, sidebar];
  set('focusRing', passing(focusSeed, focusBgs, 3.0));

  // Status: readable as text (4.5:1) on every content background.
  const status = (seed: Oklch): Rgba =>
    passing(dark ? withL(seed, seed.l > 0.72 ? seed.l : 0.72) : seed, contentBgs, 4.5);
  set('danger', status(dangerSeed));
  set('warning', status(warningSeed));
  set('success', status(successSeed));
  set('info', status(infoSeed));
  set('dangerBackground', dangerBg);
  set('warningBackground', warningBg);
  set('successBackground', successBg);
  set('infoBackground', infoBg);

  // High contrast: stronger labels, strokes and fills.
  const strong: [ColorTokenName, Rgba][] = [
    // Past the ramp's end: black or white, keeping the tint.
    ['label', passing(withL(rampOklch(n, 1.0), dark ? 1.0 : 0.08), textBgs, 12.0)],
    ['secondaryLabel', passing(rampOklch(n, 0.85), labelBgs, 7.0)],
    ['tertiaryLabel', passing(rampOklch(n, 0.7), labelBgs, 4.6)],
    ['placeholder', passing(rampOklch(n, 0.7), labelBgs, 4.6)],
    ['separator', rampInk(n, 0.35 + 0.15 * s)],
    ['groupBorder', rampInk(n, 0.35 + 0.15 * s)],
    ['border', rampInk(n, 0.45 + 0.15 * s)],
    ['strongBorder', passing(rampOklch(n, 0.75), [control, window], 4.5)],
    ['link', passing(accentSeed, labelBgs, 7.0)],
    ['accentText', passing(accentSeed, labelBgs, 7.0)],
    ['focusRing', passing(focusSeed, focusBgs, 4.5)],
  ];
  const high = { ...c };
  for (const [token, color] of strong) high[token] = color;
  const raised = ground ? Object.values(ground.levels) : raisedSurfaces(kit, p, c, dark);
  const fills = { danger: c.danger, warning: c.warning, success: c.success, info: c.info };
  solveStates(c, raised, dark, false, !!ground);
  solveStates(high, raised, dark, true, !!ground);
  return { std: c, high, fills };
}

/**
 * The status colours as fills. Aluminium has one token for both uses and
 * solves it as text; the web has `danger` and `danger-text`. Not part of the
 * port: nothing in `buildTheme` reads it.
 */
export function statusFills(kit: CoreKit, high = false): Record<StatusName, ColorPair> {
  const result = palette(kit, params(kit)[0]);
  return high ? result.highFills : result.fills;
}

function sameRgba(a: Rgba, b: Rgba): boolean {
  return a.r === b.r && a.g === b.g && a.b === b.b && a.a === b.a;
}

function palette(kit: CoreKit, p: Params) {
  const canvas = normalizeCanvas(kit.canvas);
  const warnings: CanvasWarning[] = [];
  const webKit: Partial<AbleKit> = kit;
  validateTexture(webKit.web?.texture);
  const texture = webKit.purpose !== 'machine' && kit.contrast !== 'high' && webKit.web?.texture;
  function appearance(dark: boolean) {
    const peak = texture ? TEXTURE_INK[texture.intensity][dark ? 'dark' : 'light'] : 0;
    const accentAt = (window: Rgba) => {
      const ink = toRgba(oklch(dark ? 0.16 : 0.22, 0, 0));
      return accentPair(accentColor(kit), window, ink, dark)[0];
    };
    const ground = canvas && canvasGround(canvas, dark, false, p.neutralContrast, peak, accentAt, warnings);
    const more = canvas && canvasGround(canvas, dark, true, p.neutralContrast, 0, accentAt, warnings);
    const normal = side(kit, p, dark, ground);
    const changed = more && (!ground || !sameRgba(ground.window, more.window));
    const strong = changed ? side(kit, p, dark, more) : normal;
    return { ...normal, high: strong.high, highFills: strong.fills, ground, more };
  }
  const light = appearance(false);
  const dark = appearance(true);
  function status(key: 'fills' | 'highFills') {
    const pair = (name: StatusName): ColorPair => ({ light: formatHex(light[key][name]), dark: formatHex(dark[key][name]) });
    return { danger: pair('danger'), warning: pair('warning'), success: pair('success'), info: pair('info') };
  }
  const colors = {} as Record<ColorTokenName, ColorPair>;
  for (const token of COLOR_TOKENS) {
    colors[token] = { light: formatHex(light.std[token]), dark: formatHex(dark.std[token]) };
  }
  // Sparse: only the tokens that differ from the standard palette.
  const high: Partial<Record<ColorTokenName, ColorPair>> = {};
  for (const token of COLOR_TOKENS) {
    const l = light.high[token];
    const d = dark.high[token];
    if (!sameRgba(light.std[token], l) || !sameRgba(dark.std[token], d)) {
      high[token] = { light: formatHex(l), dark: formatHex(d) };
    }
  }
  const levels = (key: 'ground' | 'more') => {
    const result = elevation(kit, p, key === 'ground' ? colors : { ...colors, ...high });
    for (const level of ELEVATION_LEVELS) {
      const entry = result[level];
      if (light[key]) entry.background!.light = formatHex(light[key].levels[level]);
      if (dark[key]) {
        entry.background!.dark = formatHex(dark[key].levels[level]);
        entry.backgroundToken = null;
      }
    }
    return result;
  };
  const standardLevels = levels('ground');
  return {
    colors, highContrast: high, warnings, fills: status('fills'), highFills: status('highFills'),
    elevation: standardLevels, highElevation: canvas ? levels('more') : standardLevels,
  };
}

// ---------------------------------------------------------------------------
// Type, metrics, layout, motion, elevation

/** Rust's `f32::round` for the non-negative values the build rounds. */
function round(v: number): number {
  return v < 0 ? -Math.round(-v) : Math.round(v);
}

function typeScale(kit: CoreKit, p: Params): Record<TextRoleName, TypeStyle> {
  const ramp = kit.typeScale;
  const b = p.typeBase;
  const r = p.typeRatio;
  const regular = clampWeight(ramp.regular);
  const emphasis = clampWeight(ramp.emphasis);
  const style = (size0: number, weight: number): TypeStyle => {
    const rounded = round(size0);
    const size = rounded > 1.0 ? rounded : 1.0;
    const lead = f(size * f(0.4));
    const line = f(size + round(lead < 3.0 ? 3.0 : lead > 6.0 ? 6.0 : lead));
    return { family: ramp.family, size, weight, lineHeight: line };
  };
  // `powi` by squaring, each product rounded to f32.
  const r2 = f(r * r);
  const r3 = f(r * r2);
  const r4 = f(r2 * r2);
  return {
    largeTitle: style(f(b * r4), emphasis),
    title1: style(f(b * r3), emphasis),
    title2: style(f(b * r2), emphasis),
    title3: style(f(b * r), emphasis),
    headline: style(b, emphasis),
    body: style(b, regular),
    callout: style(f(b / f(Math.sqrt(r))), regular),
    footnote: style(f(b / r), regular),
    caption: style(f(b / f(Math.pow(r, 1.5))), regular),
  };
}

/** `v` rounded to whole points, at least 1 when `v` is positive. */
function pt(v: number): number {
  if (v > 0.0) {
    const r = round(v);
    return r > 1.0 ? r : 1.0;
  }
  return 0.0;
}

/** `v` rounded to half points. */
function half(v: number): number {
  return f(round(f(v * 2.0)) / 2.0);
}

const FULL = 999.0;

/** A group's radius: one and a half times the base, to the half point; none when sharp. */
function radiusGroup(style: RadiusStyle, base: number): number {
  return style === 'sharp' ? 0.0 : half(f(base * 1.5));
}

function metrics(kit: CoreKit, p: Params): ThemeMetrics {
  const d = p.density;
  const b = p.radiusBase;
  let radius: Radii;
  switch (kit.radius.style) {
    case 'sharp':
      radius = { none: 0, small: 0.0, medium: 0.0, large: 0.0, xl: 0.0, full: FULL };
      break;
    case 'pill':
      radius = {
        none: 0,
        small: half(f(b / 2.0)),
        medium: FULL,
        large: half(f(b * 2.0)),
        xl: half(f(b * 3.0)),
        full: FULL,
      };
      break;
    default:
      radius = {
        none: 0,
        small: half(f(b / 2.0)),
        medium: half(b),
        large: half(f(b * 2.0)),
        xl: half(f(b * 3.0)),
        full: FULL,
      };
  }
  const h = f(p.controlHeight * d);
  const width = shortestF32(p.strokeWidth);
  return {
    spacing: {
      xxs: pt(f(2.0 * d)),
      xs: pt(f(4.0 * d)),
      sm: pt(f(8.0 * d)),
      md: pt(f(12.0 * d)),
      lg: pt(f(16.0 * d)),
      xl: pt(f(24.0 * d)),
      xxl: pt(f(32.0 * d)),
    },
    radius,
    radiusGroup: radiusGroup(kit.radius.style, b),
    borderWidth: width,
    stroke: { hairline: width, regular: width, strong: shortestF32(f(p.strokeWidth * 2.0)) },
    controlHeight: {
      small: pt(f(h * f(0.8))),
      regular: pt(h),
      large: pt(f(h * f(1.2))),
    },
    focusRing: {
      width: shortestF32(p.focusWidth),
      offset: shortestF32(p.focusOffset),
      style: kit.focusRing.style,
    },
  };
}

/** Each platform's minimum hit target, in points (`LayoutMetrics::for_platform`). */
export const MIN_HIT_TARGET: Record<Platform, number> = { macos: 20, windows: 32, linux: 34 };

/**
 * The kit's layout table: a strict 4pt grid at regular density, every
 * value scaled by density and rounded to whole points.
 */
function layout(p: Params, minHitTarget: number): LayoutMetrics {
  const d = p.density;
  return {
    windowMargin: pt(f(24.0 * d)),
    windowMarginBlock: pt(f(24.0 * d)),
    control: pt(f(8.0 * d)),
    related: pt(f(4.0 * d)),
    group: pt(f(24.0 * d)),
    sectionHeader: pt(f(8.0 * d)),
    button: pt(f(8.0 * d)),
    rowInsetHorizontal: pt(f(12.0 * d)),
    rowInsetVertical: pt(f(8.0 * d)),
    rowHeightSmall: pt(f(32.0 * d)),
    rowHeightRegular: pt(f(36.0 * d)),
    rowHeightLarge: pt(f(44.0 * d)),
    formRowMinHeight: pt(f(44.0 * d)),
    sidebarRowHeight: pt(f(32.0 * d)),
    rowGap: 0.0,
    rowIconSize: pt(f(16.0 * d)),
    contentMaxWidth: 720.0,
    sidebarWidth: { min: 180.0, ideal: 240.0, max: 320.0 },
    // The platform's minimum, not the kit's own smallest control.
    minHitTarget,
  };
}

function motion(p: Params): Motion {
  const ms = (base: number): number => round(f(base / p.motionSpeed));
  const easing: Easing =
    typeof p.easing === 'string'
      ? p.easing
      : {
          cubicBezier: [
            shortestF32(p.easing.cubicBezier[0]),
            shortestF32(p.easing.cubicBezier[1]),
            shortestF32(p.easing.cubicBezier[2]),
            shortestF32(p.easing.cubicBezier[3]),
          ],
        };
  return { short: ms(100.0), medium: ms(200.0), long: ms(350.0), easing };
}

function elevation(
  kit: CoreKit,
  p: Params,
  colors: Record<ColorTokenName, ColorPair>,
): Record<ElevationLevelName, ElevationLevel> {
  const elevated = (): Pick<ElevationLevel, 'background' | 'backgroundToken'> => ({
    background: { ...colors.elevatedBackground },
    backgroundToken: 'elevatedBackground',
  });
  switch (kit.elevation) {
    case 'flat': {
      const level = (): ElevationLevel => ({ shadow: null, ...elevated() });
      return { raised: level(), overlay: level(), dialog: level(), drag: level() };
    }
    case 'tinted': {
      const ramp = (dark: boolean): Ramp => ({ dark, hue: p.neutralHue, chroma: p.neutralChroma });
      // Light: each level whiter than the window; dark: each lighter.
      const tint = (lightT: number, darkT: number): ElevationLevel => ({
        shadow: null,
        background: {
          light: formatHex(rampAt(ramp(false), lightT)),
          dark: formatHex(rampAt(ramp(true), darkT)),
        },
        backgroundToken: null,
      });
      return {
        raised: tint(0.0, 0.08),
        overlay: tint(0.0, 0.12),
        dialog: tint(0.0, 0.16),
        drag: tint(0.0, 0.2),
      };
    }
    default: {
      const level = (light: number, dark: number, y: number, blur: number): ElevationLevel => ({
        shadow: {
          color: { light: formatHex(rgba(0, 0, 0, light)), dark: formatHex(rgba(0, 0, 0, dark)) },
          offsetX: 0.0,
          offsetY: y,
          blur,
        },
        ...elevated(),
      });
      return {
        raised: level(26, 77, 1.0, 2.0),
        overlay: level(41, 102, 4.0, 16.0),
        dialog: level(61, 128, 16.0, 40.0),
        drag: level(51, 115, 8.0, 24.0),
      };
    }
  }
}

// ---------------------------------------------------------------------------
// Build

/**
 * Derive the complete theme for `platform` (default `'macos'`), whose
 * minimum hit target it keeps and, with `fitHitTarget`, raises controls to.
 * Colours do not depend on the platform; only `layout.minHitTarget` and a
 * `fitHitTarget` kit's control heights do.
 *
 * Never fails on numbers: out-of-range or non-finite parameters are clamped
 * or replaced by their defaults, exactly as Aluminium does (`validateKit`
 * reports them). It throws only for a colour string that is not
 * `#RRGGBB`/`#RRGGBBAA` (or `'system'` for the accent), which Aluminium
 * rejects when it loads the kit.
 *
 * `accent: 'system'`: the web has no system accent, so the accent tokens
 * (`accent`, `onAccent`, `link`, `accentText`, `selectedBackground`,
 * `selectedLabel`, `focusRing`) are derived from `SYSTEM_ACCENT_FALLBACK`
 * and `accentIsSystem` is set. Natively those tokens are platform system
 * colours instead.
 */
export function buildTheme(kit: CoreKit, platform: Platform = 'macos'): ResolvedTheme {
  return buildThemeData(kit, platform).theme;
}

/** Regional density changes only layout and metrics. Avoid solving the same palette again. */
export function buildMetrics(kit: CoreKit, platform: Platform = 'macos') {
  const [p] = params(kit);
  const minHitTarget = MIN_HIT_TARGET[platform];
  if (kit.fitHitTarget && f(p.controlHeight * p.density) < minHitTarget) {
    p.controlHeight = f(minHitTarget / p.density);
  }
  return { metrics: metrics(kit, p), layout: layout(p, minHitTarget) };
}

/** Keep the web's status fills, elevated surfaces and diagnostics from the same solve. */
export function buildThemeData(kit: CoreKit, platform: Platform = 'macos') {
  const [p] = params(kit);
  const { colors, highContrast, elevation, ...details } = palette(kit, p);
  const theme: ResolvedTheme = {
    name: kit.name,
    platform,
    contrast: kit.contrast,
    accentIsSystem: isSystemAccent(kit.accent),
    colors,
    highContrast,
    typeScale: typeScale(kit, p),
    typeRelativeToPlatformBody: kit.typeScale.relativeToPlatformBody,
    ...buildMetrics(kit, platform),
    elevation,
    motion: motion(p),
  };
  return { theme, ...details };
}

/** Whether a theme with `contrast` shows its high-contrast palette, given the user's setting. */
export function isHighContrast(contrast: Contrast, increaseContrast: boolean): boolean {
  return contrast === 'high' || (contrast === 'system' && increaseContrast);
}

/**
 * Every colour token for one appearance, at standard or high contrast
 * (`highContrast` overlays the theme's sparse high-contrast entries).
 */
export function resolveColors(
  theme: Pick<ResolvedTheme, 'colors' | 'highContrast'>,
  appearance: 'light' | 'dark',
  highContrast = false,
): Record<ColorTokenName, HexColor> {
  const out = {} as Record<ColorTokenName, HexColor>;
  for (const token of COLOR_TOKENS) {
    const pair = (highContrast ? theme.highContrast[token] : undefined) ?? theme.colors[token];
    out[token] = pair[appearance];
  }
  return out;
}

/**
 * Check a kit for `platform`: parameters out of range (font weights
 * included), controls shorter than the platform's minimum hit target, and
 * every token pair in `CONTRAST_PAIRS` of the built theme, in light and
 * dark, at standard and high contrast. An empty list means the kit passes.
 *
 * With `accent: 'system'` the contrast check runs on the fallback accent,
 * where Aluminium checks the platform's reference system colours, so the
 * two can disagree for that case only.
 */
export function validateKit(kit: CoreKit, platform: Platform = 'macos'): KitWarning[] {
  const warnings: KitWarning[] = [...params(kit)[1]];
  const { theme, warnings: canvasWarnings } = buildThemeData(kit, platform);
  warnings.push(...canvasWarnings);
  if (normalizeCanvas(kit.canvas)) warnings.push({ kind: 'canvas-native' });
  const minimum = MIN_HIT_TARGET[platform];
  const controlHeight = theme.metrics.controlHeight.regular;
  if (controlHeight < minimum) {
    warnings.push({ kind: 'hitTarget', platform, controlHeight, minimum });
  }
  for (const issue of contrastIssues(theme)) {
    warnings.push({ kind: 'contrast', ...issue });
  }
  return warnings;
}
