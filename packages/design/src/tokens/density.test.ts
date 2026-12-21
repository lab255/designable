// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createKit, kits, type AbleKit } from '../kit/kit';
import { buildTokens, DENSITY_TOKENS, kitRootProps, renderTokens, type Density } from './build';

const DENSITIES = ['compact', 'regular', 'comfortable'] as const;
const custom = {
  pill: createKit({ radius: 'pill', controlHeight: { small: 28, regular: 36 } }),
  dense: createKit({ density: 0.5, controlHeight: 16 }),
  roomy: createKit({ density: 2, web: { pointer: 'coarse' } }),
};
const all: Record<string, AbleKit> = { ...kits, ...custom };
const px = (value: string) => parseFloat(value) * 16;

describe('region density', () => {
  it('every kit carries the same tokens, so one kit\'s rule is safe inside another', () => {
    for (const [name, kit] of Object.entries(all)) {
      const { vars, densityVars } = buildTokens(kit);
      for (const density of DENSITIES) {
        expect(Object.keys(densityVars[density]), `${name} ${density}`).toEqual(DENSITY_TOKENS);
        expect(Object.entries(densityVars[density]).filter(([, value]) => !value), `${name} ${density}`).toEqual([]);
      }
      // `regular` is the kit itself.
      expect(densityVars.regular).toEqual(Object.fromEntries(DENSITY_TOKENS.map((token) => [token, vars[token]])));
    }
  });

  it('the rules that apply a density are the same text in every kit, whatever the scheme mode', () => {
    const rules = (css: string) => [...css.matchAll(/^\[data-able-density="\w+"\] \{[^}]*\}/gm)].map(([rule]) => rule).join('\n');
    const [first, ...rest] = Object.values(all).flatMap((kit) => [renderTokens(kit), renderTokens(kit, { scheme: 'class', selector: ':root' })]).map(rules);
    expect(first!.match(/--able-_/g)).toHaveLength(DENSITIES.length * DENSITY_TOKENS.length);
    for (const text of rest) expect(text).toBe(first);
  });

  it('steps the requested role, row and control together but keeps a hand-set track', () => {
    const { vars, densityVars: { compact, comfortable } } = buildTokens(createKit({
      typeScale: { base: 14 }, controlHeight: { small: 28, regular: 36, large: 44 },
      rowHeight: 28, controlText: { small: 'body' }, toggleTrack: { width: 36, height: 20 },
    }));
    const sizes = (v: Record<string, string>) => ['row-height', 'control-height-small', 'control-height-regular',
      'text-control-small-size', 'toggle-track-width', 'toggle-track-height'].map(name => px(v[`--able-${name}`]!));
    expect(sizes(vars)).toEqual([28, 28, 36, 14, 36, 20]);
    expect(sizes(compact)).toEqual([24, 24, 30, 13, 36, 20]);
    expect(sizes(comfortable)).toEqual([32, 32, 42, 14, 36, 20]);
    for (const part of ['', '-size', '-line', '-tracking', '-weight']) {
      expect(compact[`--able-text-control-small${part}`]).toBe(vars[`--able-text-callout${part}`]);
    }
  });

  it('fits the line between strokes and recalculates it for roomier controls', () => {
    const kit = (small: number) => buildTokens(createKit({ language: 'technical', controlHeight: { small }, controlText: { small: 'body' } }));
    for (const [height, role] of [[20, 'body'], [19, 'callout'], [17, 'footnote'], [16, 'caption']] as const) {
      const { vars } = kit(height);
      expect(vars['--able-text-control-small']).toBe(vars[`--able-text-${role}`]);
    }
    expect(kit(19).densityVars.comfortable['--able-text-control-small']).toBe(kit(19).vars['--able-text-body']);
  });

  it('sizes the default track with the regional line, retaining reach on coarse pointers', () => {
    for (const kit of Object.values(kits)) {
      const { vars, densityVars } = buildTokens(kit);
      expect(vars['--able-text-control-small']).toBe(vars['--able-text-footnote']);
      for (const region of Object.values(densityVars)) {
        const line = px(region['--able-text-body-line']!) + px(vars['--able-space-xxs']!);
        const height = Math.round(Math.max(line, parseFloat(vars['--able-hit-target']!) * 2 / 3) / 2) * 2;
        expect(px(region['--able-toggle-track-height']!)).toBe(height);
        expect(px(region['--able-toggle-track-width']!)).toBe(Math.round(height * 1.75 / 2) * 2);
      }
    }
  });

  it('holds its floors: 24 px controls, steady heights for fingers, text never under the caption', () => {
    for (const [name, kit] of Object.entries(all)) {
      const { vars, densityVars } = buildTokens(kit);
      for (const size of ['small', 'regular', 'large']) {
        const token = `--able-control-height-${size}`;
        const own = px(vars[token]!);
        const compact = px(densityVars.compact[token]!);
        expect(compact, `${name} ${size}`).toBeGreaterThanOrEqual(Math.min(own, 24));
        expect(compact, `${name} ${size}`).toBeLessThanOrEqual(own);
        if (kit.web.pointer === 'coarse') expect(compact, `${name} ${size}`).toBe(own);
        expect(px(densityVars.comfortable[token]!), `${name} ${size}`).toBeGreaterThanOrEqual(own);
      }
      expect(px(densityVars.compact['--able-text-body-size']!)).toBeGreaterThanOrEqual(px(vars['--able-text-caption-size']!));
    }
  });
});

describe('two kits on one page', () => {
  afterEach(() => { document.head.innerHTML = ''; document.body.innerHTML = ''; });

  /** What a custom property comes to on an element. jsdom neither inherits them nor follows `var()`, so this does both. */
  const read = (el: Element | null, name: string): string => {
    if (!el) return '';
    const value = getComputedStyle(el).getPropertyValue(name).trim();
    if (!value) return read(el.parentElement, name);
    const target = /^var\((--[\w-]+)\)$/.exec(value)?.[1];
    return target ? read(el, target) : value;
  };
  const root = (kit: AbleKit, density?: Density) => {
    const el = document.createElement('div');
    for (const [name, value] of Object.entries(kitRootProps(kit, { density }))) if (value != null) el.setAttribute(name, value);
    return el;
  };
  const region = (density: Density) => {
    const el = document.createElement('div');
    el.setAttribute('data-able-density', density);
    return el;
  };

  for (const [outerName, innerName] of [['friendly-product', 'technical-machine'], ['technical-machine', 'friendly-product'], ['technical-product', 'friendly-marketing']] as const) {
    for (const order of ['outer first', 'inner first'] as const) {
      it(`${innerName} inside ${outerName}, stylesheets ${order}: each region takes the kit it is in`, () => {
        const [outer, inner] = [kits[outerName], kits[innerName]];
        for (const kit of order === 'outer first' ? [outer, inner] : [inner, outer]) {
          const style = document.createElement('style');
          // jsdom does not cascade @layer. The browser gate covers the wrapper.
          style.textContent = renderTokens(kit, { layer: false });
          document.head.append(style);
        }
        const page = root(outer);
        const pane = root(inner);
        const wrap = region('compact');
        document.body.append(page);
        // A nested kit inside a compact region starts again at its own density.
        page.append(wrap);
        wrap.append(pane);
        expect(read(pane, '--able-row-height')).toBe(buildTokens(inner).vars['--able-row-height']);
        for (const [scope, kit] of [[page, outer], [pane, inner]] as const) {
          for (const density of DENSITIES) {
            const el = region(density);
            scope.append(el);
            for (const token of DENSITY_TOKENS) expect(read(el, token), `${density} ${token}`).toBe(buildTokens(kit).densityVars[density][token]);
          }
        }
      });
    }
  }
});
