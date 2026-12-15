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
}

export type Corners = 'round' | 'squircle' | number;
export type Relief = 'inset' | 'flat' | 'pop';

/**
 * A kit: Aluminium's `DesignKit` parameters plus the web's. One of these
 * fully determines how everything looks and moves.
 */
export interface AbleKit extends CoreKit {
  language: Language;
  purpose: Purpose;
  web: WebKit;
}

export interface KitOptions extends Omit<KitInput, 'radius'> {
  /**
   * The corner radius of a control, in px: the rest of the scale follows it.
   * `0` is square, `'pill'` rounds controls fully. Pass an object to set
   * Aluminium's `{ base, style }` directly.
   */
  radius?: number | 'pill' | KitInput['radius'];
  /** Shorthand for `web.corners`. */
  corners?: Corners;
  /** Shorthand for `web.relief`. */
  relief?: Relief;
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

function title(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/**
 * Builds a kit from the two dials, then applies any parameter you set
 * yourself. Every parameter has a considered default, so
 * `createKit({ language: 'technical', purpose: 'machine' })` is complete.
 */
export function createKit(options: KitOptions = {}): AbleKit {
  const { language = 'friendly', purpose = 'product', web: webOverride, radius, corners, relief, ...overrides } = options;
  const lang = LANGUAGE[language];
  const purp = PURPOSE[purpose][language];
  const radiusOverride: KitInput['radius'] =
    radius === 'pill' ? { style: 'pill' }
    : typeof radius === 'number' ? { base: Math.max(0, radius), style: radius <= 3 ? 'sharp' : 'rounded' }
    : radius;

  const core = defineKit({
    name: overrides.name ?? `${title(language)} ${title(purpose)}`,
    accent: overrides.accent ?? ABLE_BLUE,
    neutral: { ...lang.neutral, ...purp.neutral, ...overrides.neutral },
    status: { ...overrides.status },
    radius: { ...lang.radius, ...purp.radius, ...radiusOverride },
    density: overrides.density ?? purp.density ?? 'regular',
    typeScale: { ...lang.typeScale, ...purp.typeScale, ...overrides.typeScale },
    controlHeight: overrides.controlHeight ?? purp.controlHeight,
    fitHitTarget: overrides.fitHitTarget ?? false,
    elevation: overrides.elevation ?? purp.elevation ?? lang.elevation,
    stroke: { ...lang.stroke, ...purp.stroke, ...overrides.stroke },
    motion: { ...lang.motion, ...purp.motion, ...overrides.motion },
    focusRing: { ...lang.focusRing, ...purp.focusRing, ...overrides.focusRing },
    contrast: overrides.contrast ?? purp.contrast ?? 'system',
  });

  const web: WebKit = {
    fonts: { sans: SANS, mono: MONO, display: DISPLAY, ...webOverride?.fonts },
    display: { ...purp.web.display, ...webOverride?.display },
    labelStyle: webOverride?.labelStyle ?? lang.web.labelStyle ?? 'plain',
    expression: webOverride?.expression ?? purp.web.expression ?? 'functional',
    pointer: webOverride?.pointer ?? purp.web.pointer ?? 'fine',
    emphasis: webOverride?.emphasis ?? lang.web.emphasis ?? 'spring',
    scheme: webOverride?.scheme ?? purp.web.scheme ?? 'auto',
    corners: corners ?? webOverride?.corners ?? 'round',
    // By default depth follows elevation: a kit with shadows raises its controls.
    relief: relief ?? webOverride?.relief ?? (core.elevation === 'shadow' ? 'pop' : 'flat'),
  };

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
