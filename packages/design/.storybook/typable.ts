import { buildTokens, type AbleKit } from '../src/index';

/**
 * The Typable alpha fonts. They are not in this repository: Storybook serves
 * them from the folder named by `TYPABLE_FONTS` (see main.ts), and the Fonts
 * switch is in the toolbar only when that is set.
 */
declare const __TYPABLE_FONTS__: boolean;
export const typableAvailable = typeof __TYPABLE_FONTS__ !== 'undefined' && __TYPABLE_FONTS__;

const FAMILIES = {
  typable: ['Typable Sans', 'TypableSans'],
  'typable-luxe': ['Typable Luxe Sans', 'TypableLuxeSans'],
  'typable-technical': ['Typable Technical Sans', 'TypableTechnicalSans'],
} as const;

export type Fonts = 'system' | keyof typeof FAMILIES;

/**
 * Sets Typable Sans in place of the system sans, everywhere a kit applies:
 * overlays and stories with a kit of their own too. The mono stays the
 * system's until Typable Mono is drawn. The kit's optical tracking is made
 * for system fonts, and Typable spaces itself by optical size, so tracking on
 * sans text goes to zero; mono labels keep theirs.
 */
export function typableCss(fonts: Fonts, kit: AbleKit): string {
  if (fonts === 'system') return '';
  if (!typableAvailable) throw new Error('The Typable fonts are not served. Start Storybook with TYPABLE_FONTS=<folder of the woff2 files>.');
  const [family, file] = FAMILIES[fonts];
  const { vars } = buildTokens(kit);
  const monoLabels = vars['--able-label-font']?.includes('mono');
  const tracking = Object.keys(vars).filter((name) => name.endsWith('tracking') && !(monoLabels && /label|overline/.test(name)));
  const rules = [
    `--able-font-sans: '${family}', ${kit.web.fonts.sans} !important`,
    `--able-font-display: '${family}', ${kit.web.fonts.display} !important`,
    ...tracking.map((name) => `${name}: 0em !important`),
  ];
  return `@font-face { font-family: '${family}'; src: url('./typable/${file}-latin.woff2') format('woff2'); font-weight: 100 900; font-display: block; }
[data-able-kit], [data-able-tokens], [data-able-density] { ${rules.join('; ')}; }`;
}
