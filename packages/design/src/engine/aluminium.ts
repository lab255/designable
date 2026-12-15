/**
 * A kit in the form Aluminium reads: the snake_case object its serde
 * `DesignKit` (de)serialises (`toAluminiumKit` / `fromAluminiumKit`), and
 * the same as TOML (`toAluminiumToml`), so that
 * `DesignKit::from_toml(toAluminiumToml(kit))` is the kit `buildTheme` built
 * from.
 *
 * Shapes follow `crates/aluminium-core/src/theme/kit/{mod,serde_impls}.rs`:
 *  - colours are `"#RRGGBB"` (`"#RRGGBBAA"` when not opaque), upper case;
 *    the accent may be `"system"`;
 *  - enums are snake_case strings (`"two_tone"`, `"ease_in_out"`), except
 *    the font family, which serde writes as the variant name (`"System"`,
 *    `"Mono"`, `"MonoDigits"`);
 *  - a density factor is `{ factor = 1.1 }`, a Bézier easing
 *    `{ cubic_bezier = [x1, y1, x2, y2] }`;
 *  - an unset status or focus-ring colour is `null` in the object and
 *    absent in TOML (which has no null).
 */

import { formatHex, parseHex, shortestF32 } from './color';
import type {
  Accent,
  Contrast,
  CoreKit,
  Density,
  Easing,
  ElevationStyle,
  FocusRingStyle,
  FontFamily,
  HexColor,
  RadiusStyle,
} from './kit';
import { defaultKit, isSystemAccent } from './kit';

export type AluminiumDensity = 'compact' | 'regular' | 'comfortable' | { factor: number };

export type AluminiumEasing =
  | 'linear'
  | 'ease_in'
  | 'ease_out'
  | 'ease_in_out'
  | { cubic_bezier: [number, number, number, number] };

export type AluminiumFontFamily = 'System' | 'Mono' | 'MonoDigits';

export type AluminiumFocusRingStyle = 'outline' | 'two_tone' | 'inset';

/** Aluminium's `DesignKit` as serde writes it (field order as in the Rust struct). */
export interface AluminiumKit {
  name: string;
  accent: string;
  neutral: { hue: number; chroma: number; contrast: number };
  status: {
    danger: string | null;
    warning: string | null;
    success: string | null;
    info: string | null;
  };
  radius: { base: number; style: RadiusStyle };
  density: AluminiumDensity;
  type_scale: {
    family: AluminiumFontFamily;
    base: number;
    ratio: number;
    regular: number;
    emphasis: number;
    relative_to_platform_body: boolean;
  };
  control_height: number;
  fit_hit_target: boolean;
  elevation: ElevationStyle;
  stroke: { width: number; contrast: number };
  motion: { speed: number; easing: AluminiumEasing };
  focus_ring: {
    width: number;
    offset: number;
    color: string | null;
    style: AluminiumFocusRingStyle;
  };
  contrast: Contrast;
}

/** An `AluminiumKit` with any field (or nested field) missing, as a partial TOML file is. */
export type AluminiumKitInput = {
  [K in keyof AluminiumKit]?: AluminiumKit[K] extends string | number | boolean
    ? AluminiumKit[K]
    : K extends 'density'
      ? AluminiumDensity
      : Partial<AluminiumKit[K]>;
};

const FAMILY_TO_WIRE: Record<FontFamily, AluminiumFontFamily> = {
  system: 'System',
  mono: 'Mono',
  monoDigits: 'MonoDigits',
};

const FAMILY_FROM_WIRE: Record<AluminiumFontFamily, FontFamily> = {
  System: 'system',
  Mono: 'mono',
  MonoDigits: 'monoDigits',
};

const RING_TO_WIRE: Record<FocusRingStyle, AluminiumFocusRingStyle> = {
  outline: 'outline',
  twoTone: 'two_tone',
  inset: 'inset',
};

const RING_FROM_WIRE: Record<AluminiumFocusRingStyle, FocusRingStyle> = {
  outline: 'outline',
  two_tone: 'twoTone',
  inset: 'inset',
};

type NamedEasing = Exclude<Easing, object>;
type NamedWireEasing = Exclude<AluminiumEasing, object>;

const EASING_TO_WIRE: Record<NamedEasing, NamedWireEasing> = {
  linear: 'linear',
  easeIn: 'ease_in',
  easeOut: 'ease_out',
  easeInOut: 'ease_in_out',
};

const EASING_FROM_WIRE: Record<NamedWireEasing, NamedEasing> = {
  linear: 'linear',
  ease_in: 'easeIn',
  ease_out: 'easeOut',
  ease_in_out: 'easeInOut',
};

function wireColor(color: HexColor | null | undefined): string | null {
  return color === null || color === undefined ? null : formatHex(parseHex(color));
}

function wireAccent(accent: Accent): string {
  return isSystemAccent(accent) ? 'system' : formatHex(parseHex(accent));
}

/** A font weight as Rust's `u16`. */
function wireWeight(weight: number): number {
  if (Number.isNaN(weight)) return 0;
  const n = Math.trunc(weight);
  return n < 0 ? 0 : n > 65535 ? 65535 : n;
}

/**
 * The kit as the plain object Aluminium's serde expects (JSON-serialisable
 * as long as every number is finite). Numbers are the `f32` Aluminium
 * would store, written as their shortest decimal; nothing is clamped (the
 * native build clamps, as `buildTheme` does).
 */
export function toAluminiumKit(kit: CoreKit): AluminiumKit {
  const n = shortestF32;
  const easing = kit.motion.easing;
  return {
    name: kit.name,
    accent: wireAccent(kit.accent),
    neutral: {
      hue: n(kit.neutral.hue),
      chroma: n(kit.neutral.chroma),
      contrast: n(kit.neutral.contrast),
    },
    status: {
      danger: wireColor(kit.status.danger),
      warning: wireColor(kit.status.warning),
      success: wireColor(kit.status.success),
      info: wireColor(kit.status.info),
    },
    radius: { base: n(kit.radius.base), style: kit.radius.style },
    density: typeof kit.density === 'number' ? { factor: n(kit.density) } : kit.density,
    type_scale: {
      family: FAMILY_TO_WIRE[kit.typeScale.family],
      base: n(kit.typeScale.base),
      ratio: n(kit.typeScale.ratio),
      regular: wireWeight(kit.typeScale.regular),
      emphasis: wireWeight(kit.typeScale.emphasis),
      relative_to_platform_body: kit.typeScale.relativeToPlatformBody,
    },
    control_height: n(kit.controlHeight),
    fit_hit_target: kit.fitHitTarget,
    elevation: kit.elevation,
    stroke: { width: n(kit.stroke.width), contrast: n(kit.stroke.contrast) },
    motion: {
      speed: n(kit.motion.speed),
      easing:
        typeof easing === 'string'
          ? EASING_TO_WIRE[easing]
          : {
              cubic_bezier: [
                n(easing.cubicBezier[0]),
                n(easing.cubicBezier[1]),
                n(easing.cubicBezier[2]),
                n(easing.cubicBezier[3]),
              ],
            },
    },
    focus_ring: {
      width: n(kit.focusRing.width),
      offset: n(kit.focusRing.offset),
      color: wireColor(kit.focusRing.color),
      style: RING_TO_WIRE[kit.focusRing.style],
    },
    contrast: kit.contrast,
  };
}

function densityFromWire(density: AluminiumDensity | undefined, fallback: Density): Density {
  if (density === undefined) return fallback;
  return typeof density === 'string' ? density : density.factor;
}

function easingFromWire(easing: AluminiumEasing | undefined, fallback: Easing): Easing {
  if (easing === undefined) return fallback;
  if (typeof easing === 'string') return EASING_FROM_WIRE[easing];
  const [a, b, c, d] = easing.cubic_bezier;
  return { cubicBezier: [a, b, c, d] };
}

/**
 * A `CoreKit` from Aluminium's wire object. Every field is optional and
 * takes `DesignKit::new`'s default (each nested table its own default), as
 * `DesignKit::from_toml` does.
 */
export function fromAluminiumKit(wire: AluminiumKitInput): CoreKit {
  const base = defaultKit();
  const ts = wire.type_scale ?? {};
  const ring = wire.focus_ring ?? {};
  return {
    name: wire.name ?? base.name,
    accent: wire.accent === undefined ? base.accent : wireAccent(wire.accent),
    neutral: { ...base.neutral, ...wire.neutral },
    status: {
      danger: wire.status?.danger ?? null,
      warning: wire.status?.warning ?? null,
      success: wire.status?.success ?? null,
      info: wire.status?.info ?? null,
    },
    radius: { ...base.radius, ...wire.radius },
    density: densityFromWire(wire.density, base.density),
    typeScale: {
      family: ts.family === undefined ? base.typeScale.family : FAMILY_FROM_WIRE[ts.family],
      base: ts.base ?? base.typeScale.base,
      ratio: ts.ratio ?? base.typeScale.ratio,
      regular: ts.regular ?? base.typeScale.regular,
      emphasis: ts.emphasis ?? base.typeScale.emphasis,
      relativeToPlatformBody:
        ts.relative_to_platform_body ?? base.typeScale.relativeToPlatformBody,
    },
    controlHeight: wire.control_height ?? base.controlHeight,
    fitHitTarget: wire.fit_hit_target ?? base.fitHitTarget,
    elevation: wire.elevation ?? base.elevation,
    stroke: { ...base.stroke, ...wire.stroke },
    motion: {
      speed: wire.motion?.speed ?? base.motion.speed,
      easing: easingFromWire(wire.motion?.easing, base.motion.easing),
    },
    focusRing: {
      width: ring.width ?? base.focusRing.width,
      offset: ring.offset ?? base.focusRing.offset,
      color: ring.color ?? null,
      style: ring.style === undefined ? base.focusRing.style : RING_FROM_WIRE[ring.style],
    },
    contrast: wire.contrast ?? base.contrast,
  };
}

// ---------------------------------------------------------------------------
// TOML

/** A TOML string, quoted the way Rust's `toml` writer chooses to. */
function tomlString(s: string): string {
  // eslint-disable-next-line no-control-regex
  const controls = /[\u0000-\u0008\u000A-\u001F\u007F]/.test(s);
  if (!controls && !s.includes('\\') && !s.includes('"')) {
    return `"${s}"`;
  }
  if (!controls && !s.includes("'")) {
    return `'${s}'`;
  }
  let out = '"';
  for (const ch of s) {
    const code = ch.codePointAt(0) ?? 0;
    if (ch === '"') out += '\\"';
    else if (ch === '\\') out += '\\\\';
    else if (ch === '\b') out += '\\b';
    else if (ch === '\n') out += '\\n';
    else if (ch === '\f') out += '\\f';
    else if (ch === '\r') out += '\\r';
    else if ((code <= 0x1f && ch !== '\t') || code === 0x7f) {
      out += `\\u${code.toString(16).toUpperCase().padStart(4, '0')}`;
    } else out += ch;
  }
  return `${out}"`;
}

/** A TOML float: always with a fraction or exponent, so it never reads as an integer. */
function tomlFloat(value: number): string {
  const v = shortestF32(value);
  if (Number.isNaN(v)) return 'nan';
  if (v === Number.POSITIVE_INFINITY) return 'inf';
  if (v === Number.NEGATIVE_INFINITY) return '-inf';
  if (v === 0) return Object.is(v, -0) ? '-0.0' : '0.0';
  const s = String(v);
  return /[.e]/.test(s) ? s : `${s}.0`;
}

/**
 * The kit as TOML that `DesignKit::from_toml` reads back as the same kit.
 * Laid out as Rust's own `DesignKit::to_toml` writes it (top-level values
 * first, then one table per group), so the two are byte-identical for
 * ordinary kits.
 */
export function toAluminiumToml(kit: CoreKit): string {
  const k = toAluminiumKit(kit);
  const top: string[] = [`name = ${tomlString(k.name)}`, `accent = ${tomlString(k.accent)}`];
  if (typeof k.density === 'string') top.push(`density = ${tomlString(k.density)}`);
  top.push(
    `control_height = ${tomlFloat(k.control_height)}`,
    `fit_hit_target = ${String(k.fit_hit_target)}`,
    `elevation = ${tomlString(k.elevation)}`,
    `contrast = ${tomlString(k.contrast)}`,
  );
  const tables: string[][] = [top];

  tables.push([
    '[neutral]',
    `hue = ${tomlFloat(k.neutral.hue)}`,
    `chroma = ${tomlFloat(k.neutral.chroma)}`,
    `contrast = ${tomlFloat(k.neutral.contrast)}`,
  ]);

  const status = ['[status]'];
  for (const key of ['danger', 'warning', 'success', 'info'] as const) {
    const color = k.status[key];
    if (color !== null) status.push(`${key} = ${tomlString(color)}`);
  }
  tables.push(status);

  tables.push([
    '[radius]',
    `base = ${tomlFloat(k.radius.base)}`,
    `style = ${tomlString(k.radius.style)}`,
  ]);

  if (typeof k.density !== 'string') {
    tables.push(['[density]', `factor = ${tomlFloat(k.density.factor)}`]);
  }

  tables.push([
    '[type_scale]',
    `family = ${tomlString(k.type_scale.family)}`,
    `base = ${tomlFloat(k.type_scale.base)}`,
    `ratio = ${tomlFloat(k.type_scale.ratio)}`,
    `regular = ${String(k.type_scale.regular)}`,
    `emphasis = ${String(k.type_scale.emphasis)}`,
    `relative_to_platform_body = ${String(k.type_scale.relative_to_platform_body)}`,
  ]);

  tables.push([
    '[stroke]',
    `width = ${tomlFloat(k.stroke.width)}`,
    `contrast = ${tomlFloat(k.stroke.contrast)}`,
  ]);

  const motion = ['[motion]', `speed = ${tomlFloat(k.motion.speed)}`];
  const easing = k.motion.easing;
  if (typeof easing === 'string') {
    motion.push(`easing = ${tomlString(easing)}`);
    tables.push(motion);
  } else {
    tables.push(motion);
    tables.push([
      '[motion.easing]',
      `cubic_bezier = [${easing.cubic_bezier.map(tomlFloat).join(', ')}]`,
    ]);
  }

  const ring = [
    '[focus_ring]',
    `width = ${tomlFloat(k.focus_ring.width)}`,
    `offset = ${tomlFloat(k.focus_ring.offset)}`,
  ];
  if (k.focus_ring.color !== null) ring.push(`color = ${tomlString(k.focus_ring.color)}`);
  ring.push(`style = ${tomlString(k.focus_ring.style)}`);
  tables.push(ring);

  return `${tables.map((lines) => lines.join('\n')).join('\n\n')}\n`;
}
