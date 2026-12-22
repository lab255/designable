import { describe, expect, it } from 'vitest';
import { buildTheme, resolveColors, statusFills, type ColorTokenName } from '../engine/build';
import { composite, contrastRatio, parseHex } from '../engine/color';
import { createKit, kits } from '../kit/kit';
import { kitColors } from './colors';

const ACCENTS = ['#2456E6', '#1C79C4', '#FFD400', '#B6F000', '#A5F3FC', '#F5F5DC', '#00C2A8', '#808080', '#111111', '#3B0764'];
const SURFACES = ['window-background', 'control-background', 'elevated-background', 'group-background', 'sidebar-background', 'surface-raised', 'surface-overlay', 'surface-dialog'];
const STATUS = ['danger', 'warning', 'success', 'info'] as const;

/** Web tokens that must be Aluminium's value to the last digit. */
const SAME: Record<string, ColorTokenName> = {
  label: 'label', 'secondary-label': 'secondaryLabel', link: 'link', 'accent-text': 'accentText',
  accent: 'accent', 'on-accent': 'onAccent', 'selected-background': 'selectedBackground', 'selected-label': 'selectedLabel',
  'fill-hover': 'fillHover', 'fill-pressed': 'fillPressed',
  // The web has a token for each use of a status colour; Aluminium's one is the text.
  'danger-text': 'danger', 'warning-text': 'warning', 'success-text': 'success', 'info-text': 'info',
};

const cases = Object.entries(kits).flatMap(([name, { language, purpose }]) => ACCENTS.map((accent) => [name, accent, createKit({ language, purpose, accent })] as const));

describe.each(cases)('%s, accent %s', (_name, _accent, kit) => {
  for (const contrast of ['standard', 'more'] as const) {
    const high = contrast === 'more' || kit.contrast === 'high';

    it(`shares its text, accent and washes with Aluminium (${contrast})`, () => {
      const web = kitColors(kit, { contrast });
      for (const scheme of ['light', 'dark'] as const) {
        const native = resolveColors(buildTheme(kit), scheme, high);
        for (const [token, name] of Object.entries(SAME)) expect(web[token]![scheme].hex, `${token} ${scheme}`).toBe(native[name]);
      }
    });

    if (high) {
      it(`its fills show against the page and carry their labels (${contrast})`, () => {
        const colors = kitColors(kit, { contrast });
        const failures: string[] = [];
        for (const scheme of ['light', 'dark'] as const) {
          const c = (token: string) => parseHex(colors[token]![scheme].hex);
          for (const [fill, label] of [['accent', 'on-accent'], ['selected-background', 'selected-label'], ...STATUS.map((status) => [status, `on-${status}`])] as const) {
            for (const surface of SURFACES) {
              for (const under of SURFACES) {
                const ratio = contrastRatio(c(fill!), composite(c(surface), composite(c(under), c('window-background'))));
                if (ratio < 3) failures.push(`${fill} on ${surface}: ${ratio.toFixed(2)} (${scheme})`);
              }
            }
            const ratio = contrastRatio(c(label!), c(fill!));
            if (ratio < 7) failures.push(`${label} on ${fill}: ${ratio.toFixed(2)} (${scheme})`);
          }
        }
        expect(failures).toEqual([]);
      });
    }
  }
});

describe('status fills', () => {
  // `danger`, `warning`, `success` and `info` are the one deliberate difference.
  // Aluminium solves its token as text; used as a fill, that is too dark in
  // light and a pale pink in dark. If this changes, change the note in
  // docs/ADOPTION.md ("Beside a native app") and native/README.md with it.
  it.each(Object.entries(kits))('%s: fills are the status colours, not the text', (_name, kit) => {
    const web = kitColors(kit);
    const fills = statusFills(kit);
    for (const scheme of ['light', 'dark'] as const) {
      const native = resolveColors(buildTheme(kit), scheme, kit.contrast === 'high');
      for (const status of STATUS) {
        if (kit.contrast !== 'high') expect(web[status]![scheme].hex).toBe(fills[status][scheme]);
        expect(web[status]![scheme].hex, `${status} ${scheme}`).not.toBe(native[status]);
      }
    }
  });

  it('keeps the house values', () => {
    const at = (contrast: 'standard' | 'more') => Object.fromEntries(STATUS.map((status) => {
      const { light, dark } = kitColors(kits['friendly-product'], { contrast })[status]!;
      return [status, `${light.hex} ${dark.hex}`];
    }));
    expect(at('standard')).toMatchInlineSnapshot(`
      {
        "danger": "#D63331 #FF7266",
        "info": "#1475C6 #52A9FE",
        "success": "#00843C #53BE70",
        "warning": "#A16500 #E19000",
      }
    `);
    expect(at('more')).toMatchInlineSnapshot(`
      {
        "danger": "#B40013 #FF7266",
        "info": "#005A9E #52A9FE",
        "success": "#00662D #53BE70",
        "warning": "#7D4D00 #E19000",
      }
    `);
  });
});

it('allows the four web labels to move for texture while native colours stay flat', () => {
  const kit = createKit({ texture: 'dots' });
  const web = kitColors(kit);
  const theme = buildTheme(kit);
  expect(theme).toEqual(buildTheme(createKit()));
  for (const scheme of ['light', 'dark'] as const) {
    const native = resolveColors(theme, scheme);
    const ink = parseHex(web['texture-ink']![scheme].hex);
    for (const ground of [native.windowBackground, native.groupBackground]) {
      const peak = composite(ink, parseHex(ground));
      for (const token of ['label', 'secondary-label', 'tertiary-label', 'placeholder']) {
        expect(contrastRatio(parseHex(web[token]![scheme].hex), peak)).toBeGreaterThanOrEqual(token === 'label' ? 7 : 4.5);
      }
    }
  }
  expect(web.placeholder!.dark.hex).not.toBe(theme.colors.placeholder.dark);
});
