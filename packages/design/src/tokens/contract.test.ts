import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contrastRatio, composite, parseHex } from '../engine/color';
import { kitColors } from './colors';
import { toOklch } from '../engine/color';
import { ABLE_BLUE, ABLE_TEAL, createKit, kits } from '../kit/kit';
import { buildTokens, LAYER_ORDER, renderTokens } from './build';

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
  it('starts the hoisted and static sheets with the same order as layers.css', () => {
    const order = readFileSync(join(src, 'styles/layers.css'), 'utf8').match(/^@layer [^;]+;/m)?.[0];
    expect(LAYER_ORDER).toBe(order);
    for (const options of [{}, { selector: ':root' }, { scheme: 'class' }] as const) {
      const kit = createKit();
      expect(renderTokens(kit, { ...options, layer: true })).toBe(`${order}\n@layer able.tokens {\n${renderTokens(kit, { ...options, layer: false })}\n}`);
    }
  });

  // SHA-256 of the 0.2.0 sheets (bbc37b6), with the house accent of the time
  // (0.4 moved it to teal; see the next test), excluding the changed skeleton
  // and the agent family's retired wash, hatch and shadow. Strip additions
  // from today's sheet, preserving every other byte, including rule order.
  it.each([
    ['friendly-machine', '123ah4n', '3f232904102422ae67136131329603a5aae9905b87a4e28284ae76280250a62b'],
    ['friendly-marketing', '1179sib', '65cd29a6dbdabca6ddd484c0432e5eaf375ddb1eaa7c407a68b5c09e9a709ef7'],
    ['friendly-product', 'ty2kd8', '44a14d4ee2b10380d1ad411ef4d094b31efd8f515a4a32eb5d214853bc536311'],
    ['technical-machine', '16ypoz4', '86195a214a57727c2f544106e59426268649155591a021dd4f72a8e63712e35b'],
    ['technical-marketing', '1nbh8h', 'f80d2b1f9eedcd0fb97674a3d24fef97d3445a13982e4621eece02935e44cde6'],
    ['technical-product', '160c4z5', '576c6dcf79380a63f86ad65caefbe5cdf006c4e06d9f883d7aa7a0695720d639'],
  ] as const)('%s keeps its id and existing declarations', (name, id, digest) => {
    const kit = { ...kits[name], accent: ABLE_BLUE };
    // Friendly kits that move gave `subtle` then; every kit now defaults to `none`.
    if (name === 'friendly-marketing' || name === 'friendly-product') kit.web = { ...kit.web, press: 'subtle' };
    const set = buildTokens(kit);
    expect(set.id).toBe(id);
    expect(set.css).toBe(renderTokens(kit, { layer: true }));
    const css = renderTokens(kit, { layer: false }).replace(
      /^ +--able-(?:_(?:regular|compact|comfortable)-)?(?:color-(?:skeleton|icon-label|texture-ink)|texture-(?:pitch|mask)|toggle-track-(?:width|height)|text-control-small(?:-(?:size|line|weight|tracking))?):.*\n/gm, '',
    );
    expect(createHash('sha256').update(css).digest('hex')).toBe(digest);
    expect(set.vars['--able-color-skeleton']).toMatch(/label\) 10%.*label\) 13%/);
  });

  it('the house accent is brand teal T1', () => {
    for (const kit of Object.values(kits)) expect(kit.accent).toBe(ABLE_TEAL);
    expect(createKit().accent).toBe(ABLE_TEAL);
  });

  it('corners under 4px are squircles unless the kit says otherwise', () => {
    expect(createKit({ radius: { control: 3 } }).web.corners).toBe('squircle');
    expect(createKit({ radius: { control: 3 }, corners: 'round' }).web.corners).toBe('round');
    expect(createKit({ radius: { control: 4 } }).web.corners).toBe('round');
    expect(createKit({ radius: 0 }).web.corners).toBe('round');
    for (const kit of Object.values(kits)) expect(kit.web.corners).toBe('round');
  });

  it('every token a stylesheet reads is defined by every kit', () => {
    const missing = new Set<string>();
    for (const file of files) {
      const css = readFileSync(file, 'utf8');
      for (const match of css.matchAll(/var\(\s*(--able-[a-z0-9-]+)/g)) {
        const name = match[1]!;
        if (name.startsWith('--able-_')) continue; // private to a component
        // Set on the local Texture parent only. Falls back to the window.
        if (name === '--able-texture-ground') continue;
        for (const kit of Object.values(kits)) {
          if (!(name in buildTokens(kit).vars)) missing.add(`${name} (${relative(src, file)})`);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it('agent marks use the edge and bracket alone', () => {
    for (const kit of Object.values(kits)) {
      const { vars } = buildTokens(kit);
      expect(vars['--able-agent-bracket']).toBeDefined();
      expect(vars['--able-agent-structure']).toBeDefined();
      for (const token of ['--able-agent-hatch', '--able-agent-wash', '--able-shadow-agent'])
        expect(vars).not.toHaveProperty(token);
    }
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
