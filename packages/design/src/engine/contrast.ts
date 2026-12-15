/**
 * The contrast assertion: which token pairs must contrast, and by how much.
 * A port of the kit-relevant part of Aluminium's
 * `crates/aluminium-core/src/theme/kit/contrast.rs` (kits never claim a
 * platform's native exceptions, and the web has no system colours, so
 * those parts have no counterpart here).
 */

import type { ColorTokenName, ResolvedTheme } from './build';
import type { Rgba } from './color';
import { composite, contrastRatio, parseHex, rgb } from './color';

/**
 * How text or a part of the UI is used, which sets its minimum contrast.
 *  - `text`: body text, 4.5:1 (7:1 at high contrast).
 *  - `secondaryText`: secondary text and links at body size, 4.5:1.
 *  - `textOnFill`: text on an accent or selection fill, 4.5:1.
 *  - `largeText`: 3:1 (4.5:1 at high contrast).
 *  - `graphic`: non-text UI that must be seen, 3:1.
 */
export type ContrastClass = 'text' | 'secondaryText' | 'textOnFill' | 'largeText' | 'graphic';

/** The minimum ratio for `contrastClass`, at standard or high contrast. */
export function minimumContrast(contrastClass: ContrastClass, high: boolean): number {
  switch (contrastClass) {
    case 'text':
      return high ? 7.0 : 4.5;
    case 'secondaryText':
    case 'textOnFill':
      return 4.5;
    case 'largeText':
      return high ? 4.5 : 3.0;
    case 'graphic':
      return 3.0;
  }
}

/** The pairs every theme is checked on: [foreground, background, class]. */
export const CONTRAST_PAIRS: readonly (readonly [ColorTokenName, ColorTokenName, ContrastClass])[] =
  [
    ['label', 'windowBackground', 'text'],
    ['label', 'controlBackground', 'text'],
    ['label', 'elevatedBackground', 'text'],
    ['label', 'groupBackground', 'text'],
    ['label', 'sidebarBackground', 'text'],
    ['label', 'dangerBackground', 'text'],
    ['label', 'warningBackground', 'text'],
    ['label', 'successBackground', 'text'],
    ['label', 'infoBackground', 'text'],
    ['secondaryLabel', 'windowBackground', 'secondaryText'],
    ['secondaryLabel', 'controlBackground', 'secondaryText'],
    ['secondaryLabel', 'groupBackground', 'secondaryText'],
    ['link', 'windowBackground', 'secondaryText'],
    ['link', 'controlBackground', 'secondaryText'],
    ['onAccent', 'accent', 'textOnFill'],
    ['selectedLabel', 'selectedBackground', 'textOnFill'],
    ['focusRing', 'windowBackground', 'graphic'],
    ['focusRing', 'controlBackground', 'graphic'],
    ['accent', 'windowBackground', 'graphic'],
    ['strongBorder', 'controlBackground', 'graphic'],
    ['danger', 'controlBackground', 'graphic'],
    ['success', 'controlBackground', 'graphic'],
    ['info', 'controlBackground', 'graphic'],
    ['accentText', 'windowBackground', 'secondaryText'],
    ['accentText', 'controlBackground', 'secondaryText'],
    ['accentText', 'groupBackground', 'secondaryText'],
  ];

/** A token pair below its minimum contrast. */
export interface ContrastIssue {
  foreground: ColorTokenName;
  background: ColorTokenName;
  appearance: 'light' | 'dark';
  /** Whether the theme was resolved at high contrast. */
  highContrast: boolean;
  class: ContrastClass;
  /** The measured ratio, after compositing translucent colours. */
  ratio: number;
  minimum: number;
}

/**
 * A pair's colours as the theme shows them: the window background over
 * white or black, any other background over the window, and the foreground
 * over its background. Returns [foreground, background], both opaque.
 */
export function measuredPair(
  theme: Pick<ResolvedTheme, 'colors' | 'highContrast'>,
  appearance: 'light' | 'dark',
  high: boolean,
  fg: ColorTokenName,
  bg: ColorTokenName,
): [Rgba, Rgba] {
  const concrete = (token: ColorTokenName): Rgba => {
    const pair = (high ? theme.highContrast[token] : undefined) ?? theme.colors[token];
    return parseHex(pair[appearance]);
  };
  const base = appearance === 'dark' ? rgb(0, 0, 0) : rgb(255, 255, 255);
  const window = composite(concrete('windowBackground'), base);
  const bgColor = bg === 'windowBackground' ? window : composite(concrete(bg), window);
  return [composite(concrete(fg), bgColor), bgColor];
}

/**
 * Check every pair in `CONTRAST_PAIRS` in light and dark, at standard and
 * high contrast, and return the pairs below their minimum.
 */
export function contrastIssues(
  theme: Pick<ResolvedTheme, 'colors' | 'highContrast'>,
): ContrastIssue[] {
  const issues: ContrastIssue[] = [];
  for (const high of [false, true]) {
    for (const appearance of ['light', 'dark'] as const) {
      for (const [fg, bg, contrastClass] of CONTRAST_PAIRS) {
        const [fgColor, bgColor] = measuredPair(theme, appearance, high, fg, bg);
        const ratio = contrastRatio(fgColor, bgColor);
        const minimum = minimumContrast(contrastClass, high);
        // A hair of tolerance for 8-bit rounding.
        if (ratio + 1e-3 >= minimum) continue;
        issues.push({
          foreground: fg,
          background: bg,
          appearance,
          highContrast: high,
          class: contrastClass,
          ratio,
          minimum,
        });
      }
    }
  }
  return issues;
}
