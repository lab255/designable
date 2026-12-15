import { composite, formatHex, parseHex, toOklch, type Rgba } from '../engine/color';
import type { AbleKit } from '../kit/kit';
import { buildTokens } from './build';
import { resolveColorValue } from './resolve';

/** One colour, in the two notations that carry over to anything. */
export interface ColorValue {
  /** `#RRGGBB`, or `#RRGGBBAA` when it is translucent. */
  hex: string;
  /** `oklch(L C H)`, with ` / A` when it is translucent. */
  oklch: string;
}

/** A colour token in both schemes. */
export interface TokenColor {
  light: ColorValue;
  dark: ColorValue;
}

export interface KitColorsOptions {
  /** `more` gives the palette shown to people who ask for more contrast. */
  contrast?: 'standard' | 'more';
}

/**
 * The colour tokens with no value of their own: each is a wash of the text
 * colour around it (`currentColor`), so only CSS can work it out.
 */
export const CONTEXT_COLORS = ['on-fill-hover', 'on-fill-pressed'] as const;

const places = (value: number, digits: number) => Number(value.toFixed(digits));

function formatOklch(color: Rgba): string {
  const { l, c, h } = toOklch(color);
  const grey = c < 0.0005;
  const alpha = color.a === 255 ? '' : ` / ${places(color.a / 255, 3)}`;
  return `oklch(${places(l, 4)} ${grey ? 0 : places(c, 4)} ${grey ? 0 : places(h, 2)}${alpha})`;
}

const toValue = (color: Rgba): ColorValue => ({ hex: formatHex(color), oklch: formatOklch(color) });

/**
 * Every colour of a kit as real values, light and dark: for a canvas, a chart
 * library, a native shell, an email, or an app with its own colour variables.
 * Keys are token names without the `--able-color-` prefix; the three overlay
 * surfaces are `surface-raised`, `surface-overlay` and `surface-dialog`.
 *
 * ```ts
 * kitColors(kit).accent.dark.hex;
 * ```
 *
 * The tokens in `CONTEXT_COLORS` are left out: they depend on the text around them.
 */
export function kitColors(kit: AbleKit, { contrast = 'standard' }: KitColorsOptions = {}): Record<string, TokenColor> {
  const tokens = buildTokens(kit);
  const vars = contrast === 'more' ? { ...tokens.vars, ...tokens.highContrastVars } : tokens.vars;
  const colors: Record<string, TokenColor> = {};
  for (const [name, value] of Object.entries(vars)) {
    const key = /^--able-(?:color-)?((?<=color-).+|surface-.+)$/.exec(name)?.[1];
    if (!key) continue;
    const light = resolveColorValue(value, vars, 'light');
    const dark = resolveColorValue(value, vars, 'dark');
    if (light && dark) colors[key] = { light: toValue(light), dark: toValue(dark) };
  }
  return colors;
}

export interface HslChannelsOptions {
  /**
   * The opaque colour behind a translucent one. The two are flattened, so the
   * result still works as `hsl(var(--x) / 50%)`. Without it, a translucent
   * colour keeps its alpha: `225 79% 52% / 0.12`.
   */
  over?: string;
}

/**
 * A hex colour as bare HSL channels, `225 79.5% 52%`: the form an app uses
 * when it writes `hsl(var(--x))`.
 */
export function hslChannels(hex: string, { over }: HslChannelsOptions = {}): string {
  const source = parseHex(hex);
  const color = over ? composite(source, parseHex(over)) : source;
  const [r, g, b] = [color.r / 255, color.g / 255, color.b / 255];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const span = max - min;
  const l = (max + min) / 2;
  const s = span === 0 ? 0 : span / (1 - Math.abs(2 * l - 1));
  const turn = span === 0 ? 0 : max === r ? ((g - b) / span + 6) % 6 : max === g ? (b - r) / span + 2 : (r - g) / span + 4;
  const alpha = color.a === 255 ? '' : ` / ${places(color.a / 255, 3)}`;
  return `${places(turn * 60, 2)} ${places(s * 100, 2)}% ${places(l * 100, 2)}%${alpha}`;
}
