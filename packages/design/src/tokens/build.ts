import {
  buildTheme,
  COLOR_TOKENS,
  resolveColors,
  TEXT_ROLES,
  type ColorTokenName,
  type ResolvedTheme,
} from '../engine/build';
import {
  composite,
  contrastRatio,
  ensureContrast,
  formatHex,
  parseHex,
  toOklch,
  toRgba,
  withAlpha,
  withL,
  type Rgba,
} from '../engine/color';
import type { Easing } from '../engine/kit';
import type { AbleKit, Scheme } from '../kit/kit';

/** A kit resolved into everything the web needs. */
export interface TokenSet {
  /** A short, stable identifier for the kit: the value of `data-able-kit`. */
  id: string;
  kit: AbleKit;
  /** The kit as Aluminium builds it: resolved colours, metrics, type and motion. */
  theme: ResolvedTheme;
  /** Every custom property, name to value. */
  vars: Record<string, string>;
  /** The properties that change when the user asks for more contrast. */
  highContrastVars: Record<string, string>;
  /** Corner shape and compensated radii, applied where `corner-shape` is supported. */
  squircleVars: Record<string, string>;
  /** The stylesheet that applies the kit to `[data-able-kit="<id>"]`. */
  css: string;
}

/**
 * "No shadow" that still composes: `box-shadow: <ring>, var(--able-shadow-x)`
 * stays valid, where `none` in a list would drop the whole declaration.
 */
const NO_SHADOW = '0 0 0 0 transparent';

type Appearance = 'light' | 'dark';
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

/**
 * A gently under-damped spring as a CSS `linear()` curve: it arrives fast,
 * overshoots by about 3% and settles. Enough to feel alive, never bouncy.
 */
function spring(): string {
  const zeta = 0.74;
  const omega = 9.5;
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

/** The colours the web adds to Aluminium's palette, for one appearance. */
function derive(p: Palette, appearance: Appearance, high: boolean): Record<string, string> {
  const c = (token: ColorTokenName) => parseHex(p[token]);
  const window = c('windowBackground');
  const over = (token: ColorTokenName) => composite(c(token), window);
  const surfaces = [window, over('controlBackground'), over('elevatedBackground'), over('groupBackground'), over('sidebarBackground')];
  const textMin = high ? 7 : 4.5;
  const dir = appearance === 'light' ? -1 : 1;
  const accent = c('accent');
  const accentText = c('accentText');

  // The tint behind soft buttons and selected chips, and the accent text
  // re-solved to read on that tint over every surface.
  const subtleAlpha = appearance === 'light' ? 0.12 : 0.22;
  // Surfaces nest (a group inside a sidebar inside a sheet), and several are
  // translucent, so solve against every surface laid over every other too,
  // with a little headroom for rounding in the browser's own compositing.
  const layers = ['controlBackground', 'elevatedBackground', 'groupBackground', 'sidebarBackground'] as const;
  const nested = [...surfaces, ...surfaces.flatMap((bg) => layers.map((token) => composite(c(token), bg)))];
  const tints = nested.map((bg) => composite(withAlpha(accent, subtleAlpha), bg));
  // The focus ring is opaque: a translucent ring loses its contrast on a tint.
  const onSubtle = readable(accentText, tints, textMin + 0.2);
  const focusRing = readable(accent, [...nested, ...tints], (high ? 4.5 : 3) + 0.15);

  const out: Record<string, string> = {
    'accent-hover': shift(accent, dir * 0.045),
    'accent-pressed': shift(accent, dir * 0.09),
    'accent-subtle': formatHex(withAlpha(accent, subtleAlpha)),
    'on-accent-subtle': formatHex(onSubtle),
    'focus-ring': formatHex(focusRing),
    'inverse-background': formatHex(c('label')),
    'inverse-label': formatHex(window),
    thumb: appearance === 'light' ? '#FFFFFF' : formatHex(c('label')),
  };

  for (const status of ['danger', 'warning', 'success', 'info'] as const) {
    const fill = c(status);
    const tint = composite(c(`${status}Background`), window);
    out[`on-${status}`] = onFill(composite(fill, window));
    out[`${status}-text`] = formatHex(readable(fill, [...surfaces, tint], textMin));
  }

  // The boundary that identifies an input (field, checkbox, switch track):
  // solved to 3:1 against every surface it can sit on (WCAG 1.4.11).
  out['control-border'] = formatHex(readable(composite(c('strongBorder'), window), nested, (high ? 4.5 : 3) + 0.1));

  // A control that sits above its track (the selected segment, a raised chip):
  // white in light, a step lighter than the elevated surface in dark.
  out['control-raised'] = appearance === 'light' ? '#FFFFFF' : shift(over('elevatedBackground'), 0.07);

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
    out[`chart-${i + 1}`] = formatHex(readable(color, surfaces, high ? 4.5 : 3));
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

function colorVars(theme: ResolvedTheme, high: boolean): Record<string, string> {
  const light = resolveColors(theme, 'light', high);
  const dark = resolveColors(theme, 'dark', high);
  const vars: Record<string, string> = {};
  for (const token of COLOR_TOKENS) vars[`--able-color-${kebab(token)}`] = pair(light[token], dark[token]);
  const dl = derive(light, 'light', high);
  const dd = derive(dark, 'dark', high);
  for (const name of Object.keys(dl)) vars[`--able-color-${name}`] = pair(dl[name]!, dd[name]!);
  return vars;
}

function tracking(size: number): string {
  // Optical tracking for system fonts: open up small text, tighten large text.
  const em = Math.min(0.012, Math.max(-0.022, (16 - size) * 0.0011));
  return `${round(em, 4)}em`;
}

function build(kit: AbleKit): TokenSet {
  const theme = buildTheme(kit, 'macos');
  const { metrics, layout, typeScale, motion } = theme;
  const { web } = kit;
  const technical = web.labelStyle === 'technical';
  const always = kit.contrast === 'high';
  const flat = kit.elevation === 'flat';
  const base = typeScale.body.size;
  const v: Record<string, string> = {};

  // Colour ------------------------------------------------------------
  Object.assign(v, colorVars(theme, always));
  v['--able-color-on-fill-hover'] = 'color-mix(in srgb, currentColor 14%, transparent)';
  v['--able-color-on-fill-pressed'] = 'color-mix(in srgb, currentColor 26%, transparent)';
  // Tracks (progress, slider, switch off) and skeletons are the same strength
  // in every kit: a track must show at 0 %, a skeleton must stay quieter than content.
  const wash = (lightPct: number, darkPct: number) =>
    `light-dark(color-mix(in srgb, var(--able-color-label) ${lightPct}%, transparent), color-mix(in srgb, var(--able-color-label) ${darkPct}%, transparent))`;
  v['--able-color-fill-track'] = always ? wash(20, 26) : wash(14, 20);
  v['--able-color-skeleton'] = wash(7, 10);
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
  v['--able-radius-none'] = '0px';
  // Capped so a large base radius cannot turn a dialog into a lozenge. A pill
  // kit's medium is the literal full radius, which squircle growth skips.
  v['--able-radius-small'] = rem(Math.min(r.small, 10));
  v['--able-radius-medium'] = r.medium >= 999 ? '999rem' : rem(r.medium);
  v['--able-radius-large'] = rem(Math.min(r.large, 28));
  v['--able-radius-xl'] = rem(Math.min(r.xl, 42));
  v['--able-radius-full'] = '999rem';
  v['--able-radius-group'] = rem(Math.min(metrics.radiusGroup, 24));
  v['--able-radius-control'] = kit.radius.style === 'pill' ? '999rem' : rem(r.medium);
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
    v[`${name}-tracking`] = t.family === 'system' ? tracking(t.size) : '0em';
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
  v['--able-text-readout-tracking'] = '-0.02em';
  v['--able-text-readout'] = `${web.display.weight} ${readout}rem/1.05 var(--able-font-display)`;

  const lead = round(base * 1.25, 2);
  v['--able-text-lead-size'] = rem(lead);
  v['--able-text-lead-line'] = rem(Math.round(lead * 1.5));
  v['--able-text-lead-weight'] = String(typeScale.body.weight);
  v['--able-text-lead-tracking'] = tracking(lead);
  v['--able-text-lead'] = `${typeScale.body.weight} ${rem(lead)}/${rem(Math.round(lead * 1.5))} var(--able-font-sans)`;

  const small = typeScale.footnote;
  const overlineSize = technical ? Math.max(11, small.size - 1) : small.size;
  v['--able-label-font'] = technical ? 'var(--able-font-mono)' : 'var(--able-font-sans)';
  v['--able-label-case'] = technical ? 'uppercase' : 'none';
  v['--able-label-tracking'] = technical ? '0.06em' : tracking(typeScale.callout.size);
  v['--able-text-overline-size'] = rem(overlineSize);
  v['--able-text-overline-line'] = rem(small.lineHeight);
  v['--able-text-overline-weight'] = String(typeScale.headline.weight);
  v['--able-text-overline-tracking'] = technical ? '0.1em' : '0.01em';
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
  v['--able-control-padding-x'] = rem(Math.round(h.regular * (kit.radius.style === 'pill' ? 0.5 : 0.42)));
  v['--able-control-weight'] = String(Math.min(typeScale.headline.weight, kit.purpose === 'marketing' ? 600 : 500));
  v['--able-hit-target'] = web.pointer === 'coarse' ? (kit.purpose === 'machine' ? '48px' : '44px') : '24px';
  v['--able-focus-width'] = px(metrics.focusRing.width);
  v['--able-focus-offset'] = px(metrics.focusRing.style === 'inset' ? -metrics.focusRing.width : metrics.focusRing.offset);
  v['--able-press-scale'] = kit.language === 'friendly' && web.expression !== 'still' ? '0.97' : '1';
  v['--able-icon-stroke'] = technical ? '1.5' : '1.75';
  v['--able-icon-cap'] = kit.language === 'technical' ? 'square' : 'round';
  v['--able-icon-join'] = kit.language === 'technical' ? 'miter' : 'round';

  // Elevation ---------------------------------------------------------
  for (const level of ['raised', 'overlay', 'dialog', 'drag'] as const) {
    const e = theme.elevation[level];
    if (e.shadow) {
      const { color, offsetY, blur } = e.shadow;
      const ambient = pair(color.light, color.dark);
      // Two layers read as real depth: a tight contact shadow under a soft ambient one.
      v[`--able-shadow-${level}`] =
        `0 ${px(Math.max(1, offsetY * 0.25))} ${px(Math.max(2, blur * 0.2))} ${ambient}, 0 ${px(offsetY)} ${px(blur)} ${ambient}`;
    } else {
      v[`--able-shadow-${level}`] = NO_SHADOW;
    }
    if (level !== 'drag') {
      v[`--able-surface-${level}`] = e.backgroundToken
        ? `var(--able-color-${kebab(e.backgroundToken)})`
        : e.background
          ? pair(e.background.light, e.background.dark)
          : 'var(--able-color-elevated-background)';
    }
  }
  // Relief: how controls sit on the surface. Light comes from above, so a
  // raised control has a highlight on its top edge and shade under it, and a
  // recessed one the reverse. Each token is a complete box-shadow list.
  const ink = (l: number, d: number) => `light-dark(rgb(0 0 0 / ${l}), rgb(0 0 0 / ${d}))`;
  const glint = (l: number, d: number) => `light-dark(rgb(255 255 255 / ${l}), rgb(255 255 255 / ${d}))`;
  // Shading stays off the text band: labels over a sheen must keep 4.5:1.
  const POP_SHEEN = `linear-gradient(to bottom, ${glint(0.16, 0.1)}, rgb(255 255 255 / 0) 40%, rgb(0 0 0 / 0) 66%, ${ink(0.06, 0.12)})`;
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
      sheenPressed: `linear-gradient(to bottom, ${ink(0.1, 0.12)}, rgb(0 0 0 / 0) 34%)`,
      rim: ink(0.12, 0.28),
    },
    inset: {
      n: '-1',
      control: `inset 0 1px 2.5px ${ink(0.22, 0.6)}, inset 0 0 0 0.5px ${ink(0.08, 0.35)}, 0 1px 0 ${glint(0.9, 0.09)}`,
      pressed: `inset 0 2px 4px ${ink(0.3, 0.7)}, inset 0 0 0 0.5px ${ink(0.12, 0.45)}, 0 1px 0 ${glint(0.9, 0.09)}`,
      well: `inset 0 1px 3px ${ink(0.2, 0.7)}, inset 0 0 0 0.5px ${ink(0.04, 0.3)}, 0 1px 0 ${glint(0.9, 0.09)}`,
      thumb: PIECE,
      sheen: `linear-gradient(to bottom, ${ink(0.08, 0.14)}, rgb(0 0 0 / 0) 34%)`,
      sheenPressed: `linear-gradient(to bottom, ${ink(0.14, 0.18)}, rgb(0 0 0 / 0) 38%)`,
      rim: ink(0.2, 0.5),
    },
  }[web.relief];
  // Border colour of filled controls, so the fill does not ring the shading.
  v['--able-control-rim'] = RELIEF.rim;
  v['--able-relief'] = RELIEF.n;
  v['--able-shadow-control'] = RELIEF.control;
  v['--able-shadow-control-pressed'] = RELIEF.pressed;
  v['--able-shadow-inset'] = RELIEF.well;
  v['--able-shadow-thumb'] = RELIEF.thumb;
  v['--able-control-sheen'] = RELIEF.sheen;
  v['--able-control-sheen-pressed'] = RELIEF.sheenPressed;
  // Recessed areas (field, track, trough), and the movable piece that rides in
  // one: raised in both pop and inset.
  v['--able-well-sheen'] = web.relief === 'inset' ? `linear-gradient(to bottom, ${ink(0.05, 0.36)}, ${ink(0.015, 0.22)})` : 'none';
  v['--able-shadow-piece'] = web.relief === 'flat' ? NO_SHADOW : RELIEF.thumb;
  v['--able-piece-sheen'] = web.relief === 'flat' ? 'none' : POP_SHEEN;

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
  v['--able-layer-sticky'] = '10';
  v['--able-layer-header'] = '20';
  v['--able-layer-progress'] = '30';
  v['--able-layer-overlay'] = '1000';
  v['--able-layer-toast'] = '1100';
  v['--able-structure'] = kit.language === 'technical' ? '1' : '0';
  v['--able-depth'] = { shadow: '1', tinted: '0.5', flat: '0' }[kit.elevation];

  // High contrast: only what differs.
  const highContrastVars: Record<string, string> = {};
  if (kit.contrast === 'system') {
    const high = colorVars(theme, true);
    for (const [name, value] of Object.entries(high)) if (v[name] !== value) highContrastVars[name] = value;
  }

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
    for (const name of ['small', 'medium', 'large', 'xl', 'group', 'control', 'toggle']) {
      const value = v[`--able-radius-${name}`]!;
      if (value.endsWith('rem') && value !== '999rem') squircleVars[`--able-radius-${name}`] = rem(parseFloat(value) * 16 * grow);
    }
  }

  const id = hash(JSON.stringify(kit));
  const set: TokenSet = { id, kit, theme, vars: v, highContrastVars, squircleVars, css: '' };
  set.css = render(set, `[data-able-kit="${id}"]`);
  return set;
}

const STILL: Record<string, string> = {
  '--able-duration-short': '0.01ms',
  '--able-duration-medium': '0.01ms',
  '--able-duration-long': '0.01ms',
  '--able-expression': '0',
  '--able-motion-distance': '0rem',
  '--able-press-scale': '1',
};

function block(selector: string, vars: Record<string, string>, indent = ''): string {
  const lines = Object.entries(vars).map(([name, value]) => `${indent}  ${name}: ${value};`);
  return `${indent}${selector} {\n${lines.join('\n')}\n${indent}}`;
}

function render(set: TokenSet, selector: string): string {
  const parts = [block(selector, set.vars)];
  if (Object.keys(set.highContrastVars).length > 0) {
    parts.push(`@media (prefers-contrast: more) {\n${block(selector, set.highContrastVars, '  ')}\n}`);
  }
  if (Object.keys(set.squircleVars).length > 0) {
    parts.push(`@supports (corner-shape: squircle) {\n${block(selector, set.squircleVars, '  ')}\n}`);
  }
  // Forced colours drops box-shadow but keeps gradients, so relief would half
  // survive. Remove all of it: every kit is flat there.
  if (set.kit.web.relief !== 'flat') {
    const off: Record<string, string> = {};
    for (const name of ['control-sheen', 'control-sheen-pressed', 'piece-sheen', 'well-sheen']) off[`--able-${name}`] = 'none';
    for (const name of ['control', 'control-pressed', 'inset', 'piece', 'thumb']) off[`--able-shadow-${name}`] = NO_SHADOW;
    off['--able-control-rim'] = 'transparent';
    parts.push(`@media (forced-colors: active) {\n${block(selector, off, '  ')}\n}`);
  }
  parts.push(`@media (prefers-reduced-motion: reduce) {\n${block(selector, STILL, '  ')}\n}`);
  return parts.join('\n');
}

const cache = new WeakMap<AbleKit, TokenSet>();
const byId = new Map<string, TokenSet>();

/** Resolves a kit into tokens. Cheap to call repeatedly: results are cached per kit. */
export function buildTokens(kit: AbleKit): TokenSet {
  let set = cache.get(kit);
  if (!set) {
    const id = hash(JSON.stringify(kit));
    set = byId.get(id) ?? build(kit);
    byId.set(id, set);
    cache.set(kit, set);
  }
  return set;
}

export interface KitCssOptions {
  /**
   * The selector to apply the tokens to. Defaults to the kit's own scope,
   * `[data-able-kit="<id>"]`. Pass `":root"` for a static, page-wide theme.
   */
  selector?: string;
}

/** A kit as a stylesheet: for a `<style>` tag, a build step, or a `.css` file. */
export function kitCss(kit: AbleKit, options: KitCssOptions = {}): string {
  const set = buildTokens(kit);
  return options.selector ? render(set, options.selector) : set.css;
}

export interface KitRootOptions {
  /** Overrides the kit's own default scheme. */
  scheme?: Scheme;
  /** Paint the kit's window background. */
  paint?: boolean;
}

/**
 * The attributes that put an element under a kit. Spread them on `<html>`
 * for a page, or on any element for a scope.
 */
export function kitRootProps(kit: AbleKit, options: KitRootOptions = {}): Record<`data-able-${string}`, string | undefined> {
  return {
    'data-able-kit': buildTokens(kit).id,
    'data-able-scheme': options.scheme ?? kit.web.scheme,
    'data-able-language': kit.language,
    'data-able-purpose': kit.purpose,
    'data-able-expression': kit.web.expression,
    'data-able-relief': kit.web.relief,
    'data-able-corners': kit.web.corners === 'round' ? undefined : 'squircle',
    'data-able-paint': options.paint ? '' : undefined,
  };
}
