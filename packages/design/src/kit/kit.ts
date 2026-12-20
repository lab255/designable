import { densityFactor } from '../engine/build';
import { defineKit, type CoreKit, type KitInput } from '../engine/kit';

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

/** Parameters that only the web uses. Aluminium ignores them. */
export interface WebKit {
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
   */
  corners: Corners;
  /**
   * How controls sit on the surface.
   * - `flat`: no depth. Fill, edge and colour carry every state.
   * - `pop`: raised. A highlight above, a shade below and a contact shadow;
   *   a pressed control sinks.
   * - `inset`: recessed. Controls are wells cut into the surface; a pressed
   *   control goes deeper.
   */
  relief: Relief;
  /**
   * How much a control gives under the pointer.
   * - `none`: colour alone answers a press. The default for technical kits
   *   and for still (machine) kits.
   * - `subtle`: each edge draws in a quarter of a pixel. The default for
   *   friendly kits that move.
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

export interface KitOptions extends Omit<KitInput, 'radius' | 'controlHeight' | 'motion'> {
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
  /** Shorthand for `web.corners`. */
  corners?: Corners;
  /** Shorthand for `web.relief`. */
  relief?: Relief;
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
  web?: Partial<Omit<WebKit, 'fonts' | 'display'>> & {
    fonts?: Partial<WebKit['fonts']>;
    display?: Partial<WebKit['display']>;
  };
}

/** The house accent: a blue that is never mistaken for a status colour. */
export const ABLE_BLUE = '#2456E6';

const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const DISPLAY = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI Variable Display", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const MONO = 'ui-monospace, "SF Mono", "Cascadia Mono", "JetBrains Mono", "Roboto Mono", Menlo, Consolas, monospace';

type Preset = KitInput & { web: Partial<WebKit> & { display: WebKit['display'] } };

/** What the language dial sets: shape, line, depth and the feel of motion. */
const LANGUAGE: Record<Language, Preset> = {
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
      display: { scale: 1, weight: 600, tracking: -0.035 },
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
      display: { scale: 1, weight: 700, tracking: -0.03 },
    },
  },
};

/** What the purpose dial sets: scale, density, targets and how much moves. */
const PURPOSE: Record<Purpose, Record<Language, Preset>> = {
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
    accent: overrides.accent ?? ABLE_BLUE,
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

  const web: WebKit = {
    fonts: { sans: SANS, mono: MONO, display: DISPLAY, ...webOverride?.fonts },
    display: { ...purp.web.display, ...webOverride?.display },
    labelStyle: webOverride?.labelStyle ?? lang.web.labelStyle ?? 'plain',
    expression: webOverride?.expression ?? purp.web.expression ?? 'functional',
    pointer: webOverride?.pointer ?? purp.web.pointer ?? 'fine',
    emphasis: webOverride?.emphasis ?? lang.web.emphasis ?? 'spring',
    scheme: webOverride?.scheme ?? purp.web.scheme ?? 'auto',
    corners: corners ?? webOverride?.corners ?? 'round',
    // Flat is the default everywhere. Depth is a choice: prefer `pop`, and
    // keep `inset` for the few places that should read as cut into a panel.
    relief: relief ?? webOverride?.relief ?? 'flat',
    // A still kit answers a press with colour unless asked for more; any
    // level set explicitly applies in every kit.
    press: 'none',
  };
  web.press = press ?? webOverride?.press ?? (language === 'friendly' && web.expression !== 'still' ? 'subtle' : 'none');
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
  if (radii) web.radii = radii;
  if (heights) web.controlHeights = heights;
  if (durations) web.durations = durations;
  if (levels) web.layers = levels;

  return { ...core, language, purpose, web };
}

/** Wraps an Aluminium kit (a built-in, or one loaded from TOML) with web defaults. */
export function fromCoreKit(core: CoreKit, options: Pick<KitOptions, 'language' | 'purpose' | 'web'> = {}): AbleKit {
  const language = options.language ?? (core.radius.style === 'sharp' || core.radius.base <= 3 ? 'technical' : 'friendly');
  const purpose = options.purpose ?? 'product';
  const base = createKit({ language, purpose, web: options.web });
  return { ...core, language, purpose, web: base.web };
}

export const LANGUAGES = ['technical', 'friendly'] as const satisfies readonly Language[];
export const PURPOSES = ['marketing', 'product', 'machine'] as const satisfies readonly Purpose[];

/** The house kit: friendly, for products. What you get with no configuration. */
export const defaultKit: AbleKit = createKit();

/** The six kits the two dials produce, keyed `language-purpose`. */
export const kits = Object.fromEntries(
  LANGUAGES.flatMap((language) => PURPOSES.map((purpose) => [`${language}-${purpose}`, createKit({ language, purpose })] as const)),
) as Record<`${Language}-${Purpose}`, AbleKit>;
