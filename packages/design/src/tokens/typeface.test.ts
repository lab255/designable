import { describe, expect, expectTypeOf, it } from 'vitest';
import { buildTokens, createKit, kitRootProps, kits, renderTokens, type KitOptions, type Typeface, type WebKit } from '../index';
import { toAluminiumToml } from '../engine/aluminium';

const faces = [
  ['able', 'Sans'],
  ['able-luxe', 'Luxe Sans'],
  ['able-technical', 'Technical Sans'],
] as const;

describe('web typeface', () => {
  it('exposes the same option on the kit and the web settings', () => {
    expectTypeOf<Typeface>().toEqualTypeOf<'system' | 'able' | 'able-luxe' | 'able-technical'>();
    expectTypeOf<KitOptions['typeface']>().toEqualTypeOf<Typeface | undefined>();
    expectTypeOf<WebKit['typeface']>().toEqualTypeOf<Typeface | undefined>();
  });

  it('treats an unknown name as the system fonts', () => {
    const kit = createKit({ typeface: 'typable' as Typeface });
    expect(JSON.stringify(kit)).toBe(JSON.stringify(createKit()));
  });

  it('keeps every system kit, id, scope and token sheet byte-identical', () => {
    for (const kit of Object.values(kits)) {
      const { language, purpose } = kit;
      for (const options of [{}, { web: { typeface: 'system' } }, { typeface: 'system', web: { typeface: 'able' } }] as const) {
        const system = createKit({ language, purpose, ...options });
        expect(JSON.stringify(system)).toBe(JSON.stringify(kit));
        expect(system.web).not.toHaveProperty('typeface');
        expect(kitRootProps(system)).toEqual(kitRootProps(kit));
        expect(buildTokens(system).id).toBe(buildTokens(kit).id);
        expect(renderTokens(system)).toBe(renderTokens(kit));
        expect(renderTokens(system)).not.toMatch(/Typable|Able Type|GRAD/);
      }
    }
  });

  it.each(faces)('%s keeps both names, mono, numeric features and density through JSON', (typeface, name) => {
    for (const kit of Object.values(kits)) {
      const { language, purpose } = kit;
      const chosen = createKit({ language, purpose, typeface });
      expect(chosen).toEqual(createKit({ language, purpose, web: { typeface } }));
      expect(chosen.web.typeface).toBe(typeface);
      expect(toAluminiumToml(chosen)).toBe(toAluminiumToml(kit));
      const clone = JSON.parse(JSON.stringify(chosen));
      const { vars, id, densityVars } = buildTokens(clone);
      expect(id).not.toBe(buildTokens(kit).id);
      expect(renderTokens(clone)).toBe(renderTokens(chosen));
      expect(kitRootProps(clone, { scope: 'tokens' })['data-able-typeface']).toBe(typeface);
      expect(kitRootProps(kit)['data-able-typeface']).toBeUndefined();
      for (const role of ['sans', 'display'] as const) {
        expect(vars[`--able-font-${role}`]).toBe(`"Able Type ${name}", "Typable ${name}", ${kit.web.fonts[role]}`);
      }
      expect(vars['--able-font-mono']).toBe(kit.web.fonts.mono);
      expect(vars['--able-numeric']).toBe(language === 'technical' || purpose === 'machine' ? 'tabular-nums' : 'normal');
      for (const [token, value] of Object.entries(vars)) {
        if (!token.endsWith('-tracking')) continue;
        const mono = language === 'technical' && /label|overline/.test(token);
        expect(value, token).toBe(mono ? buildTokens(kit).vars[token] : '0em');
      }
      for (const region of Object.values(densityVars)) {
        expect(region['--able-text-body-tracking']).toBe('0em');
        expect(region['--able-text-control-small-tracking']).toBe('0em');
        expect(region['--able-text-body']).toContain('var(--able-font-sans)');
      }
    }
  });

  it('keeps explicit overrides local to their stack and respects display tracking', () => {
    const base = buildTokens(createKit()).vars;
    const sans = buildTokens(createKit({ typeface: 'able', web: { fonts: { sans: 'Example' } } }));
    expect(sans.vars['--able-font-sans']).toBe('Example');
    for (const role of ['title1', 'caption', 'lead', 'overline']) {
      const token = `--able-text-${role}-tracking`;
      expect(sans.vars[token]).toBe(base[token]);
    }
    expect(sans.vars['--able-label-tracking']).toBe(base['--able-label-tracking']);
    expect(sans.densityVars.compact['--able-text-body-tracking']).toBe(base['--able-text-callout-tracking']);
    expect(sans.vars['--able-text-display1-tracking']).toBe('0em');
    const display = buildTokens(createKit({ typeface: 'able', web: { fonts: { display: 'Example', mono: 'Code' } } })).vars;
    expect(display['--able-font-display']).toBe('Example');
    expect(display['--able-font-mono']).toBe('Code');
    expect(display['--able-text-display2-tracking']).toBe(base['--able-text-display2-tracking']);
    expect(display['--able-text-readout-tracking']).toBe(base['--able-text-readout-tracking']);
    expect(display['--able-text-title1-tracking']).toBe('0em');
    const custom = createKit({ typeface: 'able-luxe', web: { typeface: 'able', display: { tracking: 0.012 } } });
    expect(custom.web.typeface).toBe('able-luxe');
    expect(buildTokens(custom).vars['--able-text-display3-tracking']).toBe('0.012em');
  });
});
