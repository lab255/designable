import { expect, it } from 'vitest';
import { composite, contrastRatio, formatHex, oklch, toOklch, toRgba, type Rgba } from '../engine/color';
import { createKit, kits } from '../kit/kit';
import { ACCENT_MATRIX } from './accents.fixture';
import { buildTokens, type TokenSet } from './build';
import { resolveColorValue } from './resolve';

const surfaces = ['window-background', 'control-background', 'elevated-background', 'group-background',
  'sidebar-background', 'surface-raised', 'surface-overlay', 'surface-dialog'];
const text = ['secondary-label', 'link', 'accent-text', 'danger-text', 'warning-text', 'success-text', 'info-text', 'agent-text'];
const edges = ['control-border', 'focus-ring', 'accent-indicator', 'accent-indicator-hover', 'accent-indicator-pressed',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'chart-6'];

function verify(set: TokenSet, scheme: 'light' | 'dark', high: boolean) {
  const vars = high ? { ...set.vars, ...set.highContrastVars } : set.vars;
  const colors: Record<string, Rgba> = {};
  function c(name: string) {
    const key = '--able-' + (name.startsWith('surface-') ? '' : 'color-') + name;
    return colors[name] ??= resolveColorValue(vars[key]!, vars, scheme)!;
  }
  const min = high ? 7 : 4.5;
  const edge = high ? 4.5 : 3;
  const fail = (detail: string) => {
    const { name, accent, canvas } = set.kit;
    throw new Error(`${name} ${scheme} ${high ? 'high' : 'standard'} ${accent} ${JSON.stringify(canvas)}: ${detail}`);
  };
  function check(name: string, bg: Rgba, target: number) {
    const ratio = contrastRatio(c(name), bg);
    if (ratio < target) fail(`${name} ${formatHex(c(name))} on ${formatHex(bg)}: ${ratio} < ${target}`);
  }
  const window = c('window-background');
  const l = (name: string) => toOklch(c(name)).l;
  if (scheme === 'dark' && set.kit.canvas?.dark) {
    const ladder = ['window-background', 'control-background', 'elevated-background', 'surface-overlay', 'surface-dialog'];
    if (ladder.some((name, i) => i && l(name) <= l(ladder[i - 1]!))) fail('dark order ' + ladder.map(l));
  } else if (scheme === 'light' && (l('sidebar-background') > l('window-background') || l('group-background') < l('window-background'))) {
    fail('light surface order');
  }
  check('accent', window, 3);
  if (!c('accent-subtle').a) fail('selection has lost its tint');
  const states = (bg: Rgba) => [bg, composite(c('fill-hover'), bg), composite(c('fill-pressed'), bg)];
  function ground(bg: Rgba, patterned: boolean) {
    for (const state of states(bg)) {
      check('label', state, 7);
      for (const name of text) check(name, state, min);
      for (const name of edges) check(name, state, edge);
      if (patterned || state === bg) {
        check('tertiary-label', state, 4.5);
        check('placeholder', state, 4.5);
      }
    }
    for (const state of states(composite(c('accent-subtle'), bg))) {
      check('on-accent-subtle', state, min);
      check('secondary-label', state, min);
      check('label', state, 7);
    }
  }
  for (const name of surfaces) ground(c(name), false);
  if (c('texture-ink').a) {
    for (const bg of [window, c('group-background')]) ground(composite(c('texture-ink'), bg), true);
  }
  for (const status of ['danger', 'warning', 'success', 'info']) {
    for (const bg of states(c(status + '-background'))) check(status + '-text', bg, min);
    check('on-' + status, c(status), min);
  }
  for (const state of ['', '-hover', '-pressed']) {
    check('on-accent', c('accent' + state), min);
    check('on-accent-indicator', c('accent-indicator' + state), min);
    check('on-danger', c('danger' + state), min);
    check('inverse-label', c(state ? 'inverse' + state : 'inverse-background'), min);
  }
  check('on-agent', c('agent'), min);
  check('selected-label', c('selected-background'), min);
}

// A hex seed shared by several coordinates (all hues at C=0, for example)
// needs one solve. Pair schemes by index since their ramps are independent.
function grid(start: number, end: number) {
  const seeds = new Set<string>();
  for (let l = end; l >= start; l -= 2) {
    for (const chroma of [0, 0.02, 0.04]) {
      for (let h = 0; h < 360; h += 45) seeds.add(formatHex(toRgba(oklch(l / 100, chroma, h))));
    }
  }
  return [...seeds];
}
const light = grid(86, 100);
const dark = grid(0, 28);

it.each(Object.entries(kits))('%s holds the canvas contrast and surface contract', (_, { language, purpose }) => {
  expect(new Set(ACCENT_MATRIX).size).toBe(24);
  for (let i = 0; i < Math.max(light.length, dark.length); i++) {
    const canvas = { light: light[i % light.length], dark: dark[i % dark.length] };
    for (const accent of ACCENT_MATRIX) {
      const set = buildTokens(createKit({ language, purpose, accent, canvas, contrast: 'system' }));
      for (const high of [false, true]) {
        verify(set, 'light', high);
        verify(set, 'dark', high);
      }
    }
  }
}, 180_000);

it.each(['subtle', 'regular', 'strong'] as const)('reads at peak %s ink and through washes', intensity => {
  for (const { language, purpose } of Object.values(kits)) {
    if (purpose === 'machine') continue;
    for (const canvas of [undefined, { light: '#FBF8F3', dark: '#15130F' }, { light: '#D1D1D1', dark: '#282828' }]) {
      for (const accent of ACCENT_MATRIX) {
        const set = buildTokens(createKit({ language, purpose, accent, canvas, texture: { kind: 'grid', intensity } }));
        expect(set.vars['--able-color-texture-ink']).not.toBe('transparent');
        for (const scheme of ['light', 'dark'] as const) verify(set, scheme, false);
      }
    }
  }
}, 30_000);
