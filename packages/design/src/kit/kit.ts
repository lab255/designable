import { prefix, type Typeface } from './typeface';
import { validateTexture } from './texture';
import { densityFactor } from '../engine/build';
import { formatHex, normalizeHex, tryParseHex } from '../engine/color';
import { defineKit, normalizeCanvas, type Canvas, type CoreKit, type HexColor, type KitInput, type Neutral, type StatusColors } from '../engine/kit';

export type { Canvas } from '../engine/kit';
export type TextureKind = 'dots' | 'grid' | 'grain';
export type TextureScale = 'fine' | 'regular' | 'coarse';

/** Static pattern for the page and section grounds. Machine kits ignore it. */
export interface Texture {
  /** Auto follows the language and purpose of the kit. */
  kind: TextureKind | 'auto';
  /** Pattern pitch. Grain always uses one fixed tile. */
  scale?: TextureScale;
  /** Peak ink, defaulting to subtle for every pattern. */
  intensity?: 'subtle' | 'regular' | 'strong';
  /** Set false to reserve texture for sections that explicitly request it. */
  page?: boolean;
}

/** Square and technical, or rounded and user-friendly. */
export type Language = 'technical' | 'friendly';

/** What the kit is for. Sets density, scale, hit targets and how much moves. */
export type Purpose = 'marketing' | 'product' | 'machine';

/**
 * How much motion a kit allows.
 * - `still`: state changes only, near-instant. For machines.
 * - `functional`: transitions that explain a change. For products.
 * - `expressive`: reveals, parallax and zoom as well. For marketing.
 */
export type Expression = 'still' | 'functional' | 'expressive';

export type Scheme = 'auto' | 'light' | 'dark';

interface ControlOptions {
  /** Text role for small controls. Defaults to footnote and steps down to fit. */
  controlText?: { small?: 'footnote' | 'callout' | 'body' };
  /** Row height in px, independent of control height and kit density. Minimum 24. */
  rowHeight?: number;
  /** Resting ink for neutral ghost icon buttons. Defaults to full. */
  iconInk?: 'full' | 'quiet';
  /** Switch track in px. At least 16 high and 1.5 times as wide as it is high. */
  toggleTrack?: { width: number; height: number };
  /** Transient lists highlight each row separately (step) or slide one highlight between rows. */
  highlight?: 'step' | 'glide';
  /** Hover delay in ms for a cold tooltip, from 0 to 2000. Defaults to 700. */
  tooltipDelay?: number;
}

/** Parameters that only the web uses. Aluminium ignores them. */
export interface WebKit extends ControlOptions {
  texture?: Required<Texture> & { kind: TextureKind };
  /** Original delay when clamped. Preserved through JSON so token diagnostics can report it. */
  requestedTooltipDelay?: number;
  /** Opt into Able Type. Omitted for system fonts. */
  typeface?: Typeface;
  /** CSS font stacks. */
  fonts: { sans: string; mono: string; display: string };
  /** The display ramp used for heroes and section titles. */
  display: {
    /** Multiplies the display sizes. `1` suits marketing; lower it for dense products. */
    scale: number;
    weight: number;
    /** Letter spacing in em. Large type wants it tight. */
    tracking: number;
  };
  /** `technical` sets labels and overlines in tracked, uppercase mono. */
  labelStyle: 'plain' | 'technical';
  expression: Expression;
  /** `coarse` raises every hit target for fingers and gloves. */
  pointer: 'fine' | 'coarse';
  /** The emphasis curve: a soft overshoot, or a crisp decelerate. */
  emphasis: 'spring' | 'crisp';
  /** The scheme a page uses when none is asked for. */
  scheme: Scheme;
  /**
   * The geometry of every rounded corner.
   * - `round`: a circular arc, the CSS default.
   * - `squircle`: a superellipse, the continuous corner of Apple hardware and
   *   icons. Curvature eases in along the edge instead of starting abruptly.
   * - a number: the superellipse exponent (`1` is round, `2` is a squircle,
   *   higher is squarer).
   *
   * Squircles use CSS `corner-shape`. Browsers without it draw the same
   * radius as a circular arc. True circles and pills stay circular.
   *
   * By default a kit whose control radius is under 4px uses `squircle`,
   * and every other kit uses `round`.
   */
  corners: Corners;
  /**
   * How controls sit on the surface.
   * - `flat`: no depth. Fill, edge and colour carry every state.
   * - `pop`: raised. A highlight above, a shade below and a contact shadow;
   *   a pressed control sinks.
   * - `inset`: controls sit in wells and sink deeper when pressed. Use
   *   sparingly for recessed panels. Prefer `pop` when adding depth.
   */
  relief: Relief;
  /**
   * How much a control gives under the pointer.
   * - `none`: colour alone answers a press. The default in every kit.
   * - `subtle`: each edge draws in a quarter of a pixel. Safari can only
   *   draw it unevenly, to the nearest device pixel.
   * - `firm`: each edge draws in a pixel.
   * - `exaggerated`: each edge draws in 2.5 px, a clearly visible squeeze for
   *   playful or touch-first products.
   */
  press: Press;
  /**
   * How a busy indicator is drawn when a component does not say: `ring` (the
   * default), `dots` or `slashes`. Present only when set.
   */
  spinner?: SpinnerStyle;
  /** Assistant hue as a hex colour, or 'accent' to share the brand hue. Web only. */
  agent?: string;
  /** Radii set by hand, in px, where the scale that follows the control radius does not suit. */
  radii?: Partial<RadiusSteps>;
  /** Control heights set by hand, in px. They are final: density does not scale them. */
  controlHeights?: Partial<ControlHeights>;
  /** Durations set by hand, in ms. They are final: `motion.speed` does not scale them. */
  durations?: Partial<Durations>;
  /** Stacking levels: see `KitOptions.layerBase` and `KitOptions.layers`. */
  layers?: Partial<Layers>;
}

/** The radius steps of a kit, in px, and what each one rounds. */
export interface RadiusSteps {
  /** Small parts inside a control: a checkbox, a tag's close button. */
  small: number;
  /** Blocks the size of a control. Follows the control radius unless set. */
  medium: number;
  /** Menus, popovers and lists that float. */
  large: number;
  /** Dialogs and sheets. */
  xl: number;
  /** Cards, tables and grouped lists. */
  group: number;
}

/** The three control heights, in px. */
export interface ControlHeights {
  small: number;
  regular: number;
  large: number;
}

/** The three durations, in ms. */
export interface Durations {
  /** State changes and exits. */
  short: number;
  /** Entrances. */
  medium: number;
  /** Page reveals. */
  long: number;
}

/** The `z-index` of each level that stacks. */
export interface Layers {
  /** Sticky table heads and section headers. */
  sticky: number;
  /** The site header. */
  header: number;
  /** A scroll progress bar. */
  progress: number;
  /** Popovers, menus, tooltips and dialogs: one level, stacked by document order. */
  overlay: number;
  toast: number;
}

/** Where each level sits when a kit says nothing. */
export const DEFAULT_LAYERS: Layers = { sticky: 10, header: 20, progress: 30, overlay: 1000, toast: 1100 };

export type Corners = 'round' | 'squircle' | number;
export type Relief = 'inset' | 'flat' | 'pop';
export type Press = 'none' | 'subtle' | 'firm' | 'exaggerated';
/**
 * The drawing of a busy indicator.
 * - `ring`: an arc turning smoothly round a circle. The default.
 * - `dots`: eight dots, the brightest stepping round one dot at a time.
 * - `slashes`: three forward-leaning bars, `///`, with emphasis passing
 *   from the first to the last.
 */
export type SpinnerStyle = 'ring' | 'dots' | 'slashes';

/**
 * A kit: Aluminium's `DesignKit` parameters plus the web's. One of these
 * fully determines how everything looks and moves.
 */
export interface AbleKit extends CoreKit {
  language: Language;
  purpose: Purpose;
  web: WebKit;
}

export interface KitOptions extends Omit<KitInput, 'radius' | 'controlHeight' | 'motion'>, ControlOptions {
  /**
   * The corner radius of a control, in px: the rest of the scale follows it.
   * `0` is square, `'pill'` rounds controls fully.
   *
   * Pass an object to name the steps that should not follow it:
   * `{ control: 6, large: 8, xl: 12 }` is 6 px controls, 8 px menus and 12 px
   * dialogs. Steps you leave out still follow the control. Aluminium's
   * `{ base, style }` is accepted too; native apps read only those.
   */
  radius?: number | 'pill' | (NonNullable<KitInput['radius']> & Partial<RadiusSteps> & { control?: number });
  /**
   * The height of a regular control in px, before density; small and large
   * follow it. Pass an object to set final heights yourself, such as
   * `{ small: 28, regular: 36 }`: density does not scale those.
   */
  controlHeight?: number | Partial<ControlHeights>;
  /**
   * `speed` scales every duration and `easing` is the standard curve.
   * `short`, `medium` and `long` set a duration in ms outright, whatever the speed.
   */
  motion?: KitInput['motion'] & Partial<Durations>;
  /**
   * Adds this to every stacking level, to lift the whole system above an
   * app's own ladder. Defaults to `0`.
   */
  layerBase?: number;
  /**
   * Sets stacking levels outright, whatever `layerBase` is, to place them
   * inside an app's own ladder: `{ overlay: 50, toast: 60 }`.
   */
  layers?: Partial<Layers>;
  /** A static page pattern. Omit for a flat ground. */
  texture?: Texture['kind'] | Texture;
  /** Shorthand for `web.corners`. */
  corners?: Corners;
  /** Shorthand for `web.relief`. */
  relief?: Relief;
  /** Shorthand for `web.typeface`. Defaults to system fonts. */
  typeface?: Typeface;
  /** Shorthand for `web.press`. */
  press?: Press;
  /** Shorthand for `web.spinner`. */
  spinner?: SpinnerStyle;
  /** Assistant hue as a hex colour, or 'accent' to share the brand hue. Web only. */
  agent?: string;
  /** Square and technical, or rounded and friendly. Defaults to `friendly`. */
  language?: Language;
  /** Marketing site, product interface, or machine panel. Defaults to `product`. */
  purpose?: Purpose;
  web?: Partial<Omit<WebKit, 'fonts' | 'display' | 'requestedTooltipDelay'>> & {
    fonts?: Partial<WebKit['fonts']>;
    display?: Partial<WebKit['display']>;
  };
}

/** The house accent, brand teal T1: a blue-green that is never mistaken for a status colour. */
export const ABLE_TEAL = '#0E7EA6';

/** The house accent before 0.4. Pass it as `accent` to keep the old blue. */
export const ABLE_BLUE = '#2456E6';

const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const DISPLAY = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI Variable Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", "Roboto Mono", Menlo, Consolas, monospace';

type Preset<K extends keyof WebKit> = KitInput & { web: Pick<WebKit, K> };

/** What the language dial sets: shape, line, depth and the feel of motion. */
const LANGUAGE: Record<Language, Preset<'labelStyle' | 'emphasis'>> = {
  technical: {
    neutral: { hue: 255, chroma: 0.006, contrast: 0.8 },
    radius: { base: 2, style: 'sharp' },
    elevation: 'flat',
    stroke: { width: 1, contrast: 0.85 },
    motion: { speed: 1.25, easing: { cubicBezier: [0.2, 0, 0, 1] } },
    focusRing: { width: 2, offset: 1, color: null, style: 'outline' },
    typeScale: { emphasis: 600 },
    web: {
      labelStyle: 'technical',
      emphasis: 'crisp',
    },
  },
  friendly: {
    neutral: { hue: 260, chroma: 0.01, contrast: 0.5 },
    radius: { base: 10, style: 'rounded' },
    elevation: 'shadow',
    stroke: { width: 1, contrast: 0.4 },
    motion: { speed: 1, easing: { cubicBezier: [0.2, 0, 0, 1] } },
    focusRing: { width: 3, offset: 2, color: null, style: 'outline' },
    typeScale: { emphasis: 600 },
    web: {
      labelStyle: 'plain',
      emphasis: 'spring',
    },
  },
};

/** What the purpose dial sets: scale, density, targets and how much moves. */
const PURPOSE: Record<Purpose, Record<Language, Preset<'expression' | 'pointer' | 'scheme' | 'display'>>> = {
  marketing: {
    technical: {
      density: 'comfortable',
      typeScale: { base: 16, ratio: 1.25 },
      controlHeight: 40,
      web: { expression: 'expressive', pointer: 'fine', scheme: 'auto', display: { scale: 1, weight: 600, tracking: -0.035 } },
    },
    friendly: {
      density: 'comfortable',
      radius: { base: 12, style: 'rounded' },
      typeScale: { base: 17, ratio: 1.25 },
      controlHeight: 40,
      web: { expression: 'expressive', pointer: 'fine', scheme: 'auto', display: { scale: 1, weight: 700, tracking: -0.03 } },
    },
  },
  product: {
    technical: {
      density: 'compact',
      typeScale: { base: 13, ratio: 1.2 },
      controlHeight: 30,
      web: { expression: 'functional', pointer: 'fine', scheme: 'auto', display: { scale: 0.7, weight: 600, tracking: -0.03 } },
    },
    friendly: {
      density: 'regular',
      typeScale: { base: 15, ratio: 1.2 },
      controlHeight: 36,
      web: { expression: 'functional', pointer: 'fine', scheme: 'auto', display: { scale: 0.7, weight: 700, tracking: -0.025 } },
    },
  },
  machine: {
    technical: {
      density: 'regular',
      typeScale: { base: 15, ratio: 1.2 },
      controlHeight: 48,
      contrast: 'high',
      motion: { speed: 2, easing: { cubicBezier: [0.2, 0, 0, 1] } },
      web: { expression: 'still', pointer: 'coarse', scheme: 'dark', display: { scale: 0.7, weight: 600, tracking: -0.02 } },
    },
    friendly: {
      density: 'comfortable',
      radius: { base: 14, style: 'rounded' },
      elevation: 'tinted',
      typeScale: { base: 16, ratio: 1.2 },
      controlHeight: 48,
      stroke: { width: 1, contrast: 0.8 },
      motion: { speed: 2, easing: { cubicBezier: [0.2, 0, 0, 1] } },
      web: { expression: 'still', pointer: 'coarse', scheme: 'auto', display: { scale: 0.7, weight: 700, tracking: -0.02 } },
    },
  },
};

/** The entries of `values` that are usable numbers of at least `min`, or nothing at all. */
function steps<K extends string>(values: Partial<Record<K, number>>, min = 0): Partial<Record<K, number>> | undefined {
  const entries = Object.entries(values).filter((entry): entry is [K, number] => Number.isFinite(entry[1]) && (entry[1] as number) >= min);
  return entries.length > 0 ? (Object.fromEntries(entries) as Partial<Record<K, number>>) : undefined;
}

function title(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Builds a kit from the two dials, then applies any parameter you set
 * yourself. Every parameter has a considered default, so
 * `createKit({ language: 'technical', purpose: 'machine' })` is complete.
 */
export function createKit(options: KitOptions = {}): AbleKit {
  const { language = 'friendly', purpose = 'product', web: webOverride, radius, corners, relief, press, spinner, agent, controlHeight, motion, layerBase = 0, layers, ...overrides } = options;
  const lang = LANGUAGE[language];
  const purp = PURPOSE[purpose][language];
  const { control, small, medium, large, xl, group, ...coreRadius } = typeof radius === 'object' ? radius : {};
  const radiusOverride: KitInput['radius'] =
    radius === 'pill' ? { style: 'pill' }
    : typeof radius === 'number' ? { base: Math.max(0, radius), style: radius <= 3 ? 'sharp' : 'rounded' }
    : control != null ? { base: Math.max(0, control), style: control > 0 ? 'rounded' : 'sharp', ...coreRadius }
    : coreRadius;
  const { short, medium: mid, long, ...coreMotion } = motion ?? {};
  const heights = steps<keyof ControlHeights>({ ...webOverride?.controlHeights, ...(typeof controlHeight === 'object' ? controlHeight : {}) }, 1);

  const core = defineKit({
    name: overrides.name ?? `${title(language)} ${title(purpose)}`,
    accent: overrides.accent ?? ABLE_TEAL,
    neutral: { ...lang.neutral, ...purp.neutral, ...overrides.neutral },
    status: { ...overrides.status },
    radius: { ...lang.radius, ...purp.radius, ...radiusOverride },
    density: overrides.density ?? purp.density ?? 'regular',
    typeScale: { ...lang.typeScale, ...purp.typeScale, ...overrides.typeScale },
    controlHeight: typeof controlHeight === 'number' ? controlHeight : purp.controlHeight,
    fitHitTarget: overrides.fitHitTarget ?? false,
    elevation: overrides.elevation ?? purp.elevation ?? lang.elevation,
    stroke: { ...lang.stroke, ...purp.stroke, ...overrides.stroke },
    motion: { ...lang.motion, ...purp.motion, ...coreMotion },
    focusRing: { ...lang.focusRing, ...purp.focusRing, ...overrides.focusRing },
    contrast: overrides.contrast ?? purp.contrast ?? 'system',
  });

  // A height set by hand is after density, and Aluminium's is before it: divide,
  // so a native app built from this kit has controls of the same height.
  if (heights?.regular) core.controlHeight = heights.regular / densityFactor(core);

  const typeface = options.typeface ?? webOverride?.typeface;
  const face = prefix(typeface);
  const web: WebKit = {
    fonts: { sans: face + SANS, mono: MONO, display: face + DISPLAY, ...webOverride?.fonts },
    display: { ...purp.web.display, ...webOverride?.display },
    labelStyle: webOverride?.labelStyle ?? lang.web.labelStyle,
    expression: webOverride?.expression ?? purp.web.expression,
    pointer: webOverride?.pointer ?? purp.web.pointer,
    emphasis: webOverride?.emphasis ?? lang.web.emphasis,
    scheme: webOverride?.scheme ?? purp.web.scheme,
    // Corners under 4px are squircles unless a kit says otherwise: at that
    // size an arc's abrupt start shows as a notch, and a squircle does not.
    // Larger corners stay arcs.
    corners: corners ?? webOverride?.corners ?? (core.radius.style === 'rounded' && core.radius.base > 0 && core.radius.base < 4 ? 'squircle' : 'round'),
    // Flat is the default everywhere. Depth is a choice: prefer `pop`, and
    // keep `inset` for the few places that should read as cut into a panel.
    relief: relief ?? webOverride?.relief ?? 'flat',
    // Colour answers a press unless a kit asks for more; any level set
    // explicitly applies in every kit.
    press: press ?? webOverride?.press ?? 'none',
  };
  if (face) {
    web.typeface = typeface;
    if (!webOverride?.fonts?.display) web.display.tracking = webOverride?.display?.tracking ?? 0;
  }
  const agentHue = agent ?? webOverride?.agent;
  if (agentHue !== undefined) web.agent = agentHue;
  const spinnerStyle = spinner ?? webOverride?.spinner;
  if (spinnerStyle) web.spinner = spinnerStyle;
  // Parameters most kits leave alone: present only when set, so they cost a
  // kit nothing and its identity does not change.
  const radii = steps<keyof RadiusSteps>({ ...webOverride?.radii, ...steps({ small, medium, large, xl, group }) });
  const durations = steps<keyof Durations>({ ...webOverride?.durations, ...steps({ short, medium: mid, long }) });
  const lifted = layerBase ? Object.fromEntries(Object.entries(DEFAULT_LAYERS).map(([name, z]) => [name, z + layerBase])) : {};
  const levels = steps<keyof Layers>({ ...lifted, ...webOverride?.layers, ...layers }, -Infinity);
  const text = options.controlText?.small ?? webOverride?.controlText?.small;
  const row = options.rowHeight ?? webOverride?.rowHeight;
  const ink = options.iconInk ?? webOverride?.iconInk;
  const track = options.toggleTrack ?? webOverride?.toggleTrack;
  const highlight = options.highlight ?? webOverride?.highlight;
  const delay = options.tooltipDelay ?? webOverride?.tooltipDelay;
  if (text) web.controlText = { small: text };
  if (row !== undefined && Number.isFinite(row)) web.rowHeight = row;
  if (ink) web.iconInk = ink;
  if (track && Number.isFinite(track.width) && Number.isFinite(track.height)) web.toggleTrack = { ...track };
  if (highlight) web.highlight = highlight;
  if (delay !== undefined && Number.isFinite(delay)) {
    web.tooltipDelay = Math.min(2000, Math.max(0, delay));
    if (delay !== web.tooltipDelay) web.requestedTooltipDelay = delay;
  }
  if (radii) web.radii = radii;
  if (heights) web.controlHeights = heights;
  if (durations) web.durations = durations;
  if (levels) web.layers = levels;

  const pattern = options.texture === undefined ? webOverride?.texture : options.texture;
  if (pattern !== undefined) {
    if (pattern === null) throw new RangeError('Expected a texture kind or options');
    const choice = typeof pattern === 'string' ? { kind: pattern } : pattern;
    const auto = purpose !== 'marketing' ? 'dots' : language === 'technical' ? 'grid' : 'grain';
    const kind = choice.kind === 'auto' ? auto : choice.kind;
    const { scale = 'regular', intensity = 'subtle', page = true } = choice;
    web.texture = { kind, scale, intensity, page };
    validateTexture(web.texture);
  }
  const canvas = normalizeCanvas(options.canvas);
  return { ...core, language, purpose, web, ...(canvas && { canvas }) };
}

/** Colour seeds for a host theme. Use null to restore a status or focus colour. */
export interface KitColors {
  /** Replaces the entire canvas. Omitted schemes return to the kit ramp. Pass null to clear both. */
  canvas?: Canvas | null;
  accent?: HexColor;
  status?: Partial<StatusColors>;
  neutral?: Partial<Neutral>;
  focusRing?: HexColor | null;
  /** A hex colour or 'accent' to follow the new accent. */
  agent?: string;
}

function seedHex(name: string, value: HexColor, current: HexColor | null | undefined): HexColor {
  let hex: HexColor;
  try {
    hex = normalizeHex(value);
  } catch {
    throw new RangeError(`Expected #RRGGBB or #RRGGBBAA for ${name}`);
  }
  // A host's JSON kit may itself use lower case or an explicit opaque alpha.
  if (!current || current === hex) return hex;
  const previous = tryParseHex(current);
  return previous && formatHex(previous) === hex ? current : hex;
}

/**
 * A kit with other colour seeds. Everything derived from them is solved again.
 * Accepts a kit loaded from JSON. Returns the original kit if nothing changed.
 */
export function recolorKit(kit: AbleKit, colors: KitColors): AbleKit {
  validateTexture(kit.web.texture);
  const { status, neutral } = colors;
  const focusRing = colors.focusRing == null ? colors.focusRing : seedHex('focusRing', colors.focusRing, kit.focusRing.color);
  const agent = colors.agent === undefined || colors.agent === 'accent' ? colors.agent : seedHex('agent', colors.agent, kit.web.agent);
  const next = { ...kit };
  if (colors.canvas !== undefined) {
    const canvas = normalizeCanvas(colors.canvas);
    if (JSON.stringify(canvas) !== JSON.stringify(kit.canvas)) {
      delete next.canvas;
      if (canvas) next.canvas = canvas;
    }
  }
  if (colors.accent !== undefined) next.accent = seedHex('accent', colors.accent, kit.accent);
  if (focusRing !== undefined && focusRing !== kit.focusRing.color) next.focusRing = { ...kit.focusRing, color: focusRing };
  if (agent !== undefined && agent !== kit.web.agent) next.web = { ...kit.web, agent };
  for (const name of ['danger', 'warning', 'success', 'info'] as const) {
    const seed = status?.[name];
    const value = seed == null ? seed : seedHex(name, seed, kit.status[name]);
    if (value !== undefined && value !== kit.status[name]) next.status = { ...next.status, [name]: value };
  }
  for (const name of ['hue', 'chroma', 'contrast'] as const) {
    const value = neutral?.[name];
    if (value !== undefined && value !== kit.neutral[name]) next.neutral = { ...next.neutral, [name]: value };
  }
  return next.canvas === kit.canvas && next.accent === kit.accent && next.status === kit.status && next.neutral === kit.neutral &&
    next.focusRing === kit.focusRing && next.web === kit.web ? kit : next;
}

/** Wraps an Aluminium kit (a built-in, or one loaded from TOML) with web defaults. */
export function fromCoreKit(core: CoreKit, options: Pick<KitOptions, 'language' | 'purpose' | 'web'> = {}): AbleKit {
  const language = options.language ?? (core.radius.style === 'sharp' || core.radius.base <= 3 ? 'technical' : 'friendly');
  const purpose = options.purpose ?? 'product';
  const base = createKit({ language, purpose, web: options.web });
  const { canvas, ...rest } = core;
  return { ...rest, language, purpose, web: base.web, ...(canvas && { canvas }) };
}

export const LANGUAGES = ['technical', 'friendly'] as const satisfies readonly Language[];
export const PURPOSES = ['marketing', 'product', 'machine'] as const satisfies readonly Purpose[];

let house: AbleKit | undefined;
/** Providers can defer the house kit until a caller actually omits the kit. */
export const getDefaultKit = () => house ??= createKit();

/** The house kit: friendly, for products. What you get with no configuration. */
export const defaultKit: AbleKit = /* @__PURE__ */ getDefaultKit();

/** The six kits the two dials produce, keyed `language-purpose`. */
export const kits = /* @__PURE__ */ makePresets();

function makePresets() {
  const presets = {} as Record<`${Language}-${Purpose}`, AbleKit>;
  for (const language of LANGUAGES) {
    for (const purpose of PURPOSES) {
      let kit: AbleKit | undefined;
      Object.defineProperty(presets, `${language}-${purpose}`, {
        enumerable: true,
        configurable: true,
        get: () => kit ??= createKit({ language, purpose }),
        set: (value: AbleKit) => { kit = value; },
      });
    }
  }
  return presets;
}
