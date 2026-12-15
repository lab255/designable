/**
 * Test support: the goldens printed by Aluminium's own build
 * (`native/kit-golden`, saved as `__golden__/kits.json`). Not exported from
 * the package; imported by the tests only.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import type { AluminiumKit } from '../aluminium';
import { fromAluminiumKit } from '../aluminium';
import type {
  ColorTokenName,
  ElevationLevelName,
  LayoutMetrics,
  Motion,
  TextRoleName,
  ThemeMetrics,
  TypeStyle,
} from '../build';
import type { ContrastIssue } from '../contrast';
import type { BuiltinKitName, Contrast, CoreKit } from '../kit';
import { aluminium, defaultKit, fluent, graphite, paper, sorbet } from '../kit';

export interface GoldenColor {
  light: string;
  dark: string;
  highLight: string;
  highDark: string;
}

export interface GoldenLevel {
  shadow: {
    color: { light: string; dark: string };
    offsetX: number;
    offsetY: number;
    blur: number;
  } | null;
  background: { light: string; dark: string } | null;
  backgroundToken: ColorTokenName | null;
}

export interface GoldenTheme {
  name: string;
  contrast: Contrast;
  colors: Record<ColorTokenName, GoldenColor>;
  highContrastTokens: ColorTokenName[];
  typeScale: Record<TextRoleName, TypeStyle>;
  relativeToPlatformBody: boolean;
  metrics: ThemeMetrics;
  layout: LayoutMetrics;
  elevation: Record<ElevationLevelName, GoldenLevel>;
  motion: Motion;
  windowBackgroundToken: ColorTokenName | null;
}

export interface GoldenHitTarget {
  controlHeight: number;
  minimum: number;
}

export interface GoldenKit {
  /** File stem for the TOML check; a built-in's id is its kit name. */
  id: string;
  builtin: boolean;
  /** The kit as Aluminium's serde writes it. */
  kit: AluminiumKit;
  /** `DesignKit::to_toml()`. */
  toml: string;
  /** `build_for(Platform::MacOS)`. */
  theme: GoldenTheme;
  /** `validate_for(Platform::MacOS)`. */
  warnings: {
    parameters: { name: string; value: number; used: number }[];
    hitTarget: GoldenHitTarget | null;
    contrast: Omit<ContrastIssue, 'class'>[];
  };
  otherPlatforms: Record<
    'windows' | 'linux',
    { metrics: ThemeMetrics; layout: LayoutMetrics; hitTarget: GoldenHitTarget | null }
  >;
}

export interface Golden {
  platform: 'macos';
  colorTokens: ColorTokenName[];
  textRoles: TextRoleName[];
  kits: GoldenKit[];
}

export function loadGolden(): Golden {
  const path = fileURLToPath(new URL('./kits.json', import.meta.url));
  return JSON.parse(readFileSync(path, 'utf8')) as Golden;
}

const BUILTINS: Record<BuiltinKitName | 'default', () => CoreKit> = {
  aluminium,
  graphite,
  sorbet,
  paper,
  fluent,
  default: () => defaultKit('Custom'),
};

/**
 * The TypeScript kit for a golden entry: this package's own built-in for a
 * built-in (so the built-in definitions themselves are under test), else
 * the golden's kit definition read through `fromAluminiumKit`.
 */
export function kitFor(entry: GoldenKit): CoreKit {
  if (entry.builtin) {
    const make = BUILTINS[entry.id as BuiltinKitName | 'default'];
    if (make === undefined) throw new Error(`no TypeScript built-in for golden kit ${entry.id}`);
    return make();
  }
  return fromAluminiumKit(entry.kit);
}
