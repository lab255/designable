import { BLACK, WHITE, composite, contrastRatio, formatHex, oklch, parseHex, toOklch, toRgba, withAlpha, type Rgba } from './color';
import type { Canvas } from './kit';

// A declared peak is an upper bound. Quantise once, rounding down, so the
// feasibility check, label solve and emitted ink all use the same byte.
const peak = (alpha: number) => Math.floor(alpha * 255) / 255;

export const TEXTURE_INK = {
  subtle: { light: peak(0.03), dark: peak(0.04) },
  regular: { light: peak(0.05), dark: peak(0.065) },
  strong: { light: peak(0.08), dark: peak(0.1) },
} as const;

/** Smallest step the web solver can retain for a selected row. */
export const TINT_STEP = 0.01;

export interface CanvasWarning {
  kind: 'canvas';
  scheme: 'light' | 'dark' | 'highContrast.light' | 'highContrast.dark';
  value: string;
  used: string;
  /** When both coordinates are outside the range, lightness takes precedence over chroma. */
  reason: 'lightness' | 'chroma' | 'contrast';
}

/** Keep ramp distances, including the extra lift on black. Fit all positive steps together. */
function anchor(window: Rgba, dark: boolean, k: number) {
  const { l, c, h } = toOklch(window);
  const at = (step: number) => toRgba(oklch(l + step, c, h));
  const base = 0.03 - 0.02 * k;
  const lift = 0.75 * Math.max(0, 0.16 + 0.82 * base - l);
  const scale = Math.min(1, (0.39 - l) / (0.82 * (0.2 - base) + lift));
  const up = (step: number) => (step + lift) * scale;
  const control = at(dark ? up(0.82 * (0.07 - base)) : 0.78 * (0.015 + 0.025 * k));
  const level = (t: number) => dark ? at(up(0.82 * (t - base))) : control;
  return {
    window, control, group: control,
    elevated: level(0.12),
    sidebar: at(dark ? -0.82 * base : -0.78 * (0.035 + 0.005 * k)),
    levels: { raised: level(0.08), overlay: level(0.14), dialog: level(0.16), drag: level(0.2) },
    statusLightness: l + (dark ? up(0.124) : -0.029),
    hue: c >= 0.004 ? h : undefined,
  };
}

export type CanvasGround = ReturnType<typeof anchor>;

/** Test the actual quantised colours. Even a one-byte error matters near the dark ceiling. */
function supportsLabel(ground: CanvasGround, dark: boolean, peakAlpha: number, accentAt: (window: Rgba) => Rgba) {
  const ink = dark ? WHITE : BLACK;
  const pressed = withAlpha(toRgba(oklch(dark ? 0.98 : 0.22, 0, 0)), dark ? 0.1 : 0.08);
  const holds = (bg: Rgba) => contrastRatio(ink, composite(pressed, bg)) >= 7;
  if (!holds(dark ? ground.levels.drag : ground.sidebar)) return false;
  if (!peakAlpha) return true;
  const peak = composite(withAlpha(ink, peakAlpha), dark ? ground.group : ground.window);
  // Leave room for at least one step of accent tint. Without this test
  // a bright selection over strong texture could become fully transparent.
  const selected = composite(withAlpha(accentAt(ground.window), TINT_STEP), peak);
  return holds(peak) && holds(selected);
}

export function canvasGround(
  canvas: Canvas, dark: boolean, high: boolean, contrast: number, peakAlpha: number,
  accentAt: (window: Rgba) => Rgba, warnings: CanvasWarning[],
): CanvasGround | undefined {
  const scheme = dark ? 'dark' : 'light';
  const explicit = high && canvas.highContrast?.[scheme];
  const value = explicit || canvas[scheme];
  if (!value) return;
  const original = parseHex(value);
  const { l, c, h } = toOklch(original);
  const limit = dark ? (high ? 0.24 : 0.28) : (high ? 0.9 : 0.86);
  const outside = (v: number) => dark ? v > limit : v < limit;
  let reason: CanvasWarning['reason'] | undefined = outside(l) ? 'lightness' : c > 0.04 ? 'chroma' : undefined;
  let lightness = outside(l) ? limit : l;
  let chroma = Math.min(c, 0.04);
  // Share a budget across byte fitting and the larger contrast steps.
  let remaining = 120;
  // Rounding to sRGB bytes can cross a boundary. Move only the offending coordinate inward.
  function fit() {
    while (remaining-- > 0) {
      const pixel = toRgba(oklch(lightness, chroma, h));
      const actual = toOklch(pixel);
      if (outside(actual.l)) lightness += dark ? -0.0005 : 0.0005;
      else if (actual.c > 0.04) chroma -= 0.0005;
      else return pixel;
    }
    throw new RangeError(`Could not fit ${scheme} canvas within 120 steps`);
  }
  let ground = anchor(reason ? fit() : original, dark, contrast);
  while (!supportsLabel(ground, dark, high ? 0 : peakAlpha, accentAt)) {
    reason ??= 'contrast';
    if (dark ? lightness <= 0 : lightness >= 1) throw new RangeError(`Could not meet contrast on ${scheme} canvas`);
    lightness = dark ? Math.max(0, lightness - 0.01) : Math.min(1, lightness + 0.01);
    ground = anchor(fit(), dark, contrast);
  }
  // Deriving a higher-contrast variant is expected. Only warn about a supplied colour.
  if (reason && (!high || explicit)) {
    warnings.push({ kind: 'canvas', scheme: high ? `highContrast.${scheme}` : scheme, value, used: formatHex(ground.window), reason });
  }
  return ground;
}
