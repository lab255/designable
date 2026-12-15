import { describe, expect, it } from 'vitest';

import type { ColorTokenName, ResolvedTheme } from './build';
import {
  COLOR_TOKENS,
  ELEVATION_LEVELS,
  SYSTEM_ACCENT_FALLBACK,
  TEXT_ROLES,
  buildTheme,
  densityFactor,
  resolveColors,
  validateKit,
} from './build';
import type { GoldenKit } from './__golden__/load';
import { kitFor, loadGolden } from './__golden__/load';
import { defineKit } from './kit';

const golden = loadGolden();

/**
 * The tokens Aluminium backs with platform system colours under
 * `Accent::System` (or fixes to white). The web derives them from
 * `SYSTEM_ACCENT_FALLBACK` instead, so they are the one documented
 * divergence and are not compared for a system-accent kit.
 */
const SYSTEM_BACKED: readonly ColorTokenName[] = [
  'accent',
  'onAccent',
  'link',
  'accentText',
  'selectedBackground',
  'selectedLabel',
  'focusRing',
];

const FLOAT_TOLERANCE = 1e-4;

/** Every difference between `actual` and `expected`: strings exact, numbers within 1e-4. */
function differences(actual: unknown, expected: unknown, path: string, out: string[]): string[] {
  if (typeof expected === 'number') {
    if (typeof actual !== 'number' || !(Math.abs(actual - expected) <= FLOAT_TOLERANCE)) {
      out.push(`${path}: ${String(actual)} != ${String(expected)}`);
    }
  } else if (expected === null || typeof expected !== 'object') {
    if (actual !== expected) out.push(`${path}: ${String(actual)} != ${String(expected)}`);
  } else if (actual === null || typeof actual !== 'object') {
    out.push(`${path}: ${String(actual)} is not an object`);
  } else {
    const a = actual as Record<string, unknown>;
    const e = expected as Record<string, unknown>;
    const keys = new Set([...Object.keys(a), ...Object.keys(e)]);
    for (const key of keys) {
      if (!(key in e)) out.push(`${path}.${key}: unexpected`);
      else if (!(key in a)) out.push(`${path}.${key}: missing`);
      else differences(a[key], e[key], `${path}.${key}`, out);
    }
  }
  return out;
}

function isSystem(entry: GoldenKit): boolean {
  return entry.kit.accent === 'system';
}

describe('token names', () => {
  it('COLOR_TOKENS is ColorToken::ALL in declaration order', () => {
    expect([...COLOR_TOKENS]).toEqual(golden.colorTokens);
  });

  it('TEXT_ROLES is TextRole::ALL', () => {
    expect([...TEXT_ROLES]).toEqual(golden.textRoles);
  });
});

describe('golden coverage', () => {
  it('covers every built-in and at least 12 other kits', () => {
    const builtins = golden.kits.filter((k) => k.builtin).map((k) => k.id);
    expect(builtins).toEqual(['aluminium', 'graphite', 'sorbet', 'paper', 'fluent', 'default']);
    expect(golden.kits.filter((k) => !k.builtin).length).toBeGreaterThanOrEqual(12);
  });
});

describe.each(golden.kits.map((k) => [k.id, k] as const))('kit %s', (_id, entry) => {
  const kit = kitFor(entry);
  const theme = buildTheme(kit, 'macos');
  const expected = entry.theme;
  const skip = new Set<ColorTokenName>(isSystem(entry) ? SYSTEM_BACKED : []);

  it('reproduces every colour token: light and dark, standard and high contrast', () => {
    const light = resolveColors(theme, 'light', false);
    const dark = resolveColors(theme, 'dark', false);
    const highLight = resolveColors(theme, 'light', true);
    const highDark = resolveColors(theme, 'dark', true);
    const diffs: string[] = [];
    for (const token of COLOR_TOKENS) {
      if (skip.has(token)) continue;
      const want = expected.colors[token];
      const got = {
        light: light[token],
        dark: dark[token],
        highLight: highLight[token],
        highDark: highDark[token],
      };
      for (const key of ['light', 'dark', 'highLight', 'highDark'] as const) {
        if (got[key] !== want[key]) diffs.push(`${token}.${key}: ${got[key]} != ${want[key]}`);
      }
    }
    expect(diffs).toEqual([]);
  });

  it('has the same sparse high-contrast overrides', () => {
    const got = COLOR_TOKENS.filter((t) => theme.highContrast[t] !== undefined && !skip.has(t));
    const want = expected.highContrastTokens.filter((t) => !skip.has(t));
    expect(got).toEqual(want);
  });

  it('reproduces the type scale', () => {
    expect(differences(theme.typeScale, expected.typeScale, 'typeScale', [])).toEqual([]);
    expect(theme.typeRelativeToPlatformBody).toBe(expected.relativeToPlatformBody);
  });

  it('reproduces metrics and layout', () => {
    expect(differences(theme.metrics, expected.metrics, 'metrics', [])).toEqual([]);
    expect(differences(theme.layout, expected.layout, 'layout', [])).toEqual([]);
  });

  it('reproduces elevation and motion', () => {
    expect(differences(theme.elevation, expected.elevation, 'elevation', [])).toEqual([]);
    expect(Object.keys(theme.elevation)).toEqual([...ELEVATION_LEVELS]);
    expect(differences(theme.motion, expected.motion, 'motion', [])).toEqual([]);
  });

  it('carries the name and contrast mode', () => {
    expect(theme.name).toBe(expected.name);
    expect(theme.contrast).toBe(expected.contrast);
    expect(theme.accentIsSystem).toBe(isSystem(entry));
  });

  it.each(['windows', 'linux'] as const)('reproduces metrics and layout on %s', (platform) => {
    const other = buildTheme(kit, platform);
    const want = entry.otherPlatforms[platform];
    expect(differences(other.metrics, want.metrics, 'metrics', [])).toEqual([]);
    expect(differences(other.layout, want.layout, 'layout', [])).toEqual([]);
    // Colours do not depend on the platform.
    expect(other.colors).toEqual(theme.colors);
    expect(other.highContrast).toEqual(theme.highContrast);
    const hit = validateKit(kit, platform).find((w) => w.kind === 'hitTarget') ?? null;
    const gotHit =
      hit === null ? null : { controlHeight: hit.controlHeight, minimum: hit.minimum };
    expect(gotHit).toEqual(want.hitTarget);
  });

  it('reports the same warnings as DesignKit::validate_for', () => {
    const warnings = validateKit(kit, 'macos');
    const parameters = warnings
      .filter((w) => w.kind === 'parameter')
      .map(({ name, value, used }) => ({ name, value, used }));
    expect(differences(parameters, entry.warnings.parameters, 'parameters', [])).toEqual([]);
    const hit = warnings.find((w) => w.kind === 'hitTarget') ?? null;
    expect(
      hit === null ? null : { controlHeight: hit.controlHeight, minimum: hit.minimum },
    ).toEqual(entry.warnings.hitTarget);
    if (!isSystem(entry)) {
      const contrast = warnings
        .filter((w) => w.kind === 'contrast')
        .map(({ foreground, background, appearance, highContrast, ratio, minimum }) => ({
          foreground,
          background,
          appearance,
          highContrast,
          ratio,
          minimum,
        }));
      expect(differences(contrast, entry.warnings.contrast, 'contrast', [])).toEqual([]);
    }
  });
});

describe('buildTheme', () => {
  it('defaults to macOS', () => {
    const kit = defineKit({ name: 'x' });
    expect(buildTheme(kit)).toEqual(buildTheme(kit, 'macos'));
    expect(buildTheme(kit).platform).toBe('macos');
  });

  it('does not mutate the kit', () => {
    const kit = defineKit({ fitHitTarget: true, controlHeight: 4, density: 9 });
    const before = JSON.stringify(kit);
    buildTheme(kit, 'linux');
    expect(JSON.stringify(kit)).toBe(before);
  });

  it('fits controls to each platform hit target (Aluminium: 30 / 32 / 34)', () => {
    const kit = kitFor(golden.kits.find((k) => k.id === 'aluminium') as GoldenKit);
    expect(buildTheme(kit, 'macos').metrics.controlHeight.regular).toBe(30);
    expect(buildTheme(kit, 'windows').metrics.controlHeight.regular).toBe(32);
    expect(buildTheme(kit, 'linux').metrics.controlHeight.regular).toBe(34);
    expect(buildTheme(kit, 'linux').layout.minHitTarget).toBe(34);
  });

  it('derives a system accent from the documented fallback seed', () => {
    const system = buildTheme(defineKit({ accent: 'system' }));
    const seeded = buildTheme(defineKit({ accent: SYSTEM_ACCENT_FALLBACK }));
    expect(system.accentIsSystem).toBe(true);
    expect(seeded.accentIsSystem).toBe(false);
    expect(system.colors).toEqual(seeded.colors);
    expect(system.highContrast).toEqual(seeded.highContrast);
    expect(buildTheme(defineKit({ accent: ' SYSTEM ' })).colors).toEqual(system.colors);
  });

  it('never throws on non-finite numbers, and reports them', () => {
    const kit = defineKit({
      neutral: { hue: Number.NaN, chroma: Number.POSITIVE_INFINITY, contrast: Number.NaN },
      radius: { base: Number.NaN },
      density: Number.NaN,
      typeScale: { base: Number.NaN, ratio: Number.NEGATIVE_INFINITY, regular: Number.NaN },
      controlHeight: Number.NaN,
      stroke: { width: Number.NaN, contrast: Number.NaN },
      motion: { speed: Number.NaN, easing: { cubicBezier: [0, Number.NaN, 0, 1] } },
      focusRing: { width: Number.NaN, offset: Number.NaN },
    });
    const theme = buildTheme(kit);
    const fallback = buildTheme(defineKit({ typeScale: { regular: 1 } }));
    expect({ ...theme, typeScale: null }).toEqual({ ...fallback, typeScale: null });
    expect(theme.typeScale.body).toEqual({ ...fallback.typeScale.body, weight: 1 });
    expect(densityFactor(kit)).toBe(1);
    const names = validateKit(kit)
      .filter((w) => w.kind === 'parameter')
      .map((w) => w.name);
    expect(names).toEqual([
      'neutral.hue',
      'density',
      'motion.easing',
      'type_scale.regular',
      'neutral.chroma',
      'neutral.contrast',
      'radius.base',
      'type_scale.base',
      'type_scale.ratio',
      'control_height',
      'stroke.width',
      'stroke.contrast',
      'motion.speed',
      'focus_ring.width',
      'focus_ring.offset',
    ]);
  });

  it('rejects a colour that is not hex', () => {
    expect(() => buildTheme(defineKit({ accent: 'blue' }))).toThrow(/expected "#RRGGBB"/);
    expect(() => buildTheme(defineKit({ status: { danger: '#12345' } }))).toThrow();
  });

  it('every in-range seeded golden kit passes the contrast assertion', () => {
    for (const entry of golden.kits) {
      if (isSystem(entry)) continue;
      const issues = validateKit(kitFor(entry)).filter((w) => w.kind === 'contrast');
      expect(issues.length, entry.id).toBe(entry.warnings.contrast.length);
    }
  });

  it('returns plain JSON data', () => {
    const theme: ResolvedTheme = buildTheme(kitFor(golden.kits[0] as GoldenKit));
    expect(JSON.parse(JSON.stringify(theme))).toEqual(theme);
  });
});
