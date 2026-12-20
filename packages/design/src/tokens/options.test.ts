import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createKit, DEFAULT_LAYERS, kits } from '../kit/kit';
import { buildTokens, kitRootProps, renderTokens } from './build';
import { CONTEXT_COLORS, hslChannels, kitColors } from './colors';
import { kitMotion } from './motion';

const vars = (options: Parameters<typeof createKit>[0]) => buildTokens(createKit(options)).vars;
const px = (value: string | undefined) => (value === undefined ? undefined : parseFloat(value) * 16);
/** The panel's corner as a browser works it out: the row's, the inset and the border. */
const panel = (v: Record<string, string>) =>
  v['--able-radius-popover']!.startsWith('calc(') ? px(v['--able-radius-row'])! + px(v['--able-space-xs'])! + parseFloat(v['--able-stroke-hairline']!) : px(v['--able-radius-popover'])!;

describe('radius', () => {
  it.each([['marketing', 18, 28], ['product', 15, 24], ['machine', 20, 32]] as const)('friendly %s: menus %i, dialogs %i', (purpose, menu, dialog) => {
    const v = vars({ purpose });
    expect(panel(v)).toBe(menu);
    expect(px(v['--able-radius-dialog'])).toBe(dialog);
  });

  it('a square kit stays square', () => {
    for (const purpose of ['marketing', 'product', 'machine'] as const) {
      const v = vars({ language: 'technical', purpose });
      expect([panel(v), px(v['--able-radius-dialog'])]).toEqual([0, 0]);
    }
  });

  it('follows a custom control radius, within the caps, dialogs always the rounder', () => {
    for (const purpose of ['marketing', 'product', 'machine'] as const) {
      for (const radius of [4, 5, 6, 8, 12, 16, 24, 40, 'pill'] as const) {
        const v = vars({ radius, purpose });
        expect(panel(v), `${radius}`).toBeLessThanOrEqual(28);
        expect(px(v['--able-radius-dialog']), `${radius}`).toBeLessThanOrEqual(32);
        expect(px(v['--able-radius-dialog']), `${purpose} ${radius}`).toBeGreaterThan(panel(v));
      }
    }
  });

  it('leaves the steps that cards, toasts and media use', () => {
    const v = vars({});
    expect([px(v['--able-radius-large']), px(v['--able-radius-xl'])]).toEqual([20, 30]);
  });

  it('a step set by hand wins', () => {
    const v = vars({ radius: { control: 6, large: 8, xl: 12, group: 10, small: 3 } });
    expect(['control', 'small', 'popover', 'dialog', 'group'].map((step) => px(v[`--able-radius-${step}`]))).toEqual([6, 3, 8, 12, 10]);
  });

  it('grows with a squircle', () => {
    const { vars: round, squircleVars } = buildTokens(createKit({ corners: 'squircle' }));
    for (const step of ['row', 'dialog']) expect(px(squircleVars[`--able-radius-${step}`])).toBeGreaterThan(px(round[`--able-radius-${step}`])!);
  });
});

describe('press', () => {
  it.each([['none', '0px', '1'], ['subtle', '0.25px', '0.996'], ['firm', '1px', '0.985'], ['exaggerated', '2.5px', '0.96']] as const)('%s: each edge in %s, scale %s', (press, inset, scale) => {
    const v = vars({ press });
    expect([v['--able-press-inset'], v['--able-press-scale']]).toEqual([inset, scale]);
  });

  it('friendly kits give subtly, technical and still kits not at all by default', () => {
    expect(vars({ language: 'friendly' })['--able-press-inset']).toBe('0.25px');
    expect(vars({ language: 'technical' })['--able-press-inset']).toBe('0px');
    expect(vars({ language: 'friendly', purpose: 'machine' })['--able-press-inset']).toBe('0px');
    expect(vars({ language: 'technical', purpose: 'machine' })['--able-press-inset']).toBe('0px');
  });

  it('a level set on purpose applies in every kit, machine kits included', () => {
    for (const language of ['technical', 'friendly'] as const) {
      expect(vars({ language, purpose: 'machine', press: 'firm' })['--able-press-inset']).toBe('1px');
      expect(vars({ language, purpose: 'machine', press: 'exaggerated' })['--able-press-inset']).toBe('2.5px');
      expect(createKit({ language, purpose: 'machine', press: 'firm' }).web.press).toBe('firm');
    }
  });
});

describe('spinner', () => {
  it('is absent unless set, and then carried on the scope', () => {
    expect(createKit().web.spinner).toBeUndefined();
    expect(kitRootProps(createKit())['data-able-spinner']).toBeUndefined();
    expect(kitRootProps(createKit({ spinner: 'slashes' }))['data-able-spinner']).toBe('slashes');
    expect(createKit({ web: { spinner: 'dots' } }).web.spinner).toBe('dots');
  });
});

describe('metrics set by hand', () => {
  it('heights are final, whatever the density', () => {
    for (const density of ['compact', 'regular', 'comfortable'] as const) {
      const v = vars({ density, controlHeight: { small: 28, regular: 36 } });
      expect([px(v['--able-control-height-small']), px(v['--able-control-height-regular'])]).toEqual([28, 36]);
    }
  });

  it('durations are final, whatever the speed', () => {
    const v = vars({ motion: { speed: 2, short: 80, medium: 160 } });
    expect([v['--able-duration-short'], v['--able-duration-medium']]).toEqual(['80ms', '160ms']);
    expect(v['--able-duration-long']).not.toBe(vars({})['--able-duration-long']);
  });

  it('levels lift together or one by one', () => {
    const level = (v: Record<string, string>, name: string) => Number(v[`--able-layer-${name}`]);
    for (const [name, z] of Object.entries(DEFAULT_LAYERS)) {
      expect(level(vars({}), name)).toBe(z);
      expect(level(vars({ layerBase: 2000 }), name)).toBe(z + 2000);
    }
    const v = vars({ layerBase: 2000, layers: { overlay: 50 } });
    expect([level(v, 'overlay'), level(v, 'toast')]).toEqual([50, 3100]);
  });

  it('ignores what is not a usable number, and stores nothing unless asked', () => {
    const kit = createKit({ controlHeight: { regular: Number.NaN }, radius: { control: 10, large: -4 } });
    expect(kit.web.controlHeights).toBeUndefined();
    expect(kit.web.radii).toBeUndefined();
    expect(Object.keys(createKit().web)).not.toEqual(expect.arrayContaining(['radii', 'controlHeights', 'durations', 'layers']));
  });
});

describe('values for code', () => {
  it('resolves every colour token in both schemes', () => {
    for (const kit of Object.values(kits)) {
      const colors = kitColors(kit);
      const names = Object.keys(buildTokens(kit).vars).filter((name) => name.startsWith('--able-color-')).map((name) => name.slice(13));
      expect(names.filter((name) => !(name in colors)).sort()).toEqual([...CONTEXT_COLORS].sort());
      for (const value of Object.values(colors)) {
        expect(value.light.hex).toMatch(/^#[0-9A-F]{6}([0-9A-F]{2})?$/);
        expect(value.dark.oklch).toMatch(/^oklch\(/);
      }
    }
  });

  it('gives the channels hsl() wants', () => {
    expect(hslChannels('#FF0000')).toBe('0 100% 50%');
    expect(hslChannels('#FFFFFF')).toBe('0 0% 100%');
    expect(hslChannels('#1C79C4')).toBe('206.79 75% 43.92%');
    expect(hslChannels('#00000080')).toMatch(/^0 0% 0% \/ 0\.50/);
    expect(hslChannels('#00000080', { over: '#FFFFFF' })).not.toContain('/');
  });

  it('motion says what the stylesheet says', () => {
    const kit = createKit({ motion: { short: 80, medium: 160, long: 240 } });
    const motion = kitMotion(kit);
    expect(motion.duration).toEqual({ short: 80, medium: 160, long: 240 });
    expect(motion.transitions.state).toMatchObject({ duration: 0.08 });
    for (const transition of Object.values(kitMotion(kit, { reduced: true }).transitions)) expect(transition).toMatchObject({ duration: 0 });
  });
});

describe('scopes and schemes', () => {
  it('one attribute or the other carries the kit', () => {
    const kit = createKit();
    const { id } = buildTokens(kit);
    expect(kitRootProps(kit)).toMatchObject({ 'data-able-kit': id });
    const tokens = kitRootProps(kit, { scope: 'tokens', scheme: 'inherit', density: 'compact' });
    expect(tokens).toMatchObject({ 'data-able-tokens': id, 'data-able-density': 'compact' });
    expect(tokens['data-able-kit']).toBeUndefined();
    expect(tokens['data-able-scheme']).toBeUndefined();
  });

  it('a class can decide, with no light-dark() left', () => {
    const css = renderTokens(createKit(), { selector: ':root', scheme: 'class', darkSelector: '.night' });
    expect(css).not.toContain('light-dark(');
    expect(css).toContain('.night');
    expect(renderTokens(createKit())).toContain('light-dark(');
  });
});

describe('stylesheets', () => {
  const read = (name: string) => readFileSync(new URL(`../styles/${name}.css`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const imports = (name: string) => [...read(name).matchAll(/@import '([^']+)'/g)].map(([, path]) => path).filter((path) => path !== './layers.css');

  it('the whole is the sum of the families', () => {
    expect(imports('index').sort()).toEqual(['./core.css', ...['react', 'marketing', 'machine', 'agent'].flatMap(imports)].sort());
    expect(imports('core')).toEqual(['./reset.css', './base.css']);
  });

  it('puts Able above a page reset and below utilities', () => {
    const order = /@layer ([^;]+);/.exec(read('layers'))![1]!.split(',').map((name) => name.trim());
    const at = (name: string) => order.indexOf(name);
    expect(at('properties')).toBe(0);
    expect(at('base')).toBeLessThan(at('able.reset'));
    expect(at('able.reset')).toBeLessThan(at('able.components'));
    expect(at('able.utilities')).toBeLessThan(at('components'));
    expect(at('utilities')).toBe(order.length - 1);
  });
});
