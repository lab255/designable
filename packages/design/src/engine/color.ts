/**
 * Colour arithmetic for the kit builder: sRGB <-> OKLab/OKLCH (Björn
 * Ottosson's perceptual space), gamut mapping by chroma reduction, alpha
 * compositing, WCAG 2 contrast and hex parsing/formatting.
 *
 * A line-for-line port of Aluminium's
 * `crates/aluminium-core/src/theme/kit/color_space.rs` (and the hex helpers
 * of `serde_impls.rs`). The Rust code works in `f64`, as JavaScript numbers
 * do, so the same constants in the same order of operations give the same
 * 8-bit results. Do not "simplify" an expression here: the association of
 * every sum and product is part of the contract with the native build.
 *
 * Every function is total: non-finite input is treated as 0 and results are
 * clamped into range.
 */

/** An 8-bit sRGB colour with straight alpha (each channel 0-255). */
export interface Rgba {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly a: number;
}

/** A colour in OKLCH: lightness 0-1, chroma >= 0, hue in degrees [0, 360). */
export interface Oklch {
  readonly l: number;
  readonly c: number;
  readonly h: number;
}

/** An opaque colour. */
export function rgb(r: number, g: number, b: number): Rgba {
  return { r, g, b, a: 255 };
}

export function rgba(r: number, g: number, b: number, a: number): Rgba {
  return { r, g, b, a };
}

export const WHITE: Rgba = rgb(255, 255, 255);
export const BLACK: Rgba = rgb(0, 0, 0);

function finite(v: number): number {
  return Number.isFinite(v) ? v : 0;
}

/** Rust's `f64::round`: half away from zero. */
export function roundHalfAway(v: number): number {
  return v < 0 ? -Math.round(-v) : Math.round(v);
}

/** Rust's `f64::rem_euclid`. */
function remEuclid(v: number, rhs: number): number {
  const r = v % rhs;
  return r < 0 ? r + Math.abs(rhs) : r;
}

/** Rust's `f64::clamp` for finite bounds. */
function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Rust's `f64::max` (a NaN operand loses). */
function fmax(a: number, b: number): number {
  if (Number.isNaN(a)) return b;
  if (Number.isNaN(b)) return a;
  return a > b ? a : b;
}

/** A normalised OKLCH colour: `Oklch::new`. */
export function oklch(l: number, c: number, h: number): Oklch {
  return {
    l: clamp(finite(l), 0, 1),
    c: fmax(finite(c), 0),
    h: remEuclid(finite(h), 360),
  };
}

/** The same colour with lightness `l`. */
export function withL(color: Oklch, l: number): Oklch {
  return oklch(l, color.c, color.h);
}

/** The same colour with chroma `c`. */
export function withC(color: Oklch, c: number): Oklch {
  return oklch(color.l, c, color.h);
}

function toLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function fromLinear(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1.0 / 2.4) - 0.055;
}

// The canvas sweep checks the same 256 channels millions of times. Keep
// the exact f64 conversion, including the fallback for non-byte inputs.
const LINEAR = /* @__PURE__ */ Array.from({ length: 256 }, (_, v) => toLinear(v / 255.0));

/** Linear-light sRGB of an 8-bit channel. */
function channel(v: number): number {
  return LINEAR[v] ?? toLinear(v / 255.0);
}

const DEG_PER_RAD = 180.0 / Math.PI;
const RAD_PER_DEG = Math.PI / 180.0;

/** The OKLCH value of an sRGB colour (alpha ignored). */
export function toOklch(color: Rgba): Oklch {
  const r = channel(color.r);
  const g = channel(color.g);
  const b = channel(color.b);
  const l0 = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m0 = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s0 = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l = Math.cbrt(l0);
  const m = Math.cbrt(m0);
  const s = Math.cbrt(s0);
  const okL = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const okA = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const okB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return oklch(okL, Math.hypot(okA, okB), Math.atan2(okB, okA) * DEG_PER_RAD);
}

type Rgb3 = readonly [number, number, number];

/** `x.powi(3)` as Rust evaluates it. */
function cube(x: number): number {
  return x * (x * x);
}

/** Linear sRGB of an OKLCH colour, unclamped. */
function linearRgb(c: Oklch): Rgb3 {
  const rad = c.h * RAD_PER_DEG;
  const a = c.c * Math.cos(rad);
  const b = c.c * Math.sin(rad);
  const l = cube(c.l + 0.3963377774 * a + 0.2158037573 * b);
  const m = cube(c.l - 0.1055613458 * a - 0.0638541728 * b);
  const s = cube(c.l - 0.0894841775 * a - 1.291485548 * b);
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const GAMUT_EPS = 1e-6;

function inGamut(v: Rgb3): boolean {
  return v.every((x) => x >= -GAMUT_EPS && x <= 1.0 + GAMUT_EPS);
}

function byte(v: number): number {
  // `as u8` saturates and maps NaN to 0.
  const n = roundHalfAway(fromLinear(clamp(v, 0, 1)) * 255.0);
  return Number.isNaN(n) ? 0 : clamp(n, 0, 255);
}

/**
 * The opaque sRGB colour for `color`. Out-of-gamut colours keep their
 * lightness and hue and lose chroma until they fit (a 24-step binary
 * search), so a ramp step never changes lightness to fit.
 */
export function toRgba(color: Oklch): Rgba {
  const c = oklch(color.l, color.c, color.h);
  let v = linearRgb(c);
  if (!inGamut(v)) {
    let lo = 0.0;
    let hi = c.c;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2.0;
      if (inGamut(linearRgb(withC(c, mid)))) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    v = linearRgb(withC(c, lo));
  }
  return rgb(byte(v[0]), byte(v[1]), byte(v[2]));
}

/**
 * `fg` drawn over `bg` (straight alpha, sRGB-encoded blending, as platform
 * compositors do for UI).
 */
export function composite(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a / 255.0;
  const mix = (f: number, b: number): number => roundHalfAway(f * a + b * (1.0 - a));
  const alpha = roundHalfAway(fg.a + bg.a * (1.0 - a));
  return rgba(mix(fg.r, bg.r), mix(fg.g, bg.g), mix(fg.b, bg.b), alpha);
}

/** WCAG 2 relative luminance (alpha ignored). */
export function luminance(c: Rgba): number {
  return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
}

/** WCAG 2 contrast ratio between two opaque colours, 1-21. */
export function contrastRatio(a: Rgba, b: Rgba): number {
  const la = luminance(a);
  const lb = luminance(b);
  const hi = la > lb ? la : lb;
  const lo = la > lb ? lb : la;
  return (hi + 0.05) / (lo + 0.05);
}

/** `c` at alpha `alpha` (0-1). */
export function withAlpha(c: Rgba, alpha: number): Rgba {
  return rgba(c.r, c.g, c.b, roundHalfAway(clamp(finite(alpha), 0, 1) * 255.0));
}

/**
 * The colour along `seed`'s hue and chroma whose lightness is closest to
 * `seed`'s and that contrasts with the opaque `against` by at least `min`,
 * moving away from `against`. If even black or white cannot reach `min`,
 * the most contrasting end is returned.
 */
export function ensureContrast(seed: Oklch, against: Rgba, min: number): Rgba {
  const start = toRgba(seed);
  if (contrastRatio(start, against) >= min) {
    return start;
  }
  // Move towards black or white, whichever is further from `against`.
  const darker = contrastRatio(BLACK, against) >= contrastRatio(WHITE, against);
  const end = darker ? 0.0 : 1.0;
  if (contrastRatio(toRgba(withL(seed, end)), against) < min) {
    return toRgba(withL(seed, end));
  }
  // Binary search for the lightness nearest the seed's that passes.
  let pass = end;
  let fail = seed.l;
  for (let i = 0; i < 24; i++) {
    const mid = (pass + fail) / 2.0;
    if (contrastRatio(toRgba(withL(seed, mid)), against) >= min) {
      pass = mid;
    } else {
      fail = mid;
    }
  }
  return toRgba(withL(seed, pass));
}

// ---------------------------------------------------------------------------
// Hex

const HEX_BODY = /^(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/** `"#RRGGBB"` or `"#RRGGBBAA"` (surrounding whitespace allowed), else `null`. */
export function tryParseHex(source: string): Rgba | null {
  const s = source.trim();
  if (!s.startsWith('#')) return null;
  const hex = s.slice(1);
  if (!HEX_BODY.test(hex)) return null;
  const at = (i: number): number => Number.parseInt(hex.slice(i, i + 2), 16);
  return rgba(at(0), at(2), at(4), hex.length === 8 ? at(6) : 255);
}

/** `"#RRGGBB"` or `"#RRGGBBAA"`; throws on anything else. */
export function parseHex(source: string): Rgba {
  const c = tryParseHex(source);
  if (c === null) {
    throw new Error(
      `design kit colour ${JSON.stringify(source)}: expected "#RRGGBB", "#RRGGBBAA" or "system"`,
    );
  }
  return c;
}

function hex2(v: number): string {
  return v.toString(16).toUpperCase().padStart(2, '0');
}

/** `#RRGGBB` when opaque, else `#RRGGBBAA`; upper case, as Aluminium writes it. */
export function formatHex(c: Rgba): string {
  const base = `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
  return c.a === 255 ? base : `${base}${hex2(c.a)}`;
}

/** A hex colour normalised to Aluminium's form (upper case, alpha only when not opaque). */
export function normalizeHex(source: string): string {
  return formatHex(parseHex(source));
}

// ---------------------------------------------------------------------------
// f32

/**
 * `x` as the `f32` nearest to it, written as the shortest decimal that
 * still reads back as that `f32` (what Rust prints for an `f32`). Aluminium
 * stores every kit parameter and metric as `f32`; this turns one into a
 * clean JavaScript number (`1.3`, not `1.2999999523162842`).
 */
export function shortestF32(x: number): number {
  const v = Math.fround(x);
  if (!Number.isFinite(v) || Number.isInteger(v)) return v;
  for (let precision = 1; precision <= 9; precision++) {
    const n = Number(v.toPrecision(precision));
    if (Math.fround(n) === v) return n;
  }
  return v;
}
