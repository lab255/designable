import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { createKit, DEFAULT_LAYERS, kits, recolorKit } from '../kit/kit';
import { toAluminiumToml } from '../engine/aluminium';
import { DesignContext, DesignProvider, KitStyle, useKitScope } from '../react/provider/DesignProvider';
import { buildTokens, kitRootProps, renderTokens } from './build';
import { CONTEXT_COLORS, hslChannels, kitColors } from './colors';
import { kitMotion } from './motion';
import * as resolve from './resolve';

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

  it('isolates class styles by selector and carries the same scope through a portal', () => {
    const kit = createKit({ highlight: 'glide' });
    const props = { kit, scheme: 'class', darkSelector: '.night' } as const;
    const marker = kitRootProps(kit, props)['data-able-class'];
    expect(marker).toBeTruthy();
    expect(kitRootProps(kit, props)['data-able-scheme']).toBeUndefined();
    expect(kitRootProps(kit, { scheme: 'class' })['data-able-class']).not.toBe(marker);
    const Portal = () => createElement('aside', useKitScope());
    const markup = renderToStaticMarkup(createElement(DesignProvider, props,
      createElement(DesignContext, props, createElement(Portal)),
      createElement(DesignProvider, { kit, scheme: 'light' }),
      createElement(KitStyle, { kit, scheme: 'class' }),
    ));
    expect(markup.match(/able-kit-[a-z0-9]+-class-[a-z0-9]+/g)).toHaveLength(2);
    expect(markup).toContain(`-class-${marker}`);
    expect(markup).toContain('data-able-scheme="light"');
    const portal = markup.match(/<aside[^>]+>/)?.[0];
    expect(portal).toContain(`data-able-class="${marker}"`);
    expect(portal).toContain('data-able-highlight="glide"');
    expect(portal).not.toContain('data-able-scheme');
  });

  it.each(['.dark', '[data-theme="night"]'])('inherits %s in a recoloured provider and its portals', (darkSelector) => {
    const kit = createKit();
    const child = recolorKit(kit, { accent: '#0E9384' });
    const props = { kit, scheme: 'class', darkSelector } as const;
    const marker = kitRootProps(kit, props)['data-able-class'];
    const Portal = () => createElement('aside', useKitScope());
    const markup = renderToStaticMarkup(createElement(DesignProvider, props,
      createElement(DesignProvider, { kit: child, as: 'section' }, createElement(Portal)),
      createElement(DesignProvider, { kit: child, scheme: 'light', as: 'article' }),
    ));
    for (const tag of ['section', 'aside']) {
      const root = markup.match(new RegExp(`<${tag}[^>]+>`))?.[0];
      expect(root).toContain(`data-able-kit="${buildTokens(child).id}"`);
      expect(root).toContain(`data-able-class="${marker}"`);
      expect(root).not.toContain('data-able-scheme');
    }
    expect(markup.match(/<article[^>]+>/)?.[0]).toContain('data-able-scheme="light"');
  });

  it('rejects unsafe or unbalanced selectors before rendering scoped and static CSS', () => {
    const kit = createKit();
    for (const darkSelector of ['', '.x) } body { display:none } .y:is(.z', '.a{', '.a}', '.a;', '.x)', ':is(.x', '.x]', '[theme', '([)]', '[a="x]', "[a='x]", '.a/*', '.x\\']) {
      const options = { darkSelector, scheme: 'class' } as const;
      expect(() => kitRootProps(kit, options)).toThrow(RangeError);
      expect(() => renderTokens(kit, options)).toThrow(RangeError);
      expect(() => renderTokens(kit, { ...options, selector: ':root' })).toThrow(RangeError);
    }
    const darkSelector = ':is(.night, [data-theme="night)]"], .escaped\\))';
    expect(renderTokens(kit, { scheme: 'class', darkSelector })).toContain(darkSelector);
  });

  it('checks selector syntax with the browser when available', () => {
    const supports = vi.fn(() => false);
    vi.stubGlobal('CSS', { supports });
    try {
      expect(() => renderTokens(createKit(), { scheme: 'class', darkSelector: '.night >' })).toThrow(RangeError);
      expect(supports).toHaveBeenCalledWith('selector(.night >)');
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('resolves class colours once per kit and selector across separate providers', () => {
    const kit = createKit({ name: 'Shared stylesheet' });
    const render = (darkSelector: string) => renderToStaticMarkup(createElement(DesignProvider, { kit: { ...kit }, scheme: 'class', darkSelector }));
    const pick = vi.spyOn(resolve, 'pickScheme');
    try {
      const first = render('.night');
      expect(pick).toHaveBeenCalled();
      pick.mockClear();
      expect(render('.night')).toBe(first);
      expect(pick).not.toHaveBeenCalled();
      expect(render('.contrast')).not.toBe(first);
      expect(pick).toHaveBeenCalled();
      expect(renderTokens(kit, { scheme: 'class', darkSelector: '.night', layer: false })).not.toContain('@layer');
    } finally {
      pick.mockRestore();
    }
  });

  it('uses the dark canvas and ink on inverse panes in class mode', () => {
    const kit = createKit({ canvas: { light: '#FBF8F3', dark: '#15130F' }, texture: 'dots' });
    const css = renderTokens(kit, { scheme: 'class', darkSelector: '.night' });
    expect(css).not.toContain('light-dark(');
    expect(css).toContain('--able-color-window-background: #FBF8F3');
    const pane = css.split('}').find(rule => rule.includes('[data-able-inverse]'))!;
    expect(pane).toContain('.night');
    expect(pane).toContain('--able-color-window-background: #15130F');
    expect(pane).toMatch(/--able-color-texture-ink: #[A-F0-9]{6}19;/);
    expect(renderTokens(kit)).not.toContain('[data-able-inverse]');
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
    expect(imports('core')).toEqual(['./reset.css', './base.css', './texture.css']);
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

describe('web-only control options', () => {
  const options = {
    controlText: { small: 'body' }, rowHeight: 28, iconInk: 'quiet', toggleTrack: { width: 36, height: 20 },
    highlight: 'glide', tooltipDelay: 0,
  } as const;

  it('keeps the inputs off the default kit and out of Aluminium', () => {
    const base = createKit();
    const kit = createKit(options);
    for (const key of Object.keys(options)) expect(base.web).not.toHaveProperty(key);
    expect(kit.web).toMatchObject(options);
    expect(createKit({ web: options })).toEqual(kit);
    expect(toAluminiumToml(kit)).toBe(toAluminiumToml(base));
    expect(kitRootProps(kit)['data-able-highlight']).toBe('glide');
    expect(kitRootProps(base)['data-able-highlight']).toBeUndefined();
    expect(createKit({ ...options, tooltipDelay: -1 }).web.tooltipDelay).toBe(0);
    expect(createKit({ ...options, tooltipDelay: 3000 }).web.tooltipDelay).toBe(2000);
  });

  it('resolves a final row independently of the control and reports its floor', () => {
    const { theme, warnings } = buildTokens(createKit({ rowHeight: 12 }));
    expect(theme.layout.rowHeightRegular).toBe(24);
    expect(warnings).toContainEqual({ kind: 'parameter', name: 'web.rowHeight', value: 12, used: 24 });
    for (const kit of Object.values(kits)) {
      const { vars, densityVars } = buildTokens(createKit({ language: kit.language, purpose: kit.purpose, ...options }));
      expect(px(vars['--able-row-height'])).toBe(28);
      expect(vars['--able-control-height-regular']).toBe(buildTokens(kit).vars['--able-control-height-regular']);
      expect(px(densityVars.compact['--able-row-height'])).toBe(kit.web.pointer === 'coarse' ? 28 : 24);
    }
  });

  it('keeps the track tall and wide enough, even for fingers and gloves', () => {
    for (const [purpose, pointer, height] of [['product', 'fine', 16], ['product', 'coarse', 30], ['machine', 'coarse', 32]] as const) {
      const v = vars({ purpose, web: { pointer }, toggleTrack: { width: 12, height: 10 } });
      expect(px(v['--able-toggle-track-height'])).toBe(height);
      expect(px(v['--able-toggle-track-width'])).toBe(Math.ceil(1.5 * height / 2) * 2);
    }
  });

  it('rounds the width floor up to even pixels and reports each track clamp once', () => {
    const { vars, warnings } = buildTokens(createKit({ toggleTrack: { width: 20, height: 17 } }));
    expect(px(vars['--able-toggle-track-width'])).toBe(26);
    expect(warnings).toEqual([{ kind: 'parameter', name: 'web.toggleTrack.width', value: 20, used: 26 }]);
    expect(buildTokens(createKit({ toggleTrack: { width: 36, height: 12 } })).warnings)
      .toEqual([{ kind: 'parameter', name: 'web.toggleTrack.height', value: 12, used: 16 }]);
  });

  it.each([[-1, 0], [2100, 2000]])('reports a tooltip delay of %i even after JSON transport', (value, used) => {
    const kit = createKit({ tooltipDelay: value });
    expect(kit.web.tooltipDelay).toBe(used);
    expect(buildTokens(JSON.parse(JSON.stringify(kit))).warnings)
      .toEqual([{ kind: 'parameter', name: 'web.tooltipDelay', value, used }]);
    expect(buildTokens(createKit({ tooltipDelay: used })).warnings).toEqual([]);
  });

  it('keeps quiet ink legible and restores full ink in high contrast', () => {
    for (const contrast of ['standard', 'high', 'system'] as const) {
      const kit = createKit({ ...options, contrast });
      for (const setting of ['standard', 'more'] as const) {
        const colors = kitColors(kit, { contrast: setting });
        expect(colors['icon-label']).toEqual(colors[contrast === 'high' || setting === 'more' ? 'label' : 'secondary-label']);
      }
    }
    expect(vars({})['--able-color-icon-label']).toBe('var(--able-color-label)');
  });
});

describe('recolorKit', () => {
  it('changes only requested seeds on a JSON kit and preserves identity for a no-op', () => {
    const base = JSON.parse(JSON.stringify(createKit({ rowHeight: 28 })));
    const seeds = { accent: '#0E9384', status: { danger: '#C0392B' }, neutral: { hue: 40 }, focusRing: '#112233AA', agent: 'accent' };
    const kit = recolorKit(base, seeds);
    expect(recolorKit(base, {})).toBe(base);
    expect(recolorKit(kit, seeds)).toBe(kit);
    expect(recolorKit(kit, { status: { info: undefined } })).toBe(kit);
    expect(kit).toEqual(createKit({ ...seeds, focusRing: { color: seeds.focusRing }, rowHeight: 28 }));
    expect(recolorKit(kit, { focusRing: null, status: { danger: null } })).toMatchObject({ focusRing: { color: null }, status: { danger: null } });
    expect(base).toEqual(createKit({ rowHeight: 28 }));
    expect(buildTokens(kit).id).not.toBe(buildTokens(base).id);
  });

  it('uses one id for equivalent hex seeds and preserves identity across spelling changes', () => {
    const base = createKit();
    const lower = { accent: '#0e9384', status: { danger: '#c0392bff' }, focusRing: '#abcdefaa', agent: '#11aabb' };
    const upper = { accent: '#0E9384', status: { danger: '#C0392B' }, focusRing: '#ABCDEFAA', agent: '#11AABB' };
    const kit = recolorKit(base, lower);
    expect(kit).toMatchObject({ accent: upper.accent, status: upper.status, focusRing: { color: upper.focusRing }, web: { agent: upper.agent } });
    expect(buildTokens(kit).id).toBe(buildTokens(recolorKit(base, upper)).id);
    expect(recolorKit(kit, lower)).toBe(kit);
    const imported = createKit({ ...lower, focusRing: { color: lower.focusRing } });
    expect(recolorKit(imported, upper)).toBe(imported);
  });

  it('rejects invalid seeds before any token build', () => {
    for (const colors of [{ accent: 'red' }, { status: { info: '#abc' } }, { focusRing: '#12345G' }, { agent: 'blue' }]) {
      expect(() => recolorKit(createKit(), colors)).toThrow(RangeError);
    }
  });

  it('shares the most recent 32 ids and keeps live kits cached by identity', () => {
    const entries = Array.from({ length: 33 }, (_, i) => createKit({ name: 'Cache ' + i }));
    const sets = entries.slice(0, 32).map(buildTokens);
    expect(buildTokens({ ...entries[0]! })).toBe(sets[0]);
    buildTokens(entries[32]!);
    expect(buildTokens({ ...entries[0]! })).toBe(sets[0]);
    expect(buildTokens({ ...entries[1]! })).not.toBe(sets[1]);
    expect(buildTokens(entries[1]!)).toBe(sets[1]);
  });
});

it('uses the web fallback for a system accent, including agent and chart colours', () => {
  const system = createKit({ accent: 'system', agent: 'accent' });
  const fallback = createKit({ accent: '#007AFF', agent: 'accent' });
  expect(buildTokens(system).theme.accentIsSystem).toBe(true);
  expect(kitColors(system)).toEqual(kitColors(fallback));
});

it('resets the dark pane thumb when system contrast increases in class mode', () => {
  const css = renderTokens(createKit({ contrast: 'system' }), { scheme: 'class' });
  const [standard, more] = css.split('@media (prefers-contrast: more)');
  const pane = (sheet: string) => sheet.split('}').find(rule => rule.includes('.dark'));
  expect(pane(standard!)).toContain('--able-color-thumb: #F8F8F8;');
  expect(pane(more!)).toContain('--able-color-thumb: #FFFFFF;');
});
