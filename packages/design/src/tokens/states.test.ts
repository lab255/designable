import { describe, expect, it } from 'vitest';
import { composite, contrastRatio, parseHex, toOklch, type Rgba } from '../engine/color';
import { createKit, kits, recolorKit } from '../kit/kit';
import { buildTokens } from './build';
import { kitColors } from './colors';
import { resolveColorValue } from './resolve';

/** The house accent, two brand colours, and the hard cases: yellow, mid grey, nearly white, nearly black. */
const ACCENTS = ['#2456E6', '#1C79C4', '#E8590C', '#FFD400', '#808080', '#F4F1EA', '#101014', '#FF3B6B', '#00A86B'];
const SURFACES = ['window-background', 'control-background', 'elevated-background', 'group-background', 'sidebar-background', 'surface-raised', 'surface-overlay', 'surface-dialog'];
const WASHES = [['at rest', null], ['hovered', 'fill-hover'], ['pressed', 'fill-pressed']] as const;

const RELIEFS = ['flat', 'pop', 'inset'] as const;

describe('edges in high contrast', () => {
  for (const [name, { language, purpose }] of Object.entries(kits)) {
    it(`${name}: filled and hovered controls are outlined at 3:1, for any accent and relief`, () => {
      const failures: string[] = [];
      for (const accent of ACCENTS) {
        for (const relief of RELIEFS) {
          const kit = createKit({ language, purpose, accent, relief });
          const tokens = buildTokens(kit);
          const high = { ...tokens.vars, ...tokens.highContrastVars };
          const colors = kitColors(kit, { contrast: 'more' });
          for (const scheme of ['light', 'dark'] as const) {
            const c = (token: string) => parseHex(colors[token]![scheme].hex);
            const window = c('window-background');
            for (const token of ['--able-control-rim', '--able-color-hover-edge']) {
              const edge = resolveColorValue(high[token]!, high, scheme)!;
              for (const surface of SURFACES) {
                for (const under of SURFACES) {
                  const page = composite(c(surface), composite(c(under), window));
                  for (const [state, wash] of WASHES) {
                    const ratio = contrastRatio(edge, wash ? composite(c(wash), page) : page);
                    if (ratio < 3) failures.push(`${token} on ${surface} ${state}: ${ratio.toFixed(2)} (${accent}, ${relief}, ${scheme})`);
                  }
                }
              }
            }
          }
          if (kit.contrast !== 'high') expect(tokens.vars['--able-color-hover-edge']).toBe('transparent');
          if (kit.contrast !== 'high' && relief === 'flat') expect(tokens.vars['--able-control-rim']).toBe('transparent');
          const forced = /@media \(forced-colors: active\) \{[\s\S]*?\n\}/.exec(tokens.css)![0];
          expect(forced).toContain('--able-control-rim: transparent');
          expect(tokens.css.indexOf('forced-colors')).toBeGreaterThan(tokens.css.indexOf('prefers-contrast'));
        }
      }
      expect(failures).toEqual([]);
    });
  }
});

describe('shading', () => {
  it('starts flat and keeps an inset control recessed at rest and deeper when pressed', () => {
    expect(createKit().web.relief).toBe('flat');
    const inset = buildTokens(createKit({ relief: 'inset' })).vars;
    expect(inset['--able-shadow-control']).toMatch(/^inset 0 1px 2.5px /);
    expect(inset['--able-shadow-control-pressed']).toMatch(/^inset 0 2px 4px /);
  });

  const SHEENS = ['control-sheen', 'control-sheen-pressed', 'piece-sheen'];
  for (const relief of ['pop', 'inset'] as const) {
    it(`${relief}: stays off the label, and goes in high contrast`, () => {
      const tokens = buildTokens(createKit({ relief }));
      for (const name of SHEENS) {
        const value = tokens.vars[`--able-${name}`]!;
        const stops = [...value.matchAll(/ (\d+)%/g)].map((match) => Number(match[1]));
        expect(stops.length, name).toBeGreaterThan(0);
        for (const stop of stops) expect(Math.min(stop, 100 - stop), `${name} ${value}`).toBeLessThanOrEqual(28);
        expect(tokens.highContrastVars[`--able-${name}`]).toBe('none');
      }
      const machine = buildTokens(createKit({ language: 'technical', purpose: 'machine', relief }));
      for (const name of [...SHEENS, 'well-sheen']) expect(machine.vars[`--able-${name}`]).toBe('none');
    });
  }
});

/**
 * Every pairing of text and fill the components draw, in every state a person
 * can put it in. A state is solved like a resting colour, never washed over
 * one and hoped for.
 */
describe('text reads in every state', () => {
  for (const [name, { language, purpose }] of Object.entries(kits)) {
    for (const accent of ACCENTS) {
      it(`${name}, accent ${accent}`, () => {
        const kit = recolorKit(createKit({ language, purpose, iconInk: 'quiet' }), { accent });
        const failures: string[] = [];
        for (const contrast of ['standard', 'more'] as const) {
          const colors = kitColors(kit, { contrast });
          const min = contrast === 'more' || kit.contrast === 'high' ? 7 : 4.5;
          for (const scheme of ['light', 'dark'] as const) {
            const c = (token: string) => parseHex(colors[token]![scheme].hex);
            const window = c('window-background');
            const check = (text: string, fill: Rgba, where: string) => {
              const ratio = contrastRatio(composite(c(text), fill), fill);
              if (ratio < min) failures.push(`${text} on ${where}: ${ratio.toFixed(2)} (${scheme}, ${contrast})`);
            };
            for (const surface of SURFACES) {
              const page = composite(c(surface), window);
              const tint = composite(c('accent-subtle'), page);
              for (const [state, wash] of WASHES) {
                const on = (bg: Rgba) => (wash ? composite(c(wash), bg) : bg);
                // Outline and ghost buttons, rows, menu items, tabs, links.
                for (const text of ['label', 'secondary-label', 'icon-label', 'accent-text', 'link', 'danger-text', 'warning-text', 'success-text', 'info-text']) check(text, on(page), `${surface} ${state}`);
                // Soft accent buttons and selected rows.
                for (const text of ['on-accent-subtle', 'label', 'secondary-label']) check(text, on(tint), `selected ${surface} ${state}`);
                // Soft neutral buttons.
                check('label', on(composite(c('fill-hover'), page)), `neutral fill on ${surface} ${state}`);
              }
            }
            for (const status of ['danger', 'warning', 'success', 'info']) {
              for (const [state, wash] of WASHES) {
                const bg = composite(c(`${status}-background`), window);
                check(`${status}-text`, wash ? composite(c(wash), bg) : bg, `${status}-background ${state}`);
              }
              check(`on-${status}`, c(status), status);
            }
            // Solid buttons.
            for (const [text, fills] of [
              ['on-accent', ['accent', 'accent-hover', 'accent-pressed']],
              ['on-danger', ['danger', 'danger-hover', 'danger-pressed']],
              ['inverse-label', ['inverse-background', 'inverse-hover', 'inverse-pressed']],
              ['selected-label', ['selected-background']],
            ] as const) {
              for (const fill of fills) check(text, c(fill), fill);
            }
            // Selection in high contrast is an edge as well as a tint (WCAG 1.4.11).
            if (min === 7) {
              for (const surface of SURFACES) {
                const page = composite(c(surface), window);
                for (const bg of [page, composite(c('accent-subtle'), page)]) {
                  const ratio = contrastRatio(c('selected-edge'), bg);
                  if (ratio < 3) failures.push(`selected-edge on ${surface}: ${ratio.toFixed(2)} (${scheme}, ${contrast})`);
                }
              }
              // So is something wrong, which may be on its own tint.
              for (const [where, page] of [...SURFACES.map((surface) => [surface, composite(c(surface), window)] as const), ['danger-background', composite(c('danger-background'), window)] as const]) {
                for (const [state, wash] of WASHES) {
                  const ratio = contrastRatio(c('danger-edge'), wash ? composite(c(wash), page) : page);
                  if (ratio < 3) failures.push(`danger-edge on ${where} ${state}: ${ratio.toFixed(2)} (${scheme}, ${contrast})`);
                }
                // An unselected segment in its trough. In dark it is `label`.
                if (scheme === 'light') check('secondary-label', composite(c('fill-track'), page), `fill-track on ${where}`);
              }
            } else {
              for (const edge of ['selected-edge', 'danger-edge']) if (c(edge).a !== 0) failures.push(`${edge} shows in a standard-contrast kit`);
            }
            // A state is also one you can see.
            for (const [rest, hover, pressed] of [['accent', 'accent-hover', 'accent-pressed'], ['danger', 'danger-hover', 'danger-pressed'], ['inverse-background', 'inverse-hover', 'inverse-pressed']] as const) {
              const l = (token: string) => toOklch(c(token)).l;
              if (Math.abs(l(hover) - l(rest)) < 0.03) failures.push(`${hover} is indistinguishable from ${rest} (${scheme}, ${contrast})`);
              if (Math.abs(l(pressed) - l(rest)) < Math.abs(l(hover) - l(rest)) + 0.02) failures.push(`${pressed} is indistinguishable from ${hover} (${scheme}, ${contrast})`);
            }
          }
        }
        expect(failures).toEqual([]);
      });
    }
  }
});

it('keeps a recoloured danger button readable at rest, on hover and while pressed', () => {
  for (const base of Object.values(kits)) {
    const kit = recolorKit(base, { accent: '#0E9384', status: { danger: '#C0392B' } });
    for (const contrast of ['standard', 'more'] as const) {
      const colors = kitColors(kit, { contrast });
      for (const scheme of ['light', 'dark'] as const) {
        const label = parseHex(colors['on-danger']![scheme].hex);
        for (const fill of ['danger', 'danger-hover', 'danger-pressed']) {
          expect(contrastRatio(label, parseHex(colors[fill]![scheme].hex))).toBeGreaterThanOrEqual(contrast === 'more' || kit.contrast === 'high' ? 7 : 4.5);
        }
      }
    }
  }
});
