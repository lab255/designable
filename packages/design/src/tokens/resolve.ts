/**
 * Works out what a token's CSS value comes to, so code that cannot read a
 * custom property (a canvas, a native shell, an app on `hsl(var(--x))`) gets
 * real colours. It understands exactly what `build.ts` writes: `light-dark()`,
 * `var()`, `rgb()`, hex, and `color-mix(in srgb, …, transparent)`.
 */
import { parseHex, tryParseHex, withAlpha, type Rgba } from '../engine/color';

type Appearance = 'light' | 'dark';

/** The arguments of the call whose `(` is at `open`, and the index after its `)`. */
function args(text: string, open: number): { parts: string[]; end: number } {
  const parts: string[] = [];
  let depth = 0;
  let start = open + 1;
  for (let i = open; i < text.length; i += 1) {
    const char = text[i];
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    if ((char === ',' && depth === 1) || depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
      if (depth === 0) return { parts, end: i + 1 };
    }
  }
  throw new Error(`Unbalanced parentheses in "${text}"`);
}

/** `value` with every `light-dark(a, b)` replaced by the side for `appearance`. */
export function pickScheme(value: string, appearance: Appearance): string {
  const call = 'light-dark(';
  let out = value;
  for (let at = out.indexOf(call); at !== -1; at = out.indexOf(call)) {
    const { parts, end } = args(out, at + call.length - 1);
    out = out.slice(0, at) + parts[appearance === 'light' ? 0 : 1]! + out.slice(end);
  }
  return out;
}

/** A percentage, written plainly or as `calc(var(--x) * 100%)`. */
function percent(text: string, vars: Record<string, string>): number {
  const plain = /^([\d.]+)%$/.exec(text);
  if (plain) return Number(plain[1]) / 100;
  const scaled = /^calc\(var\((--[\w-]+)\) \* 100%\)$/.exec(text);
  return scaled ? Number(vars[scaled[1]!]) : Number.NaN;
}

/**
 * The colour a token value comes to, or `null` when it has none of its own:
 * `currentColor` is whatever the text around it is.
 */
export function resolveColorValue(value: string, vars: Record<string, string>, appearance: Appearance): Rgba | null {
  const text = pickScheme(value, appearance).trim();
  const hex = tryParseHex(text);
  if (hex) return hex;
  if (text === 'transparent') return parseHex('#00000000');

  const reference = /^var\((--[\w-]+)\)$/.exec(text);
  if (reference) {
    const target = vars[reference[1]!];
    return target == null ? null : resolveColorValue(target, vars, appearance);
  }

  const rgb = /^rgb\((\d+) (\d+) (\d+)(?: \/ ([\d.]+))?\)$/.exec(text);
  if (rgb) return { r: Number(rgb[1]), g: Number(rgb[2]), b: Number(rgb[3]), a: Math.round(Number(rgb[4] ?? 1) * 255) };

  if (text.startsWith('color-mix(in srgb,')) {
    const [, first, second] = args(text, text.indexOf('(')).parts;
    const split = /^(.*\S)\s+([\d.]+%|calc\(.*\))$/.exec(first ?? '');
    const share = split ? percent(split[2]!, vars) : Number.NaN;
    if (!split || second !== 'transparent' || Number.isNaN(share)) return null;
    // Mixing with `transparent` is premultiplied: the colour stays, its alpha scales.
    const color = resolveColorValue(split[1]!, vars, appearance);
    return color && withAlpha(color, (color.a / 255) * share);
  }
  return null;
}
