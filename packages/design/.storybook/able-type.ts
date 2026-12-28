import { families } from '../src/kit/typeface';

// Storybook serves the font package's woff2 directory at /able-type. Declare
// every face so specimens can compare them independently of the toolbar.
export const typeFamilies = Object.fromEntries(Object.entries(families).map(([key, name]) => [key, `Able Type ${name}`]));
export const typeCss = Object.values(typeFamilies).flatMap(family => ['normal', 'italic'].map(style => {
  const file = family.replaceAll(' ', '') + (style === 'italic' ? '-Italic' : '');
  return `@font-face {
    font-family: "${family}";
    src: url("./able-type/${file}%5Bwght,opsz,GRAD%5D.woff2") format("woff2");
    font-weight: 100 900;
    font-style: ${style};
    font-display: block;
  }`;
})).join('\n');
