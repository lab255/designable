import { buildTokens, createKit, kitRootProps, type AbleKit, type Language, type Scheme } from '@able.online/design';

/** One brand accent on two different grounds. */
const brand = { purpose: 'marketing', accent: '#0A6C94' } as const;

const SYSTEM = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const kits: Record<Language, AbleKit> = {
  technical: createKit({
    ...brand,
    name: 'Tarnwell technical',
    language: 'technical',
    canvas: { light: '#FFFFFF', dark: '#0B0D10' },
    texture: { kind: 'dots', page: false },
    web: { fonts: { sans: `var(--font-technical), ${SYSTEM}`, display: `var(--font-technical), ${SYSTEM}` } },
  }),
  friendly: createKit({
    ...brand,
    name: 'Tarnwell friendly',
    language: 'friendly',
    canvas: { light: '#FBF8F3', dark: '#15130F' },
    texture: 'grain',
    web: { fonts: { sans: `var(--font-friendly), ${SYSTEM}`, display: `var(--font-friendly), ${SYSTEM}` } },
  }),
};

/** Use the resolved colours, including any adjustments for contrast. */
export const themeColors = {
  technical: buildTokens(kits.technical).theme.colors.windowBackground,
  friendly: buildTokens(kits.friendly).theme.colors.windowBackground,
};

export interface Appearance {
  language: Language;
  scheme: Scheme;
}

export const defaultAppearance: Appearance = { language: 'friendly', scheme: 'auto' };

export const STORAGE_KEY = 'tarnwell-appearance';

/** The attributes `<html>` carries for an appearance. */
export function rootAttributes({ language, scheme }: Appearance) {
  // Keep the key when a look has no page texture so switching removes it.
  const attrs = kitRootProps(kits[language], { scheme, paint: true });
  return { ...attrs, 'data-able-texture': attrs['data-able-texture'] };
}

/**
 * Runs in `<head>`, before anything is painted: the address bar wins, then
 * what was chosen last time, then the default. Pages stay static, and the
 * first frame is already in the right kit. It also marks the document as
 * scripted, so the few things that need a script can step aside without one.
 */
export function appearanceScript(): string {
  const roots = { technical: rootAttributes({ language: 'technical', scheme: 'auto' }), friendly: rootAttributes({ language: 'friendly', scheme: 'auto' }) };
  return `(function(){var d=document.documentElement;d.dataset.js='';try{
var r=${JSON.stringify(roots)},colors=${JSON.stringify(themeColors)},k='${STORAGE_KEY}',q=new URLSearchParams(location.search),s={};
try{s=JSON.parse(localStorage.getItem(k))||{}}catch(e){}
var l=q.get('language'),c=q.get('scheme');if(c==='system')c='auto';
if(!Object.hasOwn(r,l))l=Object.hasOwn(r,s.language)?s.language:'${defaultAppearance.language}';
var ok={auto:1,light:1,dark:1};if(!Object.hasOwn(ok,c))c=Object.hasOwn(ok,s.scheme)?s.scheme:'${defaultAppearance.scheme}';
if(!r[l]['data-able-texture'])d.removeAttribute('data-able-texture');
for(var a in r[l])d.setAttribute(a,r[l][a]);d.setAttribute('data-able-scheme',c);
document.querySelectorAll('meta[data-theme]').forEach(function(m){m.content=colors[l][m.dataset.theme]});
try{localStorage.setItem(k,JSON.stringify({language:l,scheme:c}))}catch(e){}
}catch(e){}})()`;
}
