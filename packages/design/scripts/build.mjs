// Builds the package: bundled ESM per entry, type declarations, and CSS.
import { build } from 'esbuild';
import ts from 'typescript';
import { bundle, transform } from 'lightningcss';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
// Build beside dist and swap at the end, so a failed build (a type error, say)
// never leaves consumers without a package.
const dist = resolve(root, 'dist');
const out = resolve(root, `.dist-${process.pid}`);
process.on('exit', () => rmSync(out, { recursive: true, force: true }));
rmSync(out, { recursive: true, force: true });
mkdirSync(resolve(out, 'themes'), { recursive: true });

const shared = {
  bundle: true,
  sourcemap: true,
  format: 'esm',
  target: 'es2022',
  platform: 'neutral',
  outdir: out,
  jsx: 'automatic',
  packages: 'external',
  logLevel: 'warning',
};

// A dynamic useMessages(name) needs the entire catalogue. Specialise literal
// lookups in library code so the consumer can shake each namespace separately.
// Leave the public hook (including dynamic names) and declarations intact.
const messages = resolve(root, 'src/react/messages');
const specialise = {
  name: 'static-components',
  setup(builder) {
    builder.onLoad({ filter: /\.tsx?$/ }, ({ path }) => {
      let source = readFileSync(path, 'utf8');
      const loader = path.endsWith('.tsx') ? 'tsx' : 'ts';
      // An assignment to an exported function keeps that control alive in
      // unrelated bundles. Attach the same metadata to the same function in
      // a removable initialiser. The declaration still comes from the source.
      // The object stays inside withGhostValue: webpack doesn't treat a call
      // as pure when an argument is an object literal.
      const mark = /^(\w+)\.ghostValue = ('text'|'position') as const;$/m.exec(source);
      if (mark) {
        const [assignment, name, kind] = mark;
        const from = relative(dirname(path), resolve(root, 'src/react')).split(sep).join('/');
        source = source.replace(`export function ${name}`, `function ${name}`).replace(assignment,
          `const marked${name} = /* @__PURE__ */ withGhostValue(${name}, ${kind}); export { marked${name} as ${name} };`);
        source += `
import { withGhostValue } from './${from}/withGhostValue';`;
      }
      if (dirname(path) === messages || !/useMessages|enMessages/.test(source)) return { contents: source, loader };
      const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest);
      const edits = [];
      function visit(node) {
        if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) &&
            node.expression.text === 'useMessages' && ts.isStringLiteral(node.arguments[0])) {
          const name = node.arguments[0];
          edits.push([node.getStart(file), name.end, `useNamespace(${name.getText(file)}, ableDefaults.${name.text}`]);
        }
        if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'enMessages') {
          const name = node.name.text;
          edits.push([node.getStart(file), node.end, `ableDefaults.${name}.${name}`]);
        }
        ts.forEachChild(node, visit);
      }
      visit(file);
      if (!edits.length) return { contents: source, loader };
      let contents = source;
      for (const [start, end, value] of edits.reverse()) contents = contents.slice(0, start) + value + contents.slice(end);
      // Keep the leading directive and keep local paths out of sourcesContent.
      const from = relative(dirname(path), messages).split(sep).join('/');
      contents += `
import { useNamespace } from './${from}/Messages';
import * as ableDefaults from './${from}/catalogue';`;
      return { contents, loader };
    });
  },
};

// One graph shares the engine and its cache. Only the four public React
// entries carry a client directive, preserved by esbuild from the source.
const { metafile } = await build({
  ...shared,
  entryPoints: {
    index: resolve(root, 'src/index.ts'),
    aluminium: resolve(root, 'src/engine/aluminium.ts'),
    react: resolve(root, 'src/react/index.ts'),
    marketing: resolve(root, 'src/marketing/index.ts'),
    machine: resolve(root, 'src/machine/index.ts'),
    agent: resolve(root, 'src/agent/index.ts'),
  },
  splitting: true,
  chunkNames: 'chunks/[name]-[hash]',
  plugins: [specialise],
  metafile: true,
});

// Declarations.
execFileSync(
  resolve(root, '../../node_modules/.bin/tsc'),
  ['-p', resolve(root, 'tsconfig.build.json'), '--outDir', resolve(out, 'types')],
  { stdio: 'inherit', cwd: root },
);

// CSS. One file per family and one that is their sum. `core` carries the house
// kit's tokens as the fallback, so components render even with no provider.
const { kitCss, kits, defaultKit } = await import(pathToFileURL(resolve(out, 'index.js')).href);
// The layer order opens every file, word for word. The bundler would otherwise
// split the statement up and leave out the layers the file does not use.
const order = /^@layer [^;{]+;$/m.exec(readFileSync(resolve(root, 'src/styles/layers.css'), 'utf8'))[0];
const css = (name) => {
  const code = bundle({ filename: resolve(root, `src/styles/${name}.css`), minify: false }).code.toString();
  return `${order}\n\n${code.replace(/^@layer [^;{]+;\n+/gm, '')}`;
};
const fallback = `@layer able.tokens {\n${kitCss(defaultKit, { selector: ':where(:root)', layer: false })}\n}\n`;
mkdirSync(resolve(out, 'styles'));
writeFileSync(resolve(out, 'layers.css'), readFileSync(resolve(root, 'src/styles/layers.css')));
writeFileSync(resolve(out, 'styles/core.css'), `${css('core')}\n${fallback}`);
for (const family of ['react', 'marketing', 'machine', 'agent']) writeFileSync(resolve(out, `styles/${family}.css`), css(family));
writeFileSync(resolve(out, 'styles.css'), `${css('index')}\n${fallback}`);

// Bundle one public symbol at a time in memory. This includes conditional
// children, portals and shared markup (ToggleButton uses Button classes)
// but excludes unrelated exports even when they share a source module.
const entries = {};
for (const family of ['react', 'marketing', 'machine']) {
  const entry = Object.entries(metafile.outputs).find(([path]) => resolve(path) === resolve(out, family + '.js'));
  mkdirSync(resolve(out, 'styles', family));
  for (const name of entry[1].exports) {
    if (/^[A-Z][a-zA-Z0-9]*$/.test(name)) entries[`${family}/${name}`] = `component:${family}/${name}`;
  }
}
const probes = await build({
  ...shared,
  sourcemap: false,
  entryPoints: entries,
  write: false,
  minify: true,
  platform: 'browser',
  target: 'esnext',
  packages: 'bundle',
  external: ['react', 'react-dom', 'react-aria-components', '@internationalized/*'],
  logOverride: { 'ignored-bare-import': 'silent' },
  plugins: [{
    name: 'component-entries',
    setup(builder) {
      builder.onResolve({ filter: /^component:/ }, ({ path }) => ({ path: path.slice(10), namespace: 'component' }));
      builder.onLoad({ filter: /.*/, namespace: 'component' }, ({ path }) => {
        const [family, name] = path.split('/');
        return { contents: `export { ${name} } from './${family}.js'`, resolveDir: out };
      });
    },
  }],
});

// Keep the same cascade order as the family sheets, including shared rules
// after the imports in overlays.css. Each part ships once across all entries.
const parts = new Map();
mkdirSync(resolve(out, 'styles/parts'));
function collect(path) {
  const source = readFileSync(path, 'utf8').replace(/@import ['"]([^'"]+)['"];/g, (_, specifier) => {
    collect(resolve(dirname(path), specifier));
    return '';
  });
  if (!source.includes('@layer')) return;
  const name = basename(path, '.css');
  if (parts.has(name) && parts.get(name) !== path) throw new Error(`Ambiguous CSS part: ${name}`);
  parts.set(name, path);
  writeFileSync(resolve(out, 'styles/parts', name + '.css'), transform({ filename: path, code: Buffer.from(source) }).code);
}
for (const family of ['react', 'marketing', 'machine']) collect(resolve(root, 'src', family, 'styles.css'));

// A class normally names its own sheet. These are the families of classes
// that share one sheet, or whose name differs from the file's.
const owners = {
  Breadcrumbs: 'Breadcrumb', Charts: 'Chart ChartGrid', Layout: 'Container Divider Grid Inline StableLabel Stack',
  DateField: 'DateInput DateSegment TimeField', DatePicker: 'DateRangeFilter DateRangePicker DateTextInput PresetList',
  PageState: 'ErrorState OfflineNotice PermissionState StaleBadge', Form: 'Fieldset', Field: 'RequiredNote',
  ListBox: 'ListBoxEmpty ListBoxItem ListBoxSection', List: 'ListItem', Menu: 'MenuItem MenuSection',
  Dialog: 'Modal ModalOverlay', Calendar: 'RangeCalendar', SegmentedControl: 'Segment', Switch: 'SettingList',
  Sidebar: 'SidebarItem', Spinner: 'SpinnerShapes', Tabs: 'Tab TabList TabPanel', Tag: 'TagGroup',
  Toast: 'ToastRegion', ToggleButton: 'ToggleButtonGroup', Stepper: 'Wizard',
  Bento: 'BentoCell', Section: 'Cell Cells SectionHeader', ComparisonTable: 'Comparison', MediaFrame: 'DeviceFrame',
  FeatureGrid: 'Feature', Prose: 'Footnote FootnoteRef Footnotes ProseHeading ProseTable', PricingTable: 'Pricing',
  Testimonial: 'Quote Testimonials', Reveal: 'RevealGroup', Scene: 'SceneLayer ScrollZoom', StatBand: 'Stat',
  Sticky: 'StickyHeader StickySection', FeatureStory: 'StoryChapter', LogoCloud: 'Wordmark', AlarmBanner: 'AlarmControls',
};
const owner = new Map(Object.entries(owners).flatMap(([sheet, classes]) => classes.split(' ').map(name => [name, sheet])));
for (const file of probes.outputFiles) {
  const name = basename(file.path, '.js');
  const family = basename(dirname(file.path));
  const code = file.text;
  if (name === 'DesignProvider' || name === 'Button') {
    const bytes = gzipSync(code).length;
    // Initial measurements were 18,010 and 8,392 bytes. Allow for kit
    // features, but catch a retained catalogue or control family. Leave some
    // slack: Node versions bundle different zlibs, about 150 bytes apart here.
    const budget = name === 'DesignProvider' ? 21500 : 9000;
    if (bytes > budget || /dateRangeFilter|Suggested dates|agentCore|able-Select/.test(code)) {
      throw new Error(`${name} bundle: ${bytes} gzip bytes (limit ${budget}). Check unused dependencies and messages.`);
    }
  }
  const needs = new Set();
  for (const [, part] of code.matchAll(/(?<![.\w-])able-([A-Z]\w*)/g)) {
    const sheet = /^(Machine|PriorityMark)/.test(part) ? 'common' : owner.get(part) ?? part;
    if (!parts.has(sheet)) throw new Error(`Missing CSS for able-${part} in ${name}`);
    needs.add(sheet);
  }
  if (!needs.size) continue;
  if (needs.has('Checkbox') || needs.has('Radio')) needs.add('ChoiceGroup');
  if (needs.has('ListBox') || needs.has('Menu')) needs.add('Highlight');
  if (needs.has('Menu')) {
    needs.add('Popover');
    needs.add('Icon'); // MenuItem check mark
  }
  if (needs.has('Charts') || needs.has('TrendChart')) needs.add('ChartOverlay');
  if (family === 'machine') needs.add('common');
  needs.add('overlays');
  const imports = [...parts.keys()].filter(key => needs.has(key)).map(key => `@import '../parts/${key}.css';`);
  writeFileSync(resolve(out, 'styles', family, name + '.css'), [order, ...imports, ''].join('\n'));
}

// One static theme file per dial combination, for apps that never change kit at runtime.
for (const [name, kit] of Object.entries(kits)) {
  writeFileSync(resolve(out, 'themes', `${name}.css`), kitCss(kit, { selector: ':root' }) + '\n');
}

rmSync(dist, { recursive: true, force: true });
renameSync(out, dist);
console.log('built @able.online/design');
