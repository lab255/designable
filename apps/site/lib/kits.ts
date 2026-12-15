import { createKit, kitRootProps, type AbleKit, type Language, type Scheme } from '@able.online/design';

/** One brand, one accent. Everything else about the two looks comes from the language dial. */
const brand = { purpose: 'marketing', accent: '#0A6C94' } as const;

const SYSTEM = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

export const kits: Record<Language, AbleKit> = {
  technical: createKit({
    ...brand,
    name: 'Tarnwell technical',
    language: 'technical',
    web: { fonts: { sans: `var(--font-technical), ${SYSTEM}`, display: `var(--font-technical), ${SYSTEM}` } },
  }),
  friendly: createKit({
    ...brand,
    name: 'Tarnwell friendly',
    language: 'friendly',
    web: { fonts: { sans: `var(--font-friendly), ${SYSTEM}`, display: `var(--font-friendly), ${SYSTEM}` } },
  }),
};

export interface Appearance {
  language: Language;
  scheme: Scheme;
}

export const defaultAppearance: Appearance = { language: 'friendly', scheme: 'auto' };

export const STORAGE_KEY = 'tarnwell-appearance';

/** The attributes `<html>` carries for an appearance. */
export function rootAttributes({ language, scheme }: Appearance) {
  return kitRootProps(kits[language], { scheme, paint: true });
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
var r=${JSON.stringify(roots)},k='${STORAGE_KEY}',q=new URLSearchParams(location.search),s={};
try{s=JSON.parse(localStorage.getItem(k))||{}}catch(e){}
var l=q.get('language'),c=q.get('scheme');if(c==='system')c='auto';
if(!r[l])l=r[s.language]?s.language:'${defaultAppearance.language}';
var ok={auto:1,light:1,dark:1};if(!ok[c])c=ok[s.scheme]?s.scheme:'${defaultAppearance.scheme}';
for(var a in r[l])d.setAttribute(a,r[l][a]);d.setAttribute('data-able-scheme',c);
try{localStorage.setItem(k,JSON.stringify({language:l,scheme:c}))}catch(e){}
}catch(e){}})()`;
}
