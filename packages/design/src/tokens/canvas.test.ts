import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { toAluminiumToml } from '../engine/aluminium';
import { buildTheme, validateKit } from '../engine/build';
import { canvasGround } from '../engine/canvas';
import { parseHex, toOklch } from '../engine/color';
import { defineKit } from '../engine/kit';
import { createKit, fromCoreKit, kits, recolorKit } from '../kit/kit';
import { buildTokens, kitRootProps } from './build';
import { kitColors } from './colors';

// Captured from 750e832 (house accent T1) before adding canvas and texture.
// Compare the entire serialised kit, id, TOML and all four maps in their
// original key order.
it.each([
  ['technical-marketing', '1707xp3', '42bc96714ea237196029352cd249f06f15ef6b5b853e82cb258638eb1de839b8'],
  ['technical-product', '1ciuha3', 'ae358a654c23d766ce1f56ec3897ac2c7f3bac6eba8c7a3e81c353791d706b7a'],
  ['technical-machine', 'va1o8m', '3ecd1ef534b9990a420969927d1a56749b0c87c2e878fe9c063b8901bca769fa'],
  ['friendly-marketing', 'opnpzl', 'd78c04de41f2d39fc80fce827ac25fbba13e3b7a36172e14530b15267049c443'],
  ['friendly-product', '1g8ql9u', '7cbe134991e7a2f25fd073d75735718e9844ebb4c17e54cc4c707cb5c63dfec0'],
  ['friendly-machine', 'vo2hqd', 'be467dfc61783f61a699ff263a629926e9a8c7d000fa93d2ee2311afe39f4b2c'],
] as const)('%s keeps the original kit, TOML and every existing token', (name, expectedId, digest) => {
  // Friendly kits that move gave `subtle` when this was captured.
  const [language, purpose] = name.split('-') as ['friendly', 'product'];
  const kit = language === 'friendly' && (purpose as string) !== 'machine' ? createKit({ language, purpose, press: 'subtle' }) : kits[name];
  const { id, vars, highContrastVars, squircleVars, densityVars } = buildTokens(kit);
  const { '--able-color-texture-ink': ink, '--able-texture-pitch': pitch, '--able-texture-mask': mask, ...existing } = vars;
  expect({ ink, pitch, mask }).toEqual({ ink: 'transparent', pitch: '0px', mask: 'none' });
  expect(id).toBe(expectedId);
  const snapshot = [kit, id, toAluminiumToml(kit), existing, highContrastVars, squircleVars, densityVars];
  expect(createHash('sha256').update(JSON.stringify(snapshot)).digest('hex')).toBe(digest);
});

it('friendly kits differ from that capture only in how a press gives', () => {
  expect(buildTokens(kits['friendly-marketing']).id).toBe('1lzqbf8');
  expect(buildTokens(kits['friendly-product']).id).toBe('1xkp3b3');
  const was = buildTokens(createKit({ press: 'subtle' })).vars;
  const now = buildTokens(kits['friendly-product']).vars;
  expect(Object.keys(now).filter(key => now[key] !== was[key])).toEqual(['--able-press-scale', '--able-press-inset']);
});

const canvas = { highContrast: { dark: '#000000', light: '#ffffff' }, dark: '#15130fff', light: '#fbf8f3' };
const normal = { light: '#FBF8F3', dark: '#15130F', highContrast: { light: '#FFFFFF', dark: '#000000' } };
it('normalises canvas and preserves identity across both routes and reset', () => {
  const base = createKit({ texture: 'grain' });
  const a = createKit({ texture: 'grain', canvas });
  const b = recolorKit(base, { canvas });
  expect(Object.keys(a).at(-1)).toBe('canvas');
  expect(JSON.stringify(a.canvas)).toBe(JSON.stringify(normal));
  expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  expect(buildTokens(a).id).toBe(buildTokens(b).id);
  expect(recolorKit(a, { canvas: normal })).toBe(a);
  expect(recolorKit(a, { canvas: { dark: '#080808' } }).canvas).toEqual({ dark: '#080808' });
  expect(recolorKit(a, { accent: '#ABCDEF' }).canvas).toBe(a.canvas);
  for (const empty of [null, {}, { highContrast: {} }]) {
    expect(recolorKit(base, { canvas: empty })).toBe(base);
    expect(createKit({ canvas: empty })).not.toHaveProperty('canvas');
    const reset = recolorKit(a, { canvas: empty });
    expect(JSON.stringify(reset)).toBe(JSON.stringify(base));
    expect(buildTokens(reset).id).toBe(buildTokens(base).id);
  }
  const core = defineKit({ canvas });
  expect(core.canvas).toEqual(normal);
  expect(Object.keys(fromCoreKit(core)).at(-1)).toBe('canvas');
});

it.each(['#fff', '#112233FE', '#FFFFFF00', '123456', 'red', '#12345G', ''])('rejects %s as a page colour', light => {
  expect(() => createKit({ canvas: { light } })).toThrow(RangeError);
  expect(() => recolorKit(createKit(), { canvas: { highContrast: { dark: light } } })).toThrow(RangeError);
  expect(() => buildTheme({ ...createKit(), canvas: { light } })).toThrow(RangeError);
});

it('clamps requested colours in both schemes and reports the exact colours used', () => {
  const kit = createKit({ canvas: { light: '#FFCCCC', dark: '#3A3A44', highContrast: { dark: '#888888' } } });
  const set = buildTokens(kit);
  const high = kitColors(kit, { contrast: 'more' })['window-background']!;
  expect(set.warnings).toEqual([
    { kind: 'canvas', scheme: 'light', value: '#FFCCCC', used: '#F4D1D1', reason: 'chroma' },
    { kind: 'canvas', scheme: 'dark', value: '#3A3A44', used: '#272731', reason: 'lightness' },
    { kind: 'canvas', scheme: 'highContrast.dark', value: '#888888', used: high.dark.hex, reason: 'lightness' },
  ]);
  expect(set.theme.colors.windowBackground).toEqual({ light: '#F4D1D1', dark: '#272731' });
  expect(toOklch(parseHex(high.light.hex)).l).toBeGreaterThanOrEqual(0.9);
  expect(toOklch(parseHex(high.dark.hex)).l).toBeLessThanOrEqual(0.24);
  expect(validateKit(kit)).toEqual([...set.warnings!, { kind: 'canvas-native' }]);
  expect(toAluminiumToml(kit)).toBe(toAluminiumToml(createKit()));
});

it('anchors only the supplied schemes, carries the warm hue and lifts the knob', () => {
  const kit = createKit({ canvas: { light: '#FAF0DF' } });
  const colors = kitColors(kit);
  const base = kitColors(createKit());
  for (const key of Object.keys(base)) expect(colors[key]!.dark, key).toEqual(base[key]!.dark);
  const light = (token: string) => colors[token]!.light.hex;
  expect(light('thumb')).toBe(light('group-background'));
  expect(light('control-raised')).toBe(light('group-background'));
  expect(light('thumb')).not.toBe('#FFFFFF');
  // The chromatic window determines the hue even if the supplied neutral
  // points the other way. A grey one still uses that neutral.
  const rotated = recolorKit(kit, { neutral: { hue: 140 } });
  expect(kitColors(rotated)['secondary-label']!.light.hex).toBe(light('secondary-label'));
  const grey = { canvas: { light: '#FAFAFA' } };
  expect(kitColors(recolorKit(rotated, grey))['secondary-label']!.light.hex)
    .not.toBe(kitColors(recolorKit(kit, grey))['secondary-label']!.light.hex);
});

it('rebuilds elevation as well as the window when more contrast is requested', () => {
  const kit = createKit({ canvas, elevation: 'tinted' });
  const more = kitColors(kit, { contrast: 'more' });
  expect(more['window-background']!.light.hex).toBe('#FFFFFF');
  expect(more['window-background']!.dark.hex).toBe('#000000');
  const pinned = kitColors(createKit({ canvas, elevation: 'tinted', contrast: 'high' }));
  for (const name of ['surface-raised', 'surface-overlay', 'surface-dialog']) {
    expect(more[name]).toEqual(pinned[name]);
    expect(more[name]!.light.hex).toBe('#FFFFFF');
    expect(more[name]).not.toEqual(kitColors(kit)[name]);
  }
});

it.each(Object.values(kits))('resolves auto by language and purpose for $name', ({ language, purpose }) => {
  const kit = createKit({ language, purpose, texture: 'auto' });
  const kind = purpose !== 'marketing' ? 'dots' : language === 'technical' ? 'grid' : 'grain';
  expect(kit.web.texture).toEqual({ kind, scale: 'regular', page: true, intensity: 'subtle' });
  const active = purpose !== 'machine';
  const set = buildTokens(kit);
  expect(set.warnings).toEqual(active ? [] : [{ kind: 'texture', reason: 'machine' }]);
  expect(kitRootProps(kit, { paint: true })['data-able-texture']).toBe(active ? kind : undefined);
  expect(kitRootProps(kit)['data-able-texture']).toBeUndefined();
  expect(set.vars['--able-texture-pitch']).toBe(active ? { dots: '16px', grid: '32px', grain: '192px' }[kind] : '0px');
  expect(set.vars['--able-texture-mask'] === 'none').toBe(!active);
  expect((set.highContrastVars['--able-color-texture-ink'] ?? set.vars['--able-color-texture-ink'])).toBe('transparent');
});

it('allows a local texture on a flat page and suppresses it for high contrast', () => {
  const texture = { kind: 'grid', scale: 'coarse', page: false } as const;
  const kit = createKit({ texture });
  expect(kitRootProps(kit, { paint: true })['data-able-texture']).toBeUndefined();
  expect(buildTokens(kit).vars['--able-texture-pitch']).toBe('48px');
  expect(buildTokens(kit).vars['--able-color-texture-ink']).not.toBe('transparent');
  const pinned = createKit({ texture: 'grid', contrast: 'high' });
  expect(buildTokens(pinned).vars['--able-color-texture-ink']).toBe('transparent');
  expect(kitRootProps(pinned, { paint: true })['data-able-texture']).toBeUndefined();
});

it.each(['dots', 'grid', 'grain'] as const)('defaults %s to subtle for shorthand and object options', kind => {
  const explicit = createKit({ texture: { kind, intensity: 'subtle' } });
  expect(createKit({ texture: kind })).toEqual(explicit);
  expect(createKit({ texture: { kind } })).toEqual(explicit);
});

const strongDots = { kind: 'dots', intensity: 'strong' } as const;

it('moves a borderline canvas by one contrast step only when the peak wash needs it', () => {
  const options = { canvas: { dark: '#252C17' }, neutral: { contrast: 1 } };
  // With alpha 25/255, this nearby green now fits without a contrast step.
  expect(buildTokens(createKit({ ...options, canvas: { dark: '#212C17' }, texture: strongDots })).warnings).toEqual([]);
  expect(buildTokens(createKit({ ...options, texture: 'grain' })).warnings).toEqual([]);
  const kit = createKit({ ...options, texture: strongDots });
  const warning = { kind: 'canvas', scheme: 'dark', value: '#252C17', used: '#232A15', reason: 'contrast' };
  expect(buildTokens(kit).warnings).toEqual([warning]);
  expect(validateKit(kit)).toContainEqual(warning);
});

it('retains selection on a strongly textured canvas even for a white accent', () => {
  const options = { canvas: { dark: '#212C17' }, texture: strongDots } as const;
  expect(buildTokens(createKit(options)).warnings).toEqual([]);
  const white = createKit({ ...options, accent: '#FFFFFF' });
  expect(buildTokens(white).warnings).toContainEqual({
    kind: 'canvas', scheme: 'dark', value: '#212C17', used: '#1F2A15', reason: 'contrast',
  });
  expect(parseHex(kitColors(white)['accent-subtle']!.dark.hex).a).toBeGreaterThan(0);
});

it.each([
  ['kind', 'stripes'], ['kind', 'none'], ['scale', 'xl'], ['intensity', 'huge'], ['page', 'yes'],
])('rejects unknown texture.%s values (%s) at creation and on JSON kits', (field, value) => {
  const error = new RegExp(`texture\\.${field}`);
  const kit = JSON.parse(JSON.stringify(createKit({ texture: 'dots' })));
  kit.web.texture[field] = value;
  const attempts = [
    () => createKit({ texture: kit.web.texture }),
    () => createKit({ web: kit.web }),
    () => recolorKit(kit, { accent: '#00ABCD' }),
    () => buildTokens(kit),
    () => validateKit(kit),
  ];
  if (field === 'kind') attempts.push(() => createKit({ texture: kit.web.texture.kind }));
  for (const attempt of attempts) {
    expect(attempt).toThrow(RangeError);
    expect(attempt).toThrow(error);
  }
});

it.each([
  ['subtle', 0.03, 0.04],
  ['regular', 0.05, 0.065],
  ['strong', 0.08, 0.1],
] as const)('keeps %s ink within the declared peak in both schemes', (intensity, light, dark) => {
  const colors = kitColors(createKit({ texture: { kind: 'dots', intensity } }));
  for (const [scheme, peak] of [['light', light], ['dark', dark]] as const) {
    const ink = parseHex(colors['texture-ink']![scheme].hex);
    expect(ink).toEqual({ ...parseHex(colors.label![scheme].hex), a: Math.floor(peak * 255) });
    expect(ink.a / 255).toBeLessThanOrEqual(peak);
  }
});

it('reports lightness first when both canvas limits are exceeded', () => {
  const kit = createKit({ canvas: { light: '#FF0000' } });
  const { warnings, theme } = buildTokens(kit);
  expect(warnings).toEqual([{
    kind: 'canvas', scheme: 'light', reason: 'lightness', value: '#FF0000', used: theme.colors.windowBackground.light,
  }]);
  const used = toOklch(parseHex(theme.colors.windowBackground.light));
  expect(used.l).toBeGreaterThanOrEqual(0.86);
  expect(used.c).toBeLessThanOrEqual(0.04);
});

it('stops at the end of the ramp if a future ink strength makes contrast impossible', () => {
  // A fully opaque pattern puts the label on top of itself, even on black.
  let attempts = 0;
  const accentAt = () => {
    if (++attempts > 120) throw new Error('Canvas search failed to terminate');
    return parseHex('#2456E6');
  };
  expect(() => canvasGround({ dark: '#202020' }, true, false, 0.5, 1, accentAt, [])).toThrow(RangeError);
  expect(attempts).toBeGreaterThan(1);
});
