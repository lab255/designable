import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, composite, parseHex } from '../engine/color';
import { kitColors } from './colors';
import { toOklch } from '../engine/color';
import { createKit, kits } from '../kit/kit';
import { buildTokens } from './build';

const src = fileURLToPath(new URL('..', import.meta.url));

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return cssFiles(path);
    return name.endsWith('.css') ? [path] : [];
  });
}

const files = cssFiles(src);

describe('token contract', () => {
  it('every token a stylesheet reads is defined by every kit', () => {
    const missing = new Set<string>();
    for (const file of files) {
      const css = readFileSync(file, 'utf8');
      for (const match of css.matchAll(/var\(\s*(--able-[a-z0-9-]+)/g)) {
        const name = match[1]!;
        if (name.startsWith('--able-_')) continue; // private to a component
        for (const kit of Object.values(kits)) {
          if (!(name in buildTokens(kit).vars)) missing.add(`${name} (${relative(src, file)})`);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('stylesheets contain no literal colours', () => {
    const offenders: string[] = [];
    for (const file of files) {
      const css = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const match of css.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch|oklab)\(/g)) {
        offenders.push(`${match[0]} in ${relative(src, file)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('component rules are layered', () => {
    const offenders = files
      .map((file) => [file, readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')] as const)
      // Index files hold only imports (and the layer order); everything else must be layered.
      .filter(([, css]) => css.replace(/@import[^;]+;|@layer[^;{]+;/g, '').trim() !== '')
      .filter(([, css]) => !/@layer able\.[a-z]+\s*\{/.test(css))
      .map(([file]) => file)
      .map((file) => relative(src, file));
    expect(offenders).toEqual([]);
  });

  /** Every innermost rule of a stylesheet as [selector, declarations]. */
  const rules = (file: string) =>
    [...readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{};]+)\{([^{}]*)\}/g)].map(
      ([, selector, body]) => [selector!.trim().replace(/\s+/g, ' '), body!] as const,
    );
  const radii = (body: string) => [...body.matchAll(/border-(?:[a-z]+-){0,2}radius:\s*([^;]+)/g)].map(([, value]) => value!);

  it('true circles and pills stay circular in a squircle kit', () => {
    const offenders: string[] = [];
    for (const file of files) {
      for (const [selector, body] of rules(file)) {
        const values = radii(body);
        const where = `${selector} in ${relative(src, file)}`;
        if (values.some((value) => /50%|--able-radius-(?:full|toggle)\b/.test(value)) && !/corner-shape:\s*round\s*(?:;|$)/.test(body)) {
          offenders.push(`needs corner-shape: round: ${where}`);
        }
        // A control is a pill in a pill kit and follows the kit's corner in any other.
        // `min(control, …)` can never be a pill, so it needs nothing.
        if (
          values.some((value) => /--able-radius-control\b/.test(value) && !value.includes('min(')) &&
          !/corner-shape:\s*var\(--able-control-corner-shape\)/.test(body)
        ) {
          offenders.push(`needs corner-shape: var(--able-control-corner-shape): ${where}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it('only base.css chooses a corner shape', () => {
    const offenders = files
      .filter((file) => !file.endsWith(join('styles', 'base.css')))
      .flatMap((file) =>
        rules(file).flatMap(([selector, body]) =>
          [...body.matchAll(/corner-shape:\s*([^;}]+)/g)]
            .map(([, value]) => value!.trim())
            .filter((value) => !['round', 'var(--able-control-corner-shape)'].includes(value))
            // A layer that takes its parent's radius takes its corner too.
            .filter((value) => !(value === 'inherit' && /border-radius:\s*inherit\s*(?:;|$)/.test(body)))
            .map((value) => `corner-shape: ${value}: ${selector} in ${relative(src, file)}`),
        ),
      );
    expect(offenders).toEqual([]);
  });
});

describe('legibility', () => {
  const light = (value: string) => /light-dark\((#[0-9A-F]+), (#[0-9A-F]+)\)/i.exec(value)?.[1] ?? value;
  const dark = (value: string) => /light-dark\((#[0-9A-F]+), (#[0-9A-F]+)\)/i.exec(value)?.[2] ?? value;

  for (const [name, kit] of Object.entries(kits)) {
    it(`${name}: text reads on what it sits on, in both schemes`, () => {
      const { vars } = buildTokens(kit);
      for (const pick of [light, dark]) {
        const c = (token: string) => parseHex(pick(vars[`--able-color-${token}`]!));
        const window = c('window-background');
        const on = (fg: string, bg: string, min: number) => {
          const ratio = contrastRatio(c(fg), composite(c(bg), window));
          expect(ratio, `${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
        };
        on('label', 'window-background', 4.5);
        on('secondary-label', 'group-background', 4.5);
        on('on-accent', 'accent', 4.5);
        on('on-accent', 'accent-hover', 4.5);
        on('accent-text', 'window-background', 4.5);
        on('on-accent-subtle', 'accent-subtle', 4.5);
        on('inverse-label', 'inverse-background', 4.5);
        for (const status of ['danger', 'warning', 'success', 'info']) {
          on(`${status}-text`, 'window-background', 4.5);
          on(`${status}-text`, `${status}-background`, 4.5);
          on(`on-${status}`, status, 3);
        }
      }
    });
  }
});

describe.each(Object.entries(kits))('assistant, %s', (_, kit) => {
  it('keeps text, marks and glyphs legible on nested surfaces and tints', () => {
    for (const contrast of ['standard', 'more'] as const) {
      const min = contrast === 'more' || kit.contrast === 'high' ? 7 : 4.5;
      const colors = kitColors(kit, { contrast });
      for (const scheme of ['light', 'dark'] as const) {
        const c = (key: string) => parseHex(colors[key]![scheme].hex);
        const surfaces = ['window-background', 'control-background', 'elevated-background', 'group-background',
          'sidebar-background', 'surface-raised', 'surface-overlay', 'surface-dialog'].map(c);
        const nested = surfaces.flatMap(a => surfaces.map(b => composite(a, composite(b, c('window-background')))));
        const tint = nested.map(bg => composite(c('agent-subtle'), bg));
        for (const key of ['agent', 'agent-text', 'agent-edge']) {
          const worst = Math.min(...[...nested, ...tint].map(bg => contrastRatio(c(key), bg)));
          expect(worst, key).toBeGreaterThanOrEqual(key === 'agent-text' ? min : 3);
        }
        expect(Math.min(...tint.map(bg => contrastRatio(c('secondary-label'), bg)))).toBeGreaterThanOrEqual(min);
        expect(contrastRatio(c('agent'), c('on-agent'))).toBeGreaterThanOrEqual(min);
        const hue = toOklch(c('agent')).h;
        for (const key of ['danger', 'warning', 'success', 'info'])
          expect(Math.abs((toOklch(c(key)).h - hue + 540) % 360 - 180)).toBeGreaterThanOrEqual(32);
      }
    }
  });
});

it('chooses a separate hue, supports reuse and protects machine status', () => {
  const hue = (accent: string, agent?: string) =>
    toOklch(parseHex(kitColors(createKit({ accent, agent })).agent!.light.hex)).h;
  expect(createKit({ web: { agent: 'accent' } }).web.agent).toBe('accent');
  expect(createKit({ agent: '#7C3AED', web: { agent: 'accent' } }).web.agent).toBe('#7C3AED');
  expect(hue('#7C3AED')).toBeCloseTo(195, -1);
  expect(hue('#FF7700')).toBeCloseTo(295, -1);
  expect(hue('#7C3AED', 'accent')).toBeCloseTo(295, -1);
  expect(() => buildTokens(createKit({ purpose: 'machine', agent: '#FF0000' }))).toThrow(RangeError);
});
