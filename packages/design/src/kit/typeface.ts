/** The web sans and display families. Loading the face is up to the host. */
export type Typeface = 'system' | 'able' | 'able-luxe' | 'able-technical';

// Keep the alpha names as fallbacks while hosts migrate to Able Type.
export const families = {
  able: 'Sans',
  'able-luxe': 'Luxe Sans',
  'able-technical': 'Technical Sans',
} as const;

export function prefix(typeface?: Typeface) {
  // An unknown name, from untyped code, means the system fonts.
  if (!typeface || !Object.hasOwn(families, typeface)) return '';
  const family = families[typeface as keyof typeof families];
  return `"Able Type ${family}", "Typable ${family}", `;
}
