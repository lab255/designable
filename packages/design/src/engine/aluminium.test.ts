import { describe, expect, it } from 'vitest';

import { fromAluminiumKit, toAluminiumKit, toAluminiumToml } from './aluminium';
import { buildTheme } from './build';
import { kitFor, loadGolden } from './__golden__/load';
import {
  BUILTIN_KIT_NAMES,
  aluminium,
  builtinKit,
  defaultKit,
  defineKit,
  fluent,
  graphite,
  paper,
  sorbet,
} from './kit';

const golden = loadGolden();
const entries = golden.kits.map((k) => [k.id, k] as const);

describe('built-in kits', () => {
  it.each([
    ['aluminium', aluminium],
    ['graphite', graphite],
    ['sorbet', sorbet],
    ['paper', paper],
    ['fluent', fluent],
    ['default', () => defaultKit('Custom')],
  ] as const)('%s has the values of the Rust built-in', (id, make) => {
    const entry = golden.kits.find((k) => k.id === id);
    expect(entry?.builtin).toBe(true);
    expect(toAluminiumKit(make())).toEqual(entry?.kit);
  });

  it('builtinKit returns fresh copies', () => {
    for (const name of BUILTIN_KIT_NAMES) {
      const a = builtinKit(name);
      const b = builtinKit(name);
      expect(a).toEqual(b);
      expect(a).not.toBe(b);
      expect(a.neutral).not.toBe(b.neutral);
    }
  });

  it('defaultKit names the kit', () => {
    expect(defaultKit().name).toBe('Custom');
    expect(defaultKit('Brand').name).toBe('Brand');
    expect(defineKit()).toEqual(defaultKit());
  });
});

describe.each(entries)('wire form of %s', (_id, entry) => {
  it('toAluminiumKit is exactly what serde writes', () => {
    expect(toAluminiumKit(kitFor(entry))).toEqual(entry.kit);
  });

  it('round-trips through fromAluminiumKit', () => {
    const kit = fromAluminiumKit(entry.kit);
    expect(toAluminiumKit(kit)).toEqual(entry.kit);
    expect(fromAluminiumKit(toAluminiumKit(kit))).toEqual(kit);
    expect(buildTheme(kit)).toEqual(buildTheme(kitFor(entry)));
  });

  it('toAluminiumToml is byte-identical to DesignKit::to_toml', () => {
    expect(toAluminiumToml(kitFor(entry))).toBe(entry.toml);
  });
});

describe('fromAluminiumKit', () => {
  it('takes defaults for missing fields, as a partial TOML kit does', () => {
    const kit = fromAluminiumKit({
      name: 'Tangerine',
      accent: '#e8590c',
      density: 'comfortable',
      radius: { base: 10.0 },
      type_scale: { ratio: 1.25 },
    });
    expect(kit).toEqual(
      defineKit({
        name: 'Tangerine',
        accent: '#E8590C',
        density: 'comfortable',
        radius: { base: 10 },
        typeScale: { ratio: 1.25 },
      }),
    );
    const sys = fromAluminiumKit({ accent: 'System', density: { factor: 1.1 } });
    expect(sys.accent).toBe('system');
    expect(sys.density).toBe(1.1);
  });
});

describe('toAluminiumToml', () => {
  it('keeps top-level values ahead of every table', () => {
    const lines = toAluminiumToml(defineKit({ density: 1.25 })).split('\n');
    const firstTable = lines.findIndex((l) => l.startsWith('['));
    const topKeys = lines.slice(0, firstTable).filter((l) => l !== '');
    expect(topKeys.map((l) => l.split(' = ')[0])).toEqual([
      'name',
      'accent',
      'control_height',
      'fit_hit_target',
      'elevation',
      'contrast',
    ]);
    expect(lines).toContain('[density]');
    expect(lines).toContain('factor = 1.25');
  });

  it('writes floats as floats and weights as integers', () => {
    const toml = toAluminiumToml(defineKit({ controlHeight: 30, typeScale: { regular: 450 } }));
    expect(toml).toContain('control_height = 30.0\n');
    expect(toml).toContain('regular = 450\n');
    expect(toml).toContain('cubic_bezier = [0.2, 0.0, 0.0, 1.0]\n');
  });

  it('omits unset colours and writes set ones as upper-case hex', () => {
    const toml = toAluminiumToml(
      defineKit({ status: { danger: '#d7263d' }, focusRing: { color: '#00e5ff80' } }),
    );
    expect(toml).toContain('[status]\ndanger = "#D7263D"\n');
    expect(toml).not.toContain('warning');
    expect(toml).toContain('color = "#00E5FF80"\n');
  });

  it('escapes names', () => {
    expect(toAluminiumToml(defineKit({ name: 'a "b"' }))).toContain(`name = 'a "b"'\n`);
    expect(toAluminiumToml(defineKit({ name: `it's "x"` }))).toContain(
      'name = "it\'s \\"x\\""\n',
    );
    expect(toAluminiumToml(defineKit({ name: 'two\nlines' }))).toContain('name = "two\\nlines"\n');
  });
});
