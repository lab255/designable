import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { composite, contrastRatio, parseHex } from '../engine/color';
import { createKit, kits } from '../kit/kit';
import { kitColors } from './colors';

const ACCENTS = ['#2456E6', '#FFD400', '#B6F000', '#A5F3FC', '#FFC0CB', '#00C2A8', '#FF7A00', '#111111', '#FFFFFF', '#808080', '#7C3AED', '#0B3D2E', '#1C79C4', '#F5F5DC', '#3B0764', '#00FF00', '#FF0000', '#0000FF'];
const SURFACES = ['window-background', 'control-background', 'elevated-background', 'group-background', 'sidebar-background', 'surface-raised', 'surface-overlay', 'surface-dialog'];
const STATES = ['', '-hover', '-pressed'] as const;

describe.each(Object.entries(kits))('accent-indicator, %s', (_name, { language, purpose }) => {
  it.each(ACCENTS)('%s shows on every surface and carries its mark', (accent) => {
    for (const contrast of ['standard', 'more'] as const) {
      const kit = createKit({ language, purpose, accent });
      const colors = kitColors(kit, { contrast });
      const textMin = contrast === 'more' || kit.contrast === 'high' ? 7 : 4.5;
      for (const scheme of ['light', 'dark'] as const) {
        const hex = (token: string) => colors[token]![scheme].hex;
        const c = (token: string) => parseHex(hex(token));
        const nested = SURFACES.flatMap((top) => SURFACES.map((under) => composite(c(top), composite(c(under), c('window-background')))));
        const backgrounds = [...nested, ...nested.map((bg) => composite(c('accent-subtle'), bg))];
        const worst = (token: string) => Math.min(...backgrounds.map((bg) => contrastRatio(c(token), bg)));
        const where = `${contrast} ${scheme}`;

        for (const state of STATES) {
          expect(worst(`accent-indicator${state}`), `${where} fill${state}`).toBeGreaterThanOrEqual(3);
          expect(contrastRatio(c('on-accent-indicator'), c(`accent-indicator${state}`)), `${where} mark${state}`).toBeGreaterThanOrEqual(textMin);
        }
        if (worst('accent') >= 3) {
          for (const state of STATES) expect(hex(`accent-indicator${state}`), `${where} unchanged${state}`).toBe(hex(`accent${state}`));
          expect(hex('on-accent-indicator'), where).toBe(hex('on-accent'));
        } else {
          // No further than it has to go.
          expect(worst('accent-indicator'), `${where} moved too far`).toBeLessThan(3.15);
        }
        // An outlined control on a selected row, at rest, pointed at or held.
        if (textMin === 7) {
          const row = nested.map((bg) => composite(c('accent-subtle'), bg));
          const rows = [...backgrounds, ...row.flatMap((bg) => [composite(c('fill-hover'), bg), composite(c('fill-pressed'), bg)])];
          expect(Math.min(...rows.map((bg) => contrastRatio(c('outline-border'), bg))), `${where} outline`).toBeGreaterThanOrEqual(3);
        } else expect(hex('outline-border'), `${where} outline`).toBe(hex('border'));
        // The tab indicator takes the text colour, and focus has a colour of its own.
        expect(worst('accent-text'), `${where} tab indicator`).toBeGreaterThanOrEqual(3);
        expect(worst('focus-ring'), `${where} focus ring`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

it('the accent itself is only used where something else identifies the part', () => {
  // Solid buttons have a label; the others are illustration.
  const allowed = ['react/button/Button.css', 'marketing/hero/Hero.css', 'marketing/media/Artwork.css', 'marketing/feature-story/FeatureStory.css'];
  const src = resolve(import.meta.dirname, '..');
  const raw = readdirSync(src, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.css') && /var\(--able-color-accent(-hover|-pressed)?\)/.test(readFileSync(join(src, file), 'utf8')))
    .map((file) => file.split('\\').join('/'));
  expect(raw.sort()).toEqual(allowed.sort());
});
