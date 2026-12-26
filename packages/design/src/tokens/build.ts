import {
  buildMetrics,
  buildThemeData,
  densityFactor,
  COLOR_TOKENS,
  resolveColors,
  TEXT_ROLES,
  type ColorTokenName,
  type KitWarning,
  type ResolvedTheme,
  SYSTEM_ACCENT_FALLBACK,
} from '../engine/build';
import {
  composite,
  oklch,
  contrastRatio,
  ensureContrast,
  formatHex,
  luminance,
  parseHex,
  toOklch,
  toRgba,
  withAlpha,
  withL,
  type Rgba,
} from '../engine/color';
import { TEXTURE_INK, TINT_STEP } from '../engine/canvas';
import type { Easing } from '../engine/kit';
import { DEFAULT_LAYERS, type AbleKit, type ControlHeights, type Press, type Scheme } from '../kit/kit';
import { prefix } from '../kit/typeface';
import { textureMask, texturePitch } from '../styles/texture';
import { pickScheme, resolveColorValue } from './resolve';

/** A kit resolved into everything the web needs. */
export interface TokenSet {
  /** A short, stable identifier for the kit: the value of `data-able-kit`. */
  id: string;
  kit: AbleKit;
  /** The kit as Aluminium builds it: resolved colours, metrics, type and motion. */
  theme: ResolvedTheme;
  /** Web parameters clamped during resolution, in the engine's warning format. */
  warnings?: KitWarning[];
  /** Every custom property, name to value. */
  vars: Record<string, string>;
  /** The properties that change when the user asks for more contrast. */
  highContrastVars: Record<string, string>;
  /** Corner shape and compensated radii, applied where `corner-shape` is supported. */
  squircleVars: Record<string, string>;
  /**
   * What a region's density re-declares: control heights and padding, row
   * height and spacing, and in a compact region the body text step.
   * `regular` is the kit's own density.
   */
  densityVars: Record<Density, Record<string, string>>;
  /** The stylesheet that applies the kit to `[data-able-kit="<id>"]` and `[data-able-tokens="<id>"]`. */
  css: string;
}

/**
 * "No shadow" that still composes: `box-shadow: <ring>, var(--able-shadow-x)`
 * stays valid, where `none` in a list would drop the whole declaration.
 */
const NO_SHADOW = '0 0 0 0 transparent';

type Appearance = 'light' | 'dark';

/**
 * How tightly a region is set, relative to its kit: `regular` is the kit's own
 * density, `compact` a step tighter and `comfortable` a step roomier.
 */
export type Density = 'compact' | 'regular' | 'comfortable';
type Palette = Record<ColorTokenName, string>;

const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`).replace(/([a-z])(\d)/g, '$1$2');
const round = (value: number, places = 4) => Number(value.toFixed(places));
const rem = (px: number) => (px === 0 ? '0rem' : `${round(px / 16)}rem`);
const px = (value: number) => `${round(value, 2)}px`;
const pair = (light: string, dark: string) => (light === dark ? light : `light-dark(${light}, ${dark})`);

function easing(value: Easing): string {
  if (typeof value === 'string') {
    return { linear: 'linear', easeIn: 'ease-in', easeOut: 'ease-out', easeInOut: 'ease-in-out' }[value];
  }
  return `cubic-bezier(${value.cubicBezier.map((n) => round(n, 3)).join(', ')})`;
}

/** The emphasis spring: its damping ratio, and its frequency in radians per duration. */
export const SPRING = { zeta: 0.74, omega: 9.5 } as const;

/**
 * A gently under-damped spring as a CSS `linear()` curve: it arrives fast,
 * overshoots by about 3% and settles. Enough to feel alive, never bouncy.
 */
function spring(): string {
  const { zeta, omega } = SPRING;
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  const stops: string[] = [];
  const steps = 28;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const value = 1 - Math.exp(-zeta * omega * t) * (Math.cos(damped * t) + ((zeta * omega) / damped) * Math.sin(damped * t));
    stops.push(String(round(i === steps ? 1 : value, 3)));
  }
  return `linear(${stops.join(', ')})`;
}

/** Hues for chart series, ordered so neighbours differ in hue and lightness. */
const CHART_SEEDS = ['#2456E6', '#E8590C', '#0E9384', '#9B3FD6', '#C4830A', '#D6336C', '#3B8C2A', '#5B6577'];

/** Text or a glyph on a fill: white or near-black, whichever reads better. */
function onFill(fill: Rgba): string {
  const dark = parseHex('#0B0D12');
  const white = parseHex('#FFFFFF');
  return contrastRatio(white, fill) >= contrastRatio(dark, fill) ? '#FFFFFF' : '#0B0D12';
}

/** `color` moved along its lightness until it reads at `min` on every background. */
function readable(color: Rgba, backgrounds: Rgba[], min: number): Rgba {
  let out = color;
  for (let pass = 0; pass < 4; pass += 1) {
    let worst = backgrounds[0]!;
    for (const bg of backgrounds) if (contrastRatio(out, bg) < contrastRatio(out, worst)) worst = bg;
    if (contrastRatio(out, worst) >= min) break;
    out = ensureContrast(toOklch(out), worst, min);
  }
  return out;
}

function shift(color: Rgba, deltaL: number): string {
  const lch = toOklch(color);
  return formatHex(toRgba(withL(lch, Math.min(1, Math.max(0, lch.l + deltaL)))));
}

/**
 * The strength of the wash that says "pointed at" and "held". The same in high
 * contrast: a stronger wash would spend the contrast the person asked for.
 */
const WASH = { light: { hover: 0.05, pressed: 0.08 }, dark: { hover: 0.06, pressed: 0.1 } } as const;

/** How far a solid fill moves in lightness when pointed at, and when held. */
const FILL_STEP = { hover: 0.045, pressed: 0.09 } as const;

/**
 * A solid fill pointed at or held. It moves away from its label, so the label
 * only gets easier to read. A fill already near black or white has nowhere to
 * go that anyone would see, so it moves towards the label instead.
 */
function fillState(fill: Rgba, label: Rgba, state: keyof typeof FILL_STEP, min: number): string {
  const { l } = toOklch(fill);
  const away = luminance(label) > luminance(fill) ? -1 : 1;
  const atEnd = away < 0 ? l < 0.3 : l > 0.9;
  const towards = shift(fill, -away * FILL_STEP[state]);
  return atEnd && contrastRatio(label, parseHex(towards)) >= min ? towards : shift(fill, away * FILL_STEP[state]);
}

/**
 * `fillState` for a fill that has to be found by its colour alone. If moving
 * away from the label would lose it in the page, it moves towards the label,
 * as far as the label allows, and stays put if that is nowhere.
 */
function indicatorState(fill: Rgba, label: Rgba, state: keyof typeof FILL_STEP, min: number, backgrounds: Rgba[], edge = 3): string {
  const away = fillState(fill, label, state, min);
  const towards = luminance(label) > luminance(fill) ? 1 : -1;
  const holds = (hex: string) => contrastRatio(label, parseHex(hex)) >= min && backgrounds.every((bg) => contrastRatio(parseHex(hex), bg) >= edge);
  const steps = [0.09, 0.07, 0.045, 0.03, 0.02, 0.01].filter((step) => step <= FILL_STEP[state]);
  return [away, ...steps.map((step) => shift(fill, towards * step))].find(holds) ?? formatHex(fill);
}

type StatusFills = ReturnType<typeof buildThemeData>['fills'];

function activeTexture(kit: AbleKit) {
  return kit.purpose === 'machine' || kit.contrast === 'high' ? undefined : kit.web.texture;
}

/** The trough of a track, as a percentage of the label colour. */
const TRACK = { standard: { light: 14, dark: 20 }, high: { light: 20, dark: 26 } } as const;

/**
 * The colours the web adds to Aluminium's palette, for one appearance, and the
 * few it solves again. Natively a pressed row is drawn by the platform; here
 * it is a wash over the surface, and text has to read on that too.
 */
function derive(p: Palette, appearance: Appearance, high: boolean, theme: ResolvedTheme, fills: StatusFills, kit: AbleKit): Record<string, string> {
  const c = (token: ColorTokenName) => parseHex(p[token]);
  const window = c('windowBackground');
  const texture = high ? undefined : activeTexture(kit);
  const anchored = !!(kit.canvas?.[appearance] || (high && kit.canvas?.highContrast?.[appearance]));
  const customGround = anchored || !!texture;
  const over = (token: ColorTokenName) => composite(c(token), window);
  // What the kit's overlays are filled with: a tinted kit's are lighter than any named surface.
  const raised = (['raised', 'overlay', 'dialog'] as const).flatMap((level) => {
    const fill = theme.elevation[level].background;
    return fill ? [composite(parseHex(fill[appearance]), window)] : [];
  });
  const surfaces = [window, over('controlBackground'), over('elevatedBackground'), over('groupBackground'), over('sidebarBackground'), ...raised];
  const textMin = high ? 7 : 4.5;
  /** The target for solved text, with a little headroom for rounding in the browser's own compositing. */
  const aim = textMin + 0.1;
  const hover = withAlpha(c('fillHover'), WASH[appearance].hover);
  const pressed = withAlpha(c('fillPressed'), WASH[appearance].pressed);
  /** Each background at rest, pointed at and held. */
  const states = (bgs: Rgba[]) => bgs.flatMap((bg) => [bg, composite(hover, bg), composite(pressed, bg)]);

  // Solve the label against a conservative bound first. The resulting label
  // supplies the actual ink for the two possible textured grounds.
  let inverse = c('label');
  let textureInk = 'transparent';
  if (texture) {
    const alpha = TEXTURE_INK[texture.intensity][appearance];
    const grounds = [window, over('groupBackground')];
    const bound = withAlpha(parseHex(appearance === 'light' ? '#000000' : '#FFFFFF'), alpha);
    const peaks = grounds.map(bg => composite(bound, bg));
    const selected = peaks.map(bg => composite(withAlpha(c('accent'), TINT_STEP), bg));
    inverse = readable(inverse, states([...peaks, ...selected]), 7.1);
    const ink = withAlpha(inverse, alpha);
    textureInk = formatHex(ink);
    surfaces.push(...grounds.map(bg => composite(ink, bg)));
  }

  // Solid fills. Aluminium solves them to 4.5:1 under their label; high
  // contrast asks for 7:1, so there the fill gives way and the label stays.
  const solid = (fill: Rgba, label: Rgba) => (high ? readable(fill, [label], aim) : fill);
  const onAccent = c('onAccent');
  const accent = solid(c('accent'), onAccent);
  const accentText = c('accentText');

  // Surfaces nest (a group inside a sidebar inside a sheet), and several are
  // translucent, so solve against every surface laid over every other too.
  const layers = ['controlBackground', 'elevatedBackground', 'groupBackground', 'sidebarBackground'] as const;
  // Opaque layers already occur in surfaces. Only translucent ones add colours.
  const translucent = layers.map(c).filter(layer => layer.a < 255);
  const nested = [...surfaces, ...surfaces.flatMap(bg => translucent.map(layer => composite(layer, bg)))];
  const everywhere = states(nested);

  // The tint behind soft buttons, selected rows and chips. Secondary text
  // sits on it in a selected row, so the tint gives way before that text
  // moves far: a pale accent on a dark page would otherwise wash it out.
  // High contrast also counts the trough of a segmented control, whose
  // unselected labels are secondary text (in a dark scheme they are not).
  // The engine solves that text for the strongest tint it stays close on, so
  // the tint is the strongest one it reads on. Solving it again here would
  // start from the solved colour and drift from Aluminium's.
  const onTint = (alpha: number) => states(nested.map((bg) => composite(withAlpha(accent, alpha), bg)));
  const secondaryLabel = texture ? readable(c('secondaryLabel'), [...everywhere, ...onTint(TINT_STEP)], aim) : c('secondaryLabel');
  let subtleAlpha = appearance === 'light' ? 0.12 : 0.16;
  while (subtleAlpha > (customGround ? 0 : 0.06) &&
    onTint(subtleAlpha).some(bg => contrastRatio(secondaryLabel, bg) < aim || (customGround && contrastRatio(inverse, bg) < 7))) {
    subtleAlpha = round(subtleAlpha - TINT_STEP, 2);
  }
  const tints = nested.map((bg) => composite(withAlpha(accent, subtleAlpha), bg));
  // The focus ring is opaque: a translucent ring loses its contrast on a tint.
  const found = customGround ? [...everywhere, ...states(tints)] : [...nested, ...tints];
  const focusRing = readable(customGround ? c('focusRing') : accent, found, (high ? 4.5 : 3) + 0.15);
  // The accent where it alone shows a state: a ticked box, a switch, how far a
  // slider or a bar has come. A solid button is found by its label, and keeps
  // the accent as given; these have to be found by the fill, so it is 3:1 on
  // every surface and on a selected row. An accent that already is stays as it is.
  const edge = customGround && high ? 4.5 : 3;
  let indicator = found.every(bg => contrastRatio(accent, bg) >= edge) ? accent : readable(accent, found, edge + 0.05);
  let onIndicator = contrastRatio(onAccent, indicator) >= textMin ? onAccent : parseHex(onFill(indicator));
  if (customGround && contrastRatio(onIndicator, indicator) < textMin) {
    onIndicator = parseHex(appearance === 'light' ? '#FFFFFF' : '#0B0D12');
    indicator = readable(indicator, [onIndicator], aim);
  }
  // Choose once from the brand colour, so the hue is stable across schemes.
  const brand = toOklch(parseHex(theme.accentIsSystem ? SYSTEM_ACCENT_FALLBACK : kit.accent));
  const near = (a: number, b: number) => Math.abs((a - b + 540) % 360 - 180) < 32;
  const automatic = brand.c > 0.01 && near(brand.h, 295) ? 195 : 295;
  const custom = kit.web.agent;
  let hue = custom === 'accent' ? brand.h : custom ? toOklch(parseHex(custom)).h : automatic;
  const machine = kit.purpose === 'machine';
  if (custom && custom !== 'accent' && Object.values(fills).some(pair =>
    [pair.light, pair.dark].some(hex => near(hue, toOklch(parseHex(hex)).h)))) {
    if (machine) throw new RangeError('Assistant hue overlaps a reserved machine status colour');
    hue = automatic;
  }
  const seed = toRgba(oklch(appearance === 'light' ? 0.51 : 0.78, machine ? 0.064 : 0.15, hue));
  let alpha = appearance === 'light' ? 0.09 : 0.12;
  const tinted = () => nested.map(bg => composite(withAlpha(seed, alpha), bg));
  while (alpha > 0 && states(tinted()).some(bg => contrastRatio(secondaryLabel, bg) < textMin))
    alpha = round(alpha - 0.01, 2);
  const agentSurfaces = states([...nested, ...tints, ...tinted()]);
  const ink = parseHex(appearance === 'light' ? '#FFFFFF' : '#0B0D12');
  const agent = readable(seed, [...agentSurfaces, ink], 3.15);

  const out: Record<string, string> = {
    'texture-ink': textureInk,
    label: formatHex(inverse),
    'tertiary-label': formatHex(texture ? readable(c('tertiaryLabel'), everywhere, 4.6) : c('tertiaryLabel')),
    placeholder: formatHex(texture ? readable(c('placeholder'), everywhere, 4.6) : c('placeholder')),
    agent: formatHex(readable(agent, [ink], aim)),
    'on-agent': formatHex(ink),
    'agent-edge': formatHex(agent),
    'agent-text': formatHex(readable(seed, agentSurfaces, aim)),
    'agent-subtle': formatHex(withAlpha(seed, alpha)),
    'fill-hover': formatHex(hover),
    'fill-pressed': formatHex(pressed),
    'secondary-label': formatHex(secondaryLabel),
    accent: formatHex(accent),
    'accent-text': formatHex(readable(accentText, everywhere, aim)),
    link: formatHex(readable(c('link'), everywhere, aim)),
    'selected-background': formatHex(solid(c('selectedBackground'), c('selectedLabel'))),
    'accent-hover': fillState(accent, onAccent, 'hover', textMin),
    'accent-pressed': fillState(accent, onAccent, 'pressed', textMin),
    'accent-indicator': formatHex(indicator),
    'on-accent-indicator': formatHex(onIndicator),
    'accent-indicator-hover': indicatorState(indicator, onIndicator, 'hover', textMin, found, edge),
    'accent-indicator-pressed': indicatorState(indicator, onIndicator, 'pressed', textMin, found, edge),
    'accent-subtle': formatHex(withAlpha(accent, subtleAlpha)),
    'on-accent-subtle': formatHex(readable(accentText, states(tints), aim)),
    'focus-ring': formatHex(focusRing),
    // Where more contrast is asked for, selection is also an edge: a tint quiet
    // enough for the text on it is too quiet to find. Transparent otherwise.
    'selected-edge': high ? formatHex(readable(accent, [...everywhere, ...onTint(subtleAlpha)], 3.15)) : 'transparent',
    'inverse-background': formatHex(inverse),
    'inverse-hover': fillState(inverse, window, 'hover', textMin),
    'inverse-pressed': fillState(inverse, window, 'pressed', textMin),
    'inverse-label': formatHex(window),
    thumb: appearance === 'light' ? p.controlBackground : formatHex(inverse),
  };

  for (const status of ['danger', 'warning', 'success', 'info'] as const) {
    // Aluminium's token is solved as text. A fill starts from the status colour
    // itself: solved as text, a red button goes pale pink on a dark panel.
    const seed = parseHex(fills[status][appearance]);
    let label = parseHex(onFill(seed));
    let fill = solid(seed, label);
    // As the engine does for the accent: where giving the label its contrast
    // would lose the fill in the page, the other label does both.
    if (high && nested.some((bg) => contrastRatio(fill, bg) < 3)) {
      label = parseHex(appearance === 'light' ? '#FFFFFF' : '#0B0D12');
      fill = solid(seed, label);
    }
    if (customGround && contrastRatio(label, fill) < textMin) fill = readable(fill, [label], aim);
    const tint = composite(c(`${status}Background`), window);
    out[status] = formatHex(fill);
    out[`on-${status}`] = formatHex(label);
    out[`${status}-text`] = formatHex(readable(c(status), [...everywhere, ...states([tint])], aim));
    // Only a danger action is ever a solid button; the others are states, not things to press.
    if (status === 'danger') {
      // The edge of something wrong (an invalid range or row), as `selected-edge` is of a selection.
      out['danger-edge'] = high ? formatHex(readable(fill, [...everywhere, ...states([tint])], 3.15)) : 'transparent';
      out['danger-hover'] = fillState(fill, label, 'hover', textMin);
      out['danger-pressed'] = fillState(fill, label, 'pressed', textMin);
    }
  }

  // The boundary that identifies an input (field, checkbox, switch track):
  // solved to 3:1 against every surface it can sit on (WCAG 1.4.11).
  out['control-border'] = formatHex(readable(composite(c('strongBorder'), window), customGround ? found : nested, (high ? 4.5 : 3) + 0.1));

  // A control that sits above its track (the selected segment, a raised chip):
  // white in light, a step lighter than the elevated surface in dark.
  out['control-raised'] = appearance === 'light' ? p.controlBackground : shift(over('elevatedBackground'), 0.07);

  // Categorical series for charts. The accent leads; the rest are fixed hues
  // far from it, each solved to 3:1 against every surface (WCAG 1.4.11).
  // Charts must still pair colour with a shape, pattern or direct label.
  const accentHue = toOklch(accent).h ?? 0;
  const apart = (hex: string) => {
    const d = Math.abs(((toOklch(parseHex(hex)).h ?? 0) - accentHue + 540) % 360 - 180);
    return d >= 32;
  };
  const series = [accent, ...CHART_SEEDS.filter(apart).map(parseHex)].slice(0, 6);
  series.forEach((color, i) => {
    out[`chart-${i + 1}`] = formatHex(readable(color, customGround ? everywhere : surfaces, high ? 4.5 : 3));
  });
  return out;
}

function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** Shading drawn over the fill of a control, a well and a movable piece. */
const SHEENS = ['control-sheen', 'control-sheen-pressed', 'piece-sheen', 'well-sheen'] as const;

function colorVars(theme: ResolvedTheme, high: boolean, fills: StatusFills, kit: AbleKit): Record<string, string> {
  const light = resolveColors(theme, 'light', high);
  const dark = resolveColors(theme, 'dark', high);
  const vars: Record<string, string> = {};
  for (const token of COLOR_TOKENS) vars[`--able-color-${kebab(token)}`] = pair(light[token], dark[token]);
  const dl = derive(light, 'light', high, theme, fills, kit);
  const dd = derive(dark, 'dark', high, theme, fills, kit);
  for (const name of Object.keys(dl)) vars[`--able-color-${name}`] = pair(dl[name]!, dd[name]!);
  const machine = kit.purpose === 'machine';
  vars['--able-agent-structure'] = machine ? '1' : 'var(--able-structure)';
  vars['--able-agent-bracket'] = machine ? 'var(--able-space-md)' : 'var(--able-space-sm)';
  // High contrast: a filled control, or one with nothing but a wash under the
  // pointer, is outlined, whatever its colour. The boundary of an input is
  // already solved for every surface, and does not depend on the accent.
  // That edge says what the shading of a relief said, so the shading goes: it
  // would spend contrast the label needs. The shadows stay.
  if (high) {
    vars['--able-control-rim'] = vars['--able-color-control-border']!;
    for (const name of SHEENS) vars[`--able-${name}`] = 'none';
  }
  // An outlined control has only its edge, and may sit on a selected row.
  vars['--able-color-outline-border'] = high ? vars['--able-color-control-border']! : 'var(--able-color-border)';
  vars['--able-color-hover-edge'] = high ? vars['--able-color-control-border']! : 'transparent';
  vars['--able-color-icon-label'] = !high && kit.web.iconInk === 'quiet' ? 'var(--able-color-secondary-label)' : 'var(--able-color-label)';
  return vars;
}

function tracking(size: number): string {
  // Optical tracking for system fonts: open up small text, tighten large text.
  const em = Math.min(0.012, Math.max(-0.022, (16 - size) * 0.0011));
  return `${round(em, 4)}em`;
}

/**
 * The theme with the web's hand-set metrics in place of the derived ones, so
 * code that reads `theme` sees what the stylesheet says.
 */
function resolveTheme(kit: AbleKit, theme: ResolvedTheme): ResolvedTheme {
  const { controlHeights, durations, rowHeight } = kit.web;
  return {
    ...theme,
    layout: rowHeight === undefined ? theme.layout : { ...theme.layout, rowHeightRegular: Math.max(24, rowHeight) },
    metrics: { ...theme.metrics, controlHeight: { ...theme.metrics.controlHeight, ...controlHeights } },
    motion: { ...theme.motion, ...durations },
  };
}

const paddingX = (kit: AbleKit, height: number) => Math.round(height * (kit.radius.style === 'pill' ? 0.5 : 0.42));

/**
 * How far each edge of a held control draws in, and the scale that stands in
 * for it where a component cannot size the inset. The scale gives up 0.015
 * for every pixel of inset.
 */
const PRESS: Record<Press, { inset: string; scale: string }> = {
  none: { inset: '0px', scale: '1' },
  subtle: { inset: '0.25px', scale: '0.996' },
  firm: { inset: '1px', scale: '0.985' },
  exaggerated: { inset: '2.5px', scale: '0.96' },
};

const TEXT_PARTS = ['', '-size', '-line', '-weight', '-tracking'];
const hitTarget = (kit: AbleKit) => kit.web.pointer === 'coarse' ? (kit.purpose === 'machine' ? 48 : 44) : 24;

/** Resolve both measures again where a region changes the body or the small control. */
function controlVars(kit: AbleKit, theme: ResolvedTheme, v: Record<string, string>, small: number, compact: boolean, warnings?: KitWarning[]) {
  const out: Record<string, string> = {};
  const room = small - 2 * theme.metrics.stroke.regular;
  const body = compact ? 'callout' : 'body';
  let role: keyof typeof theme.typeScale = kit.web.controlText?.small ?? 'footnote';
  if (role === 'body') role = body;
  if (role === 'body' && theme.typeScale.body.lineHeight > room) role = 'callout';
  if (role === 'callout' && theme.typeScale.callout.lineHeight > room) role = 'footnote';
  if (role === 'footnote' && theme.typeScale.footnote.lineHeight > room) role = 'caption';
  for (const part of TEXT_PARTS) out[`--able-text-control-small${part}`] = v[`--able-text-${role}${part}`]!;

  const track = kit.web.toggleTrack;
  const even = (value: number) => 2 * Math.round(value / 2);
  const minimum = Math.ceil(hitTarget(kit) * 2 / 3);
  const line = theme.typeScale[body].lineHeight + theme.metrics.spacing.xxs;
  const height = Math.max(minimum, track?.height ?? even(line));
  const width = Math.max(2 * Math.ceil(height * 1.5 / 2), track?.width ?? even(height * 1.75));
  if (track && warnings) {
    if (track.height !== height) warnings.push({ kind: 'parameter', name: 'web.toggleTrack.height', value: track.height, used: height });
    if (track.width !== width) warnings.push({ kind: 'parameter', name: 'web.toggleTrack.width', value: track.width, used: width });
  }
  out['--able-toggle-track-height'] = rem(height);
  out['--able-toggle-track-width'] = rem(width);
  return out;
}

/** Every token a region's density may re-declare. One list for all kits: see `density()`. */
export const DENSITY_TOKENS = [
  ...['xs', 'sm', 'md', 'lg', 'xl', 'xxl', 'control', 'button', 'related', 'group', 'section-header', 'row-inset-x', 'row-inset-y'].map((name) => `--able-space-${name}`),
  '--able-row-height',
  ...['height-small', 'height-regular', 'height-large', 'padding-x'].map((name) => `--able-control-${name}`),
  ...TEXT_PARTS.map((part) => `--able-text-body${part}`),
  ...TEXT_PARTS.map((part) => `--able-text-control-small${part}`),
  '--able-toggle-track-height',
  '--able-toggle-track-width',
];

/** How much a region's density moves the kit's own: Aluminium's compact and comfortable steps. */
const DENSITY_STEP = { compact: 0.85, comfortable: 1.15 } as const;

/**
 * The tokens a region's density re-declares, for each density. Spacing comes
 * from the kit's own grid at the new density. Heights land on even pixels, so
 * a line of text or an icon still centres exactly. Three things do not give
 * way: a control never goes under 24 px unless the kit's own already is, a
 * kit for fingers or gloves keeps its control and row heights and the gaps
 * between its controls, and text stops at the callout step.
 */
function density(kit: AbleKit, theme: ResolvedTheme, v: Record<string, string>): TokenSet['densityVars'] {
  const own = densityFactor(kit);
  const coarse = kit.web.pointer === 'coarse';
  const at = (step: keyof typeof DENSITY_STEP) => {
    const factor = DENSITY_STEP[step];
    const { metrics, layout } = buildMetrics({ ...kit, density: own * factor }, 'macos');
    const height = (value: number) => {
      const next = Math.round((value * factor) / 2) * 2;
      return factor > 1 ? Math.max(value, next) : coarse ? value : Math.min(value, Math.max(next, 24));
    };
    const h = theme.metrics.controlHeight;
    const heights: ControlHeights = { small: height(h.small), regular: height(h.regular), large: height(h.large) };
    const out: Record<string, string> = {};
    // The smallest step is already as fine as a gap gets.
    for (const [name, value] of Object.entries(metrics.spacing)) if (name !== 'xxs') out[`--able-space-${name}`] = rem(value);
    if (!coarse || factor > 1) {
      out['--able-space-control'] = rem(layout.control);
      out['--able-space-button'] = rem(layout.button);
    }
    out['--able-space-related'] = rem(layout.related);
    out['--able-space-group'] = rem(layout.group);
    out['--able-space-section-header'] = rem(layout.sectionHeader);
    out['--able-space-row-inset-x'] = rem(layout.rowInsetHorizontal);
    out['--able-space-row-inset-y'] = rem(layout.rowInsetVertical);
    out['--able-row-height'] = rem(height(theme.layout.rowHeightRegular));
    out['--able-control-height-small'] = rem(heights.small);
    out['--able-control-height-regular'] = rem(heights.regular);
    out['--able-control-height-large'] = rem(heights.large);
    out['--able-control-padding-x'] = rem(paddingX(kit, heights.regular));
    const compact = factor < 1 && !coarse;
    Object.assign(out, controlVars(kit, theme, v, heights.small, compact));
    if (compact) {
      for (const part of TEXT_PARTS) out[`--able-text-body${part}`] = v[`--able-text-callout${part}`]!;
    }
    return out;
  };
  // Every kit carries every token, moved or not. The rules that apply these
  // match a region in any kit on the page, so a token one kit left out would
  // be empty inside it as soon as another kit's rule asked for it.
  const full = (set: Record<string, string>) => Object.fromEntries(DENSITY_TOKENS.map((name) => [name, set[name] ?? v[name]!]));
  return { compact: full(at('compact')), regular: full({}), comfortable: full(at('comfortable')) };
}

function build(kit: AbleKit): TokenSet {
  const data = buildThemeData(kit);
  const theme = resolveTheme(kit, data.theme);
  const highTheme = { ...theme, elevation: data.highElevation };
  const { metrics, layout, typeScale, motion } = theme;
  const { web } = kit;
  const technical = web.labelStyle === 'technical';
  const always = kit.contrast === 'high';
  const flat = kit.elevation === 'flat';
  const base = typeScale.body.size;
  const v: Record<string, string> = {};

  // Colour ------------------------------------------------------------
  Object.assign(v, colorVars(always ? highTheme : theme, always, always ? data.highFills : data.fills, kit));
  const texture = activeTexture(kit);
  v['--able-texture-mask'] = texture ? textureMask(texture.kind) : 'none';
  v['--able-texture-pitch'] = texture ? texturePitch(texture.kind, texture.scale) : '0px';
  // Deprecated: a wash of the label's own colour moves the fill towards the
  // label. Use `accent-hover`, `danger-hover` or `inverse-hover` and their `-pressed`.
  v['--able-color-on-fill-hover'] = 'color-mix(in srgb, currentColor 14%, transparent)';
  v['--able-color-on-fill-pressed'] = 'color-mix(in srgb, currentColor 26%, transparent)';
  // Tracks (progress, slider, switch off) and skeletons are the same strength
  // in every kit: a track must show at 0 %, a skeleton must stay quieter than content.
  const wash = (lightPct: number, darkPct: number) =>
    `light-dark(color-mix(in srgb, var(--able-color-label) ${lightPct}%, transparent), color-mix(in srgb, var(--able-color-label) ${darkPct}%, transparent))`;
  v['--able-color-fill-track'] = wash(TRACK[always ? 'high' : 'standard'].light, TRACK[always ? 'high' : 'standard'].dark);
  v['--able-color-skeleton'] = wash(10, 13);
  v['--able-opacity-disabled'] = '0.45';
  // The boundary of every disabled control, and the neutral fill of a disabled "on" track.
  v['--able-color-disabled-border'] = 'color-mix(in srgb, var(--able-color-control-border) calc(var(--able-opacity-disabled) * 100%), transparent)';
  // Flat kits have no shadow to lift an overlay off the page, so its edge does the work.
  v['--able-color-overlay-border'] = flat || kit.purpose === 'machine' ? 'var(--able-color-strong-border)' : 'var(--able-color-raised-border)';
  v['--able-color-fill-track-hover'] = 'color-mix(in srgb, var(--able-color-label) 22%, transparent)';
  v['--able-color-track-border'] = 'var(--able-color-control-border)';
  v['--able-color-raised-border'] = flat ? 'var(--able-color-border)' : 'var(--able-color-group-border)';

  // Space -------------------------------------------------------------
  const s = metrics.spacing;
  const unit = s.xs; // one step of the 4px grid, after density
  for (const [name, value] of Object.entries(s)) v[`--able-space-${name}`] = rem(value);
  v['--able-space-3xl'] = rem(unit * 12);
  v['--able-space-4xl'] = rem(unit * 16);
  v['--able-space-5xl'] = rem(unit * 24);
  v['--able-space-6xl'] = rem(unit * 32);
  v['--able-space-control'] = rem(layout.control);
  v['--able-space-related'] = rem(layout.related);
  v['--able-space-group'] = rem(layout.group);
  v['--able-space-section-header'] = rem(layout.sectionHeader);
  v['--able-space-button'] = rem(layout.button);
  v['--able-space-row-inset-x'] = rem(layout.rowInsetHorizontal);
  v['--able-space-row-inset-y'] = rem(layout.rowInsetVertical);
  v['--able-space-window-margin'] = rem(layout.windowMargin);
  v['--able-space-gutter'] = `clamp(${rem(unit * 5)}, 5cqi, ${rem(unit * 16)})`;
  v['--able-space-section'] = `clamp(${rem(unit * 14)}, 11cqi, ${rem(unit * 40)})`;
  v['--able-row-height'] = rem(layout.rowHeightRegular);
  v['--able-sidebar-width'] = rem(layout.sidebarWidth.ideal);

  // Shape -------------------------------------------------------------
  const r = metrics.radius;
  const radii = { ...web.radii };
  /** A step set by hand, or the one that follows the control radius. */
  const step = (name: keyof typeof radii, derived: number) => radii[name] ?? derived;
  v['--able-radius-none'] = '0px';
  // Capped so a large base radius cannot turn a dialog into a lozenge. A pill
  // kit's medium is the literal full radius, which squircle growth skips.
  v['--able-radius-small'] = rem(Math.min(step('small', r.small), 10));
  v['--able-radius-medium'] = step('medium', r.medium) >= 999 ? '999rem' : rem(step('medium', r.medium));
  v['--able-radius-large'] = rem(Math.min(step('large', r.large), 28));
  v['--able-radius-xl'] = rem(Math.min(step('xl', r.xl), 42));
  v['--able-radius-full'] = '999rem';
  v['--able-radius-group'] = rem(Math.min(step('group', metrics.radiusGroup), 24));
  v['--able-radius-control'] = kit.radius.style === 'pill' ? '999rem' : rem(r.medium);
  // Floating panels. A menu or popover is concentric with its rows: the row's
  // corner, plus the inset and the border between the two. The inset is a
  // density token, so the sum is left to the panel, which knows its region.
  // Dialogs follow the control too, always rounder than a menu. A square kit
  // keeps its own steps, and a step set by hand wins.
  const square = r.medium < 3;
  const inset = metrics.spacing.xs + metrics.stroke.hairline;
  /** A row's corner can be no rounder than half its height, and no panel is rounder than 28px. */
  const row = Math.max(0, Math.min(r.medium, metrics.controlHeight.regular / 2, 28 - inset));
  const menuFollows = radii.large === undefined && !square;
  if (menuFollows) v['--able-radius-row'] = rem(row);
  v['--able-radius-popover'] = menuFollows
    ? 'calc(var(--able-radius-row) + (var(--able-space-xs) + var(--able-stroke-hairline)) * var(--able-corner-nest))'
    : v['--able-radius-large']!;
  v['--able-radius-dialog'] = radii.xl !== undefined || square
    ? v['--able-radius-xl']!
    : rem(Math.min(Math.max(Math.round(row * 1.2) * 2, row + inset + 2), 32));
  // Switch tracks, chips and badges: fully round, unless the kit is square.
  v['--able-radius-toggle'] = r.medium < 3 ? rem(r.medium) : '999rem';
  // Corner geometry. A superellipse of the same radius is visibly squarer
  // than an arc, so where the browser can draw one the radii grow to keep the
  // same optical roundness (see `squircle` in render()).
  v['--able-corner-shape'] = 'round';
  // Controls stay circular in a pill kit whatever the corner shape.
  v['--able-control-corner-shape'] = 'round';
  // Radius to remove per px of inset so nested corners stay concentric.
  v['--able-corner-nest'] = '1';
  v['--able-stroke-hairline'] = px(metrics.stroke.hairline);
  v['--able-stroke-regular'] = px(metrics.stroke.regular);
  v['--able-stroke-strong'] = px(metrics.stroke.strong);

  // Type --------------------------------------------------------------
  // Only the selected stacks space themselves by optical size. Compare the
  // resolved strings so a kit from JSON has the same behaviour.
  const face = prefix(web.typeface);
  const ableSans = face && web.fonts.sans.startsWith(face);
  const ableDisplay = face && web.fonts.display.startsWith(face);
  const sansTracking = (size: number) => ableSans ? '0em' : tracking(size);
  v['--able-font-sans'] = web.fonts.sans;
  v['--able-font-mono'] = web.fonts.mono;
  v['--able-font-display'] = web.fonts.display;
  const family = (f: string) => (f === 'mono' ? 'var(--able-font-mono)' : 'var(--able-font-sans)');
  for (const role of TEXT_ROLES) {
    const t = typeScale[role];
    const name = `--able-text-${kebab(role)}`;
    v[`${name}-size`] = rem(t.size);
    v[`${name}-line`] = rem(t.lineHeight);
    v[`${name}-weight`] = String(t.weight);
    v[`${name}-tracking`] = t.family === 'system' ? sansTracking(t.size) : '0em';
    v[name] = `${t.weight} ${rem(t.size)}/${rem(t.lineHeight)} ${family(t.family)}`;
  }
  const display = (name: string, min: number, vw: number, max: number, line: number) => {
    const scale = web.display.scale;
    const size = `clamp(${rem(base * min * scale)}, ${round(vw * scale, 3)}cqi + ${rem(base * scale)}, ${rem(base * max * scale)})`;
    v[`--able-text-${name}-size`] = size;
    v[`--able-text-${name}-line`] = String(line);
    v[`--able-text-${name}-weight`] = String(web.display.weight);
    v[`--able-text-${name}-tracking`] = `${web.display.tracking}em`;
    v[`--able-text-${name}`] = `${web.display.weight} ${size}/${line} var(--able-font-display)`;
  };
  display('display1', 2.6, 7.2, 5.25, 1.02);
  display('display2', 2.25, 4.6, 3.75, 1.06);
  display('display3', 1.9, 2.8, 2.75, 1.1);

  // A live value read at a distance. Fixed, not fluid, and independent of the
  // display scale: a machine kit shrinks its headlines, never its readings.
  const readout = { machine: 3, marketing: 2.75, product: 2.25 }[kit.purpose];
  v['--able-text-readout-size'] = `${readout}rem`;
  v['--able-text-readout-line'] = '1.05';
  v['--able-text-readout-weight'] = String(web.display.weight);
  v['--able-text-readout-tracking'] = ableDisplay ? '0em' : '-0.02em';
  v['--able-text-readout'] = `${web.display.weight} ${readout}rem/1.05 var(--able-font-display)`;

  const lead = round(base * 1.25, 2);
  v['--able-text-lead-size'] = rem(lead);
  v['--able-text-lead-line'] = rem(Math.round(lead * 1.5));
  v['--able-text-lead-weight'] = String(typeScale.body.weight);
  v['--able-text-lead-tracking'] = sansTracking(lead);
  v['--able-text-lead'] = `${typeScale.body.weight} ${rem(lead)}/${rem(Math.round(lead * 1.5))} var(--able-font-sans)`;

  const small = typeScale.footnote;
  const overlineSize = technical ? Math.max(11, small.size - 1) : small.size;
  v['--able-label-font'] = technical ? 'var(--able-font-mono)' : 'var(--able-font-sans)';
  v['--able-label-case'] = technical ? 'uppercase' : 'none';
  v['--able-label-tracking'] = technical ? '0.06em' : sansTracking(typeScale.callout.size);
  v['--able-text-overline-size'] = rem(overlineSize);
  v['--able-text-overline-line'] = rem(small.lineHeight);
  v['--able-text-overline-weight'] = String(typeScale.headline.weight);
  v['--able-text-overline-tracking'] = technical ? '0.1em' : ableSans ? '0em' : '0.01em';
  v['--able-text-overline'] = `${typeScale.headline.weight} ${rem(overlineSize)}/${rem(small.lineHeight)} var(--able-label-font)`;
  // Field and group labels: a tracked mono cap in technical kits, a quiet medium in friendly ones.
  const label = technical ? { size: Math.max(11, small.size - 1), line: small.lineHeight } : { size: typeScale.callout.size, line: typeScale.callout.lineHeight };
  v['--able-text-label'] = `500 ${rem(label.size)}/${rem(label.line)} var(--able-label-font)`;
  v['--able-numeric'] = technical || kit.purpose === 'machine' ? 'tabular-nums' : 'normal';

  // Controls ----------------------------------------------------------
  const h = metrics.controlHeight;
  v['--able-control-height-small'] = rem(h.small);
  v['--able-control-height-regular'] = rem(h.regular);
  v['--able-control-height-large'] = rem(h.large);
  v['--able-control-padding-x'] = rem(paddingX(kit, h.regular));
  v['--able-control-weight'] = String(Math.min(typeScale.headline.weight, kit.purpose === 'marketing' ? 600 : 500));
  v['--able-hit-target'] = px(hitTarget(kit));
  const warnings: KitWarning[] = [...data.warnings];
  if (web.texture && kit.purpose === 'machine') warnings.push({ kind: 'texture', reason: 'machine' });
  Object.assign(v, controlVars(kit, theme, v, h.small, false, warnings));
  v['--able-focus-width'] = px(metrics.focusRing.width);
  v['--able-focus-offset'] = px(metrics.focusRing.style === 'inset' ? -metrics.focusRing.width : metrics.focusRing.offset);
  // A scale is relative, so a wide button would travel further than a small
  // one. Components pair this with --able-press-inset where they can size it
  // in px; the scale is the fallback for everything else.
  // A still kit defaults to `none` (see createKit), but a level set on
  // purpose applies there too.
  v['--able-press-scale'] = PRESS[web.press].scale;
  v['--able-press-inset'] = PRESS[web.press].inset;
  v['--able-icon-stroke'] = technical ? '1.5' : '1.75';
  v['--able-icon-cap'] = kit.language === 'technical' ? 'square' : 'round';
  v['--able-icon-join'] = kit.language === 'technical' ? 'miter' : 'round';

  // Elevation ---------------------------------------------------------
  const surface = (e: ResolvedTheme['elevation']['raised']) => e.backgroundToken
    ? `var(--able-color-${kebab(e.backgroundToken)})`
    : e.background ? pair(e.background.light, e.background.dark) : 'var(--able-color-elevated-background)';
  for (const level of ['raised', 'overlay', 'dialog', 'drag'] as const) {
    const e = (always ? highTheme : theme).elevation[level];
    if (e.shadow) {
      const { color, offsetY, blur } = e.shadow;
      const ambient = pair(color.light, color.dark);
      // Two layers read as real depth: a tight contact shadow under a soft ambient one.
      v[`--able-shadow-${level}`] =
        `0 ${px(Math.max(1, offsetY * 0.25))} ${px(Math.max(2, blur * 0.2))} ${ambient}, 0 ${px(offsetY)} ${px(blur)} ${ambient}`;
    } else {
      v[`--able-shadow-${level}`] = NO_SHADOW;
    }
    if (level !== 'drag') v[`--able-surface-${level}`] = surface(e);
  }
  // Relief: how controls sit on the surface. Light comes from above, so a
  // raised control has a highlight on its top edge and shade under it, and a
  // recessed one the reverse. Each token is a complete box-shadow list.
  const ink = (l: number, d: number) => `light-dark(rgb(0 0 0 / ${l}), rgb(0 0 0 / ${d}))`;
  const glint = (l: number, d: number) => `light-dark(rgb(255 255 255 / ${l}), rgb(255 255 255 / ${d}))`;
  // Shading stays off the text band, so a label keeps the contrast it was
  // solved for: a one-line label starts about a third of the way down.
  const POP_SHEEN = `linear-gradient(to bottom, ${glint(0.16, 0.1)}, rgb(255 255 255 / 0) 28%, rgb(0 0 0 / 0) 72%, ${ink(0.06, 0.12)})`;
  // A movable piece (thumb, selected segment) is raised in pop and inset alike.
  const PIECE = `inset 0 1px 0.5px -0.5px ${glint(0.8, 0.28)}, inset 0 -1px 1px -0.5px ${ink(0.06, 0.25)}, 0 1px 2.5px ${ink(0.22, 0.5)}, 0 0 0 0.5px ${ink(0.06, 0.3)}`;
  const RELIEF = {
    flat: {
      n: '0',
      control: NO_SHADOW,
      pressed: NO_SHADOW,
      well: NO_SHADOW,
      thumb: flat ? NO_SHADOW : '0 1px 2px rgb(0 0 0 / 0.22), 0 0 0 0.5px rgb(0 0 0 / 0.08)',
      sheen: 'none',
      sheenPressed: 'none',
      rim: 'transparent',
    },
    pop: {
      n: '1',
      control: `inset 0 1px 0.5px -0.5px ${glint(0.4, 0.2)}, inset 0 -1px 1px -0.5px ${ink(0.12, 0.3)}, 0 1px 1.5px ${ink(0.12, 0.45)}, 0 0 0 0.5px ${ink(0.05, 0.35)}`,
      pressed: `inset 0 1px 2px ${ink(0.2, 0.5)}, 0 0.5px 0 ${glint(0.5, 0.05)}`,
      well: `inset 0 1px 2px -0.5px ${ink(0.14, 0.5)}`,
      thumb: PIECE,
      sheen: POP_SHEEN,
      sheenPressed: `linear-gradient(to bottom, ${ink(0.1, 0.12)}, rgb(0 0 0 / 0) 28%)`,
      rim: ink(0.12, 0.28),
    },
    inset: {
      n: '-1',
      control: `inset 0 1px 2.5px ${ink(0.22, 0.6)}, inset 0 0 0 0.5px ${ink(0.08, 0.35)}, 0 1px 0 ${glint(0.9, 0.09)}`,
      pressed: `inset 0 2px 4px ${ink(0.3, 0.7)}, inset 0 0 0 0.5px ${ink(0.12, 0.45)}, 0 1px 0 ${glint(0.9, 0.09)}`,
      well: `inset 0 1px 3px ${ink(0.2, 0.7)}, inset 0 0 0 0.5px ${ink(0.04, 0.3)}, 0 1px 0 ${glint(0.9, 0.09)}`,
      thumb: PIECE,
      sheen: `linear-gradient(to bottom, ${ink(0.08, 0.14)}, rgb(0 0 0 / 0) 28%)`,
      sheenPressed: `linear-gradient(to bottom, ${ink(0.14, 0.18)}, rgb(0 0 0 / 0) 28%)`,
      rim: ink(0.2, 0.5),
    },
  }[web.relief];
  v['--able-relief'] = RELIEF.n;
  v['--able-shadow-control'] = RELIEF.control;
  v['--able-shadow-control-pressed'] = RELIEF.pressed;
  v['--able-shadow-inset'] = RELIEF.well;
  v['--able-shadow-thumb'] = RELIEF.thumb;
  // Recessed areas (field, track, trough), and the movable piece that rides in
  // one: raised in both pop and inset.
  v['--able-shadow-piece'] = web.relief === 'flat' ? NO_SHADOW : RELIEF.thumb;
  if (!always) {
    // Border colour of filled controls, so the fill does not ring the shading.
    v['--able-control-rim'] = RELIEF.rim;
    v['--able-control-sheen'] = RELIEF.sheen;
    v['--able-control-sheen-pressed'] = RELIEF.sheenPressed;
    v['--able-well-sheen'] = web.relief === 'inset' ? `linear-gradient(to bottom, ${ink(0.05, 0.36)}, ${ink(0.015, 0.22)})` : 'none';
    v['--able-piece-sheen'] = web.relief === 'flat' ? 'none' : POP_SHEEN;
  }

  // Motion ------------------------------------------------------------
  const expression = { still: 0, functional: 0.5, expressive: 1 }[web.expression];
  v['--able-duration-short'] = `${round(motion.short, 0)}ms`;
  v['--able-duration-medium'] = `${round(motion.medium, 0)}ms`;
  v['--able-duration-long'] = `${round(motion.long, 0)}ms`;
  v['--able-ease'] = easing(motion.easing);
  v['--able-ease-out'] = 'cubic-bezier(0.16, 1, 0.3, 1)';
  v['--able-ease-in'] = 'cubic-bezier(0.4, 0, 1, 1)';
  v['--able-ease-emphasis'] = web.emphasis === 'spring' && web.expression !== 'still' ? spring() : 'cubic-bezier(0.2, 0, 0, 1)';
  v['--able-expression'] = String(expression);
  v['--able-motion-distance'] = rem(s.xl * expression);

  // The language dial as numbers, so patterns can scale ornament instead of branching on the kit.
  // Stacking levels. Popovers and modals share one level so a menu opened
  // from a dialog stacks by document order, above it.
  for (const [name, z] of Object.entries({ ...DEFAULT_LAYERS, ...web.layers })) v[`--able-layer-${name}`] = String(Math.round(z));
  v['--able-structure'] = kit.language === 'technical' ? '1' : '0';
  v['--able-depth'] = { shadow: '1', tinted: '0.5', flat: '0' }[kit.elevation];

  // High contrast: only what differs.
  const highContrastVars: Record<string, string> = {};
  if (kit.contrast === 'standard' && web.iconInk === 'quiet') highContrastVars['--able-color-icon-label'] = 'var(--able-color-label)';
  if (kit.contrast === 'system') {
    const high = colorVars(highTheme, true, data.highFills, kit);
    for (const level of ['raised', 'overlay', 'dialog'] as const) {
      high[`--able-surface-${level}`] = surface(highTheme.elevation[level]);
    }
    for (const [name, value] of Object.entries(high)) if (v[name] !== value) highContrastVars[name] = value;
  }

  if (texture) highContrastVars['--able-color-texture-ink'] = 'transparent';

  // Squircles: only where the browser can draw them.
  const squircleVars: Record<string, string> = {};
  const exponent = web.corners === 'squircle' ? 2 : web.corners === 'round' ? 1 : web.corners;
  if (exponent !== 1) {
    squircleVars['--able-corner-shape'] = exponent === 2 ? 'squircle' : `superellipse(${round(exponent, 3)})`;
    // CSS's superellipse(k) has exponent 2^k. Its corner pulls in less than an
    // arc's does, by this ratio; grow the radius three-quarters of the way to
    // match, which is what a continuous corner of the same nominal radius does.
    const pull = (k: number) => 1 - 2 ** (-1 / 2 ** k);
    const grow = exponent > 1 ? 1 + (pull(1) / pull(exponent) - 1) * 0.75 : 1;
    squircleVars['--able-corner-nest'] = String(round(pull(1) / pull(exponent), 3));
    if (kit.radius.style !== 'pill') squircleVars['--able-control-corner-shape'] = squircleVars['--able-corner-shape']!;
    for (const name of ['small', 'medium', 'large', 'xl', 'group', 'control', 'toggle', 'row', 'popover', 'dialog']) {
      const value = v[`--able-radius-${name}`];
      if (value?.endsWith('rem') && value !== '999rem') squircleVars[`--able-radius-${name}`] = rem(parseFloat(value) * 16 * grow);
    }
  }

  const id = hash(JSON.stringify(kit));
  if (web.requestedTooltipDelay !== undefined && web.tooltipDelay !== undefined) {
    warnings.push({ kind: 'parameter', name: 'web.tooltipDelay', value: web.requestedTooltipDelay, used: web.tooltipDelay });
  }
  if (web.rowHeight !== undefined && web.rowHeight !== layout.rowHeightRegular) {
    warnings.push({ kind: 'parameter', name: 'web.rowHeight', value: web.rowHeight, used: layout.rowHeightRegular });
  }
  const set: TokenSet = { id, kit, theme, warnings, vars: v, highContrastVars, squircleVars, densityVars: density(kit, theme, v), css: '' };
  set.css = render(set);
  return set;
}

const STILL: Record<string, string> = {
  '--able-duration-short': '0.01ms',
  '--able-duration-medium': '0.01ms',
  '--able-duration-long': '0.01ms',
  '--able-expression': '0',
  '--able-motion-distance': '0rem',
  '--able-press-scale': '1',
  '--able-press-inset': '0px',
};

function block(selector: string, vars: Record<string, string>, indent = ''): string {
  const lines = Object.entries(vars).map(([name, value]) => `${indent}  ${name}: ${value};`);
  return `${indent}${selector} {\n${lines.join('\n')}\n${indent}}`;
}

const DENSITIES = ['compact', 'regular', 'comfortable'] as const;
/** `--able-space-sm` as the private property that carries its value for one density. */
const densityName = (density: Density, name: string) => name.replace('--able-', `--able-_${density}-`);

/** Both scopes of a kit: the whole page treatment, and tokens alone. */
const scopeOf = (id: string) => `:is([data-able-kit="${id}"], [data-able-tokens="${id}"])`;

// Keep byte-identical to styles/layers.css. React can hoist this before every other sheet.
export const LAYER_ORDER = '@layer properties, theme, base, able.reset, able.tokens, able.base, able.components, able.patterns, able.utilities, components, utilities;';

/** Check the selector boundary even during SSR, where CSS.supports is absent. */
function validateDarkSelector(selector: string) {
  const invalid = () => { throw new RangeError('Expected a valid CSS selector for darkSelector'); };
  if (typeof selector !== 'string' || !selector.trim() || /[{};]|<\/style/i.test(selector)) invalid();
  const stack: string[] = [];
  let quote = '';
  for (let i = 0; i < selector.length; i++) {
    const char = selector[i]!;
    if (char === '\\') {
      if (++i === selector.length) invalid();
    } else if (quote) {
      if (char === quote) quote = '';
      else if (/[\n\r\f]/.test(char)) invalid();
    } else if (char === '"' || char === "'") quote = char;
    else if (char === '/' && selector[i + 1] === '*') {
      const end = selector.indexOf('*/', i + 2);
      if (end < 0) invalid();
      i = end + 1;
    } else if (char === '(' || char === '[') stack.push(char === '(' ? ')' : ']');
    else if ((char === ')' || char === ']') && stack.pop() !== char) invalid();
  }
  if (quote || stack.length) invalid();
  if (typeof CSS !== 'undefined' && CSS.supports && !CSS.supports('selector(' + selector + ')')) invalid();
}

export function classKey(darkSelector = '.dark') {
  validateDarkSelector(darkSelector);
  return hash(darkSelector);
}

function render(set: TokenSet, options: KitCssOptions = {}, selectorKey?: string): string {
  const byClass = options.scheme === 'class';
  // A class sheet wins over the same kit's system sheet only on its own scopes.
  const marker = selectorKey && options.selector == null ? `[data-able-class="${selectorKey}"]` : '';
  const selector = options.selector ?? scopeOf(set.id) + marker;
  const dark = `:is(${options.darkSelector ?? '.dark'})`;
  // A pane may switch inside a scope, but a nested provider owns its own scheme.
  const pane = `:is(${dark}, [data-able-inverse]):where(:not([data-able-kit], [data-able-tokens]))`;
  const darkPane = `:where(${selector}) ${pane}`;
  const parts: string[] = [];
  const wrap = (media: string, body: string[]) => parts.push(`${media} {\n${body.join('\n')}\n}`);

  /** Blocks that declare `vars` at `selector`: one, or a light one and a dark one that holds what differs. */
  const declare = (vars: Record<string, string>, indent = '', extra: Partial<Record<Appearance, Record<string, string>>> = {}): string[] => {
    if (!byClass) return [block(selector, vars, indent)];
    const side = (appearance: Appearance) => resolveVars({ ...set.vars, ...vars }, Object.keys(vars), appearance);
    const light = side('light');
    // A token that points at a colour is worked out where it is declared, so a
    // dark pane inside the scope has to declare it again to see its own colours.
    // An override shared by both schemes (transparent ink, for example)
    // must also replace the dark pane's own standard declaration.
    const onDark = Object.fromEntries(Object.entries(side('dark')).filter(([name, value]) =>
      light[name] !== value || value.includes('var(--able-color-') || (vars !== set.vars && set.vars[name]?.includes('light-dark('))));
    const out = [block(selector, { ...extra.light, ...light }, indent)];
    if (Object.keys(onDark).length > 0) {
      // The scope is the dark element, or is inside one; or a dark pane is inside the scope.
      out.push(block(`:is(${selector}):where(${dark}, ${dark} *), ${darkPane}`, { ...extra.dark, ...onDark }, indent));
    }
    return out;
  };

  const carried = Object.fromEntries(DENSITIES.flatMap((name) => Object.entries(set.densityVars[name]).map(([key, value]) => [densityName(name, key), value])));
  parts.push(...declare(set.vars, '', { light: { 'color-scheme': 'light' }, dark: { 'color-scheme': 'dark' } }));
  // Plain text inherits the colour computed on its parent. Rebind it at the
  // pane boundary in full kit scopes only. Tokens-only hosts own their text.
  if (marker) parts.push(block(`:where([data-able-kit="${set.id}"]${marker}) ${pane}`, { color: 'var(--able-color-label)' }));
  // A region's density. The kit carries the values and any kit's rule applies
  // them, so a region always takes the density of the kit it is in.
  parts.push(block(selector, carried));
  for (const name of DENSITIES) {
    const region = `[data-able-density="${name}"]`;
    // Match the extra specificity of a class-mode provider that is itself a region.
    parts.push(block(marker ? `${region}, ${marker}${region}` : region, Object.fromEntries(Object.keys(set.densityVars[name]).map((key) => [key, `var(${densityName(name, key)})`]))));
  }
  if (Object.keys(set.highContrastVars).length > 0) wrap('@media (prefers-contrast: more)', declare(set.highContrastVars, '  '));
  if (Object.keys(set.squircleVars).length > 0) wrap('@supports (corner-shape: squircle)', [block(selector, set.squircleVars, '  ')]);
  // Forced colours draws its own edges, so the kit's high-contrast ones step
  // back. It drops box-shadow but keeps gradients, so relief would half
  // survive. Remove all of it: every kit is flat there.
  const off: Record<string, string> = { '--able-control-rim': 'transparent', '--able-color-hover-edge': 'transparent' };
  if (activeTexture(set.kit)) off['--able-color-texture-ink'] = 'transparent';
  if (set.kit.web.relief !== 'flat') {
    for (const name of SHEENS) off[`--able-${name}`] = 'none';
    for (const name of ['control', 'control-pressed', 'inset', 'piece', 'thumb']) off[`--able-shadow-${name}`] = NO_SHADOW;
  }
  wrap('@media (forced-colors: active)', [block(byClass ? `${selector}, ${darkPane}` : selector, off, '  ')]);
  wrap('@media (prefers-reduced-motion: reduce)', [block(selector, STILL, '  ')]);
  const css = parts.join('\n');
  return options.layer === false ? css : `${LAYER_ORDER}\n@layer able.tokens {\n${css}\n}`;
}

/**
 * The values of `names` for one appearance: no `light-dark()`, and every
 * mixed colour worked out. A token that only points at another keeps
 * pointing, so overriding the one still moves the other.
 */
function resolveVars(vars: Record<string, string>, names: string[], appearance: Appearance): Record<string, string> {
  return Object.fromEntries(
    names.map((name) => {
      const value = pickScheme(vars[name]!, appearance);
      const mixed = value.startsWith('color-mix(') ? resolveColorValue(value, vars, appearance) : null;
      return [name, mixed ? formatHex(mixed) : value];
    }),
  );
}

const cache = new WeakMap<AbleKit, TokenSet>();
const byId = new Map<string, TokenSet>();
const classSheets = new Map<string, string>();

function remember<T>(entries: Map<string, T>, key: string, value: T): T {
  entries.delete(key);
  entries.set(key, value);
  if (entries.size > 32) entries.delete(entries.keys().next().value!);
  return value;
}

/** Resolves a kit into tokens. Cheap to call repeatedly: results are cached per kit. */
export function buildTokens(kit: AbleKit): TokenSet {
  let set = cache.get(kit);
  if (!set) {
    const id = hash(JSON.stringify(kit));
    set = byId.get(id) ?? build(kit);
    cache.set(kit, set);
  }
  // Keep equivalent JSON kits hot without retaining every colour a host has tried.
  return remember(byId, set.id, set);
}

export interface KitCssOptions {
  /** Include the cascade order and able.tokens layer (default). Set false to embed in an existing layer. */
  layer?: boolean;
  /**
   * The selector to apply the tokens to. Defaults to the kit's own scopes,
   * `[data-able-kit="<id>"]` and `[data-able-tokens="<id>"]`. Pass `":root"`
   * for a static, page-wide theme.
   */
  selector?: string;
  /**
   * What decides between light and dark.
   * - `'system'` (default): each colour is `light-dark(…)`, and the CSS
   *   `color-scheme` of the element decides.
   * - `'class'`: plain values, with the dark ones under `darkSelector`. For
   *   an app that switches by class, or whose browsers lack `light-dark()`.
   */
  scheme?: 'system' | 'class';
  /** The selector of a dark page or pane, for `scheme: 'class'`. Defaults to `.dark`. */
  darkSelector?: string;
}

/**
 * A kit as a stylesheet: for a `<style>` tag, a build step, or a `.css` file.
 *
 * ```ts
 * renderTokens(kit, { selector: ':root', scheme: 'class', darkSelector: '.dark' });
 * ```
 */
export function renderTokens(kit: AbleKit, options: KitCssOptions = {}): string {
  const set = buildTokens(kit);
  const selectorKey = options.scheme === 'class' ? classKey(options.darkSelector) : undefined;
  if (options.selector != null || options.layer === false) return render(set, options, selectorKey);
  if (!selectorKey) return set.css;
  const key = `${set.id}-${selectorKey}`;
  return remember(classSheets, key, classSheets.get(key) ?? render(set, options, selectorKey));
}

/** The earlier name of `renderTokens`. */
export const kitCss = renderTokens;

/**
 * What a kit may touch.
 * - `kit`: its tokens, and the page around them: the element reset, base
 *   type, text selection and the focus ring of bare elements.
 * - `tokens`: custom properties and the colour scheme, nothing else. Able's
 *   own components still look right; the rest of the page is left alone.
 */
export type Scope = 'kit' | 'tokens';

export interface KitRootOptions {
  /**
   * Overrides the kit's own default scheme. `inherit` takes the CSS
   * `color-scheme` of the page around it, for an app that already sets one
   * (with a `.dark` class, say).
   */
  scheme?: Scheme | 'inherit' | 'class';
  /** In class mode, a selector on the scope or an ancestor. Defaults to .dark. */
  darkSelector?: string;
  /** What the kit may touch. Defaults to `kit`. */
  scope?: Scope;
  /** The density of this element and everything in it, relative to the kit. */
  density?: Density;
  /** Paint the kit's window background. */
  paint?: boolean;
}

/**
 * The attributes that put an element under a kit. Spread them on `<html>`
 * for a page, or on any element for a scope.
 */
export function kitRootProps(kit: AbleKit, options: KitRootOptions = {}): Record<`data-able-${string}`, string | undefined> {
  const scheme = options.scheme ?? kit.web.scheme;
  const texture = options.paint && activeTexture(kit);
  return {
    [options.scope === 'tokens' ? 'data-able-tokens' : 'data-able-kit']: buildTokens(kit).id,
    'data-able-scheme': scheme === 'inherit' || scheme === 'class' ? undefined : scheme,
    'data-able-class': scheme === 'class' ? classKey(options.darkSelector) : undefined,
    'data-able-density': options.density,
    'data-able-language': kit.language,
    'data-able-purpose': kit.purpose,
    'data-able-expression': kit.web.expression,
    'data-able-relief': kit.web.relief,
    'data-able-press': kit.web.press,
    'data-able-highlight': kit.web.highlight,
    'data-able-icon-ink': kit.contrast !== 'high' ? kit.web.iconInk : undefined,
    'data-able-typeface': kit.web.typeface,
    'data-able-spinner': kit.web.spinner,
    'data-able-corners': kit.web.corners === 'round' ? undefined : 'squircle',
    'data-able-paint': options.paint ? '' : undefined,
    ...(texture && texture.page && { 'data-able-texture': texture.kind }),
  };
}
