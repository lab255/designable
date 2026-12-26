import { families } from '../src/kit/typeface';

// Storybook serves the alpha package's woff2 directory at /typable. Declare
// all three faces so specimens can compare them independently of the toolbar.
export const alphaFamilies = Object.fromEntries(Object.entries(families).map(([key, name]) => [key, `Typable ${name}`]));
export const typableCss = Object.values(alphaFamilies).map(family => {
  const file = family.replaceAll(' ', '');
  return `@font-face {
    font-family: "${family}";
    src: url("./typable/${file}%5Bwght,opsz,GRAD%5D.woff2") format("woff2");
    font-weight: 100 900;
    font-display: block;
  }`;
}).join('\n');
