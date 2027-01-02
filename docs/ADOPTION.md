# Adopting the design system

How to bring `@able.online/design` into an app that already has styles, Tailwind or another component library, a little at a time.

`apps/tailwind` is a small app set up this way, with tests for what this page promises. It needs React 19 and a browser with cascade layers. Browsers without `light-dark()` need [class-based dark](#light-and-dark).

## Install

The package is [on npm](https://www.npmjs.com/package/@able.online/design). **React and React DOM 19 or later are required.** Able passes refs as props, uses React's stylesheet precedence to hoist and deduplicate kit styles, and passes `inert` as a boolean.

`react-aria-components` is a peer at `^1.23.0`. npm, pnpm and Bun can install it automatically. Add it explicitly if you use Yarn or import it in your own code.

```sh
npm i @able.online/design
pnpm add @able.online/design
bun add @able.online/design
```

Keep a single copy of `react-aria-components` in the app. Separate copies have separate overlay stacks, focus state and contexts. Able also depends directly on `react-aria` at `^3.54.0`. This range lets the package manager share the version used by `react-aria-components` 1.23.0 or a later compatible 1.x release.

Check both packages with `npm ls react-aria-components react-aria`, `pnpm why react-aria-components` and `pnpm why react-aria`, or `bun pm ls --all`. Under npm, a repeated entry marked `deduped` shares the same copy. If an upgrade pulls in two versions, align the versions used by the app and Able and reinstall.

There are no install scripts and nothing is built on your side. Releases are published from GitHub Actions with npm provenance, and each one is listed in the [changelog](../CHANGELOG.md).

Builds between releases are on the `release` branch, which holds the built package and nothing else. To try one, pin a commit from `release` (not from `main`, which is the source workspace and has no built files):

```sh
npm i "git+https://github.com/lab255/designable.git#<commit>"
```

## Stylesheets and their order

With Tailwind v4:

```css
@import '@able.online/design/layers.css';   /* first: fixes the order */
@import 'tailwindcss';
@import '@able.online/design/styles/core.css';
@import '@able.online/design/styles/react.css';
```

Without Tailwind, leave out the first two lines.

`layers.css` is one statement that puts the layers in this order, weakest first:

```
theme, base, able.*, components, utilities
```

So:

| | Wins over |
| --- | --- |
| Your CSS outside any layer | everything |
| Tailwind utilities: `<Button className="px-6">` | components and both resets |
| Able's components | both resets |
| Able's reset | Tailwind's preflight |

Cascade layers take their order from where they are first named. A `DesignProvider` writes the kit's stylesheet with the whole order at its top, and React puts it ahead of your links, so in a React app the utilities stay on top whatever the import order. **With the static theme files and no provider, Tailwind loading before `layers.css` or any Able stylesheet puts Able above the utilities**, and a class like `px-4` on a plain button does nothing. Import `layers.css` first and the order of the other imports does not matter.

A button draws its fill on a layer behind the label, so that a press can shrink it without moving anything. To recolour one with a utility, use `after:bg-amber-300`. For a whole app, change the kit's accent instead.

### One stylesheet per family

| File | Raw | Gzipped |
| --- | --- | --- |
| `styles/core.css` (reset, base and fallback tokens) | 38 KB | 7 KB |
| `styles/react.css` | 332 KB | 42 KB |
| `styles/marketing.css` | 149 KB | 21 KB |
| `styles/machine.css` | 53 KB | 8 KB |
| `styles/agent.css` | 42 KB | 7 KB |
| `styles.css` (all families including core) | 612 KB | 81 KB |

**Load `styles/core.css` first for every family or individual component**, even with a provider. Marketing, machine and agent family sheets also need `styles/react.css`. The combined `styles.css` includes everything.

### Start with individual components

**Use either family sheets or component sheets, never both.** The combined `styles.css` also stands alone. Mixing these approaches duplicates rules and can change which styles win. Agent apps should load `styles/core.css`, `styles/react.css` and `styles/agent.css` in that order.

For a few controls, put all the component `@import` rules in **one CSS file** and import that file once from your app. Separate JavaScript imports can cause Vite or Next.js to inline shared parts such as Icon and Button repeatedly, changing the order of equally specific rules. Keep the same layer order with Tailwind.

```css
@import '@able.online/design/styles/core.css';
@import '@able.online/design/styles/react/Button.css';
@import '@able.online/design/styles/react/Select.css';
@import '@able.online/design/styles/react/Switch.css';
```

Each entry imports the styles for parts the component renders, including portals. For example, Select brings its field, list and popover. Add styles for components you supply yourself, such as a Button that opens a Menu. Providers and triggers without their own drawing need no stylesheet. Keep the case of the export name. Marketing and machine entries follow the same convention, for example `styles/marketing/Hero.css` and `styles/machine/Gauge.css`. Agent styles ship as a family.

## What the system may touch

```tsx
<DesignProvider kit={kit} scope="tokens" scheme="inherit">
  <App />
</DesignProvider>
```

- `scope="kit"`, the default, styles everything inside it: the element reset, base type, text selection and focus rings. Use it for new pages.
- `scope="tokens"` sets custom properties and the colour scheme. Your own headings, links, lists and buttons stay as they are, and Able's components still look right. Use it to adopt the system inside an existing app.

In the tokens scope, anything that holds your content takes your type: `Stack`, `Grid`, `Surface`, `Form`, `Link`, the page layouts and similar.

When the server renders the root, spread `kitRootProps(kit, { scope: 'tokens', scheme: 'inherit' })` on it and wrap the app in `DesignContext` with the same options, so menus and dialogs match the page.

## Able Type

Able Type is an optional alpha with Latin sans faces, upright and italic.
Mono is still to come. The design package neither bundles nor loads
font files. Install the web fonts in the app.

```sh
npm install @able.online/type
```

Import the package stylesheet once in the Vite entry point or Next.js
root layout, then pass the kit to the page provider.

```tsx
import '@able.online/type';
import { createKit } from '@able.online/design';

const kit = createKit({ typeface: 'able' });
```

Choose `'able-luxe'` or `'able-technical'` for the other cuts. The stacks
accept both the Able Type family names and the Typable names used up to
0.3.1; the package answers to both from 0.4.0. Missing faces and glyphs
fall through to the system stacks. Mono keeps its own stack. The kit still uses zero tracking for the selected
sans and display text. Use `'system'` to restore system tracking too.
Explicit `web.fonts` win over `typeface`, so don't spread another kit's
whole `web` into this one: it carries that kit's stacks.

The package CSS uses `font-display: swap`. Text appears immediately, but
a late swap can change line breaks and control widths. Preload only the
cut used above the fold. In Vite, add a font preload to `index.html`.
In Next.js, put it in the root layout. Use the same URL as the final
CSS request, including any asset hash, with `as="font"`,
`type="font/woff2"` and anonymous CORS (`crossOrigin="anonymous"` in JSX).

For a stable URL, serve the selected variable WOFF2 from
`@able.online/type/fonts/woff2` in your public assets and write your own
`@font-face` in place of the package import. Use the matching family name,
`font-weight: 100 900` and `font-display: optional` when keeping the
fallback for a slow first visit is preferable to a late shift.
`font-display: block` alone still measures the fallback while it waits.

Tailwind v4's `@theme inline { --font-sans: var(--able-font-sans); }`
makes `font-sans` follow the nearest kit. See
[the sample page](../apps/tailwind/src/typeface.tsx) for a nested system scope.

## Match the kit to your app

```ts
const kit = createKit({
  accent: '#1C79C4',
  typeScale: { base: 14 },
  controlText: { small: 'body' },
  rowHeight: 28,
  radius: { control: 6, large: 8, xl: 12, group: 10 }, // controls, menus, dialogs, group boxes
  controlHeight: { small: 28, regular: 36 },
  motion: { short: 80, medium: 160, long: 240 },
  layers: { overlay: 50, toast: 60 },
});
```

- **Radii.** Steps you leave out follow `control`. Without `large`, a menu's corner follows the corner of its rows; without `xl`, a dialog's is 2.4 times the control radius, 32 px at most. `large` also rounds toasts and media, and `xl` large media and panels. `small` rounds parts inside a control, and `medium` rounds blocks the size of one.
- **Body text** follows `typeScale.base` in pixels at the default root size. The type scale is emitted in rem. Small controls use the footnote step by default. Choose `body` or `callout` to request a larger step, subject to the space inside the control.
- **Rows** take `rowHeight` independently of controls. The floor is 24 px and a larger hit target still wins.
- **Heights** are final. The kit's density does not scale them.
- **Durations** are in milliseconds and final.
- **Layers** are `z-index` values: `sticky`, `header`, `progress`, `overlay` and `toast`. `layerBase: 2000` lifts them all together instead. Dialogs, menus and popovers share `overlay` and stack in the order they open.

Radius steps, heights, durations and layers apply to the web. A native app built from the same kit uses the control radius and the regular height.

### Bring your own page colour and texture

Pass the page colour and accent together so surfaces, text, control edges and focus rings resolve against the same ground.

```tsx
import { buildTokens, createKit, recolorKit } from '@able.online/design';
import { DesignProvider } from '@able.online/design/react';

const kit = createKit({
  language: 'friendly', purpose: 'marketing', accent: '#0A6C94',
  canvas: { light: '#F5F6F8', dark: '#121418' },
  texture: 'grain',
});
const { theme, warnings } = buildTokens(kit);
const chrome = theme.colors.windowBackground;
const originalRamp = recolorKit(kit, { canvas: null });

<DesignProvider kit={kit} paint><App /></DesignProvider>
```

Omit either scheme to keep its default ramp. Supply `canvas.highContrast` for a separate pair in increased contrast. Use opaque `#RRGGBB` colours. Malformed or translucent input throws `RangeError`. Check `warnings` for colours moved into range and use `chrome.light` and `chrome.dark` for the two `theme-color` tags. If your app paints the page itself, leave `paint` off and use the resolved `--able-color-window-background`. Native exports omit the canvas until Aluminium supports it.

To pattern only selected bands, use `texture: { kind: 'dots', page: false }` and opt in with `<Section texture>`, `<Hero texture>` or `<CTA texture>`. On a painted page a plain section lets the pattern continue. Use `texture={false}` to cover it. Keep cards and controls free of texture. For a local `<Texture>` on a card-coloured ground, pass `ground="group"` so the backing behind its controls matches what is underneath. A kit without a texture stays flat.

**Content security policy.** Grain uses an SVG data image. It needs `data:` in `img-src`. If the policy blocks the image, the page stays flat. Dots and grid use CSS gradients and require no policy change.

### Change a theme at runtime

Keep the host theme in a kit. Set the colour seed for a whole family so the fill, text, hover, pressed, tint and focus colours change together. Overriding one CSS variable can leave a label on a fill it no longer contrasts with.

```tsx
import { createKit, DesignProvider, recolorKit, type KitColors } from '@able.online/design/react';

const base = createKit({ language: 'friendly', purpose: 'product' });
const colors: KitColors = { accent: '#0E9384', status: { danger: '#C0392B' } };
const theme = recolorKit(base, colors);

<DesignProvider kit={theme}><App /></DesignProvider>
```

A kit loaded from JSON works too. Each seed produces both schemes. The solver can adjust even the requested fill to keep the page and label legible. If the host supplies different seeds for light and dark, build a kit for each and switch kits with the mode. Unchanged seeds return the original kit. Server code can import the same functions and type from `@able.online/design`.

Commit the new kit when the person accepts a colour. React can keep a hoisted stylesheet for every distinct kit on the page, about 28 KB for the default kit. For live preview, reuse one style element and set its `textContent` to `renderTokens(previewKit, { selector: '#preview' })` from the root entry.

### Row feedback

Choose `highlight: 'glide'` to move the highlight between rows in menus and transient pickers. The default is `'step'`. For a host that draws its own highlight, keep `'step'` and place this rule outside cascade layers, scoped to the rows you manage.

```css
.able-MenuItem:is([data-hovered], [data-focused]),
.able-ListBoxItem:is([data-hovered], [data-focused]) { background-color: transparent; }
```

Keep the keyboard focus outline visible. The host now owns row feedback in high contrast and forced colours too.

### Density of one region

```tsx
<DensityRegion density="compact">…</DensityRegion>
```

`regular` is the kit's own density, and `compact` and `comfortable` are one step either side of it. Control and row heights, spacing and body text follow. Compact does not shrink a control below 24 px, and a kit for touch or gloves keeps its control and row heights.

The attribute `data-able-density="compact"` does the same on any element. Use the component when the region opens menus or dialogs: they render elsewhere on the page, and only the component carries the density to them.

## Light and dark

**Your app already switches with a class.** Set `color-scheme` from the class and let the system inherit it:

```css
:root { color-scheme: light; }
:root.dark { color-scheme: dark; }
```

```tsx
<DesignProvider kit={kit} scheme="inherit">
```

Prefer inheritance when possible. It also keeps native controls and scrollbars in sync. If the app only sets a class and cannot set `color-scheme`, use class mode for plain colour values.

```tsx
<DesignProvider kit={kit} scheme="class" darkSelector=".dark">
  <App />
</DesignProvider>
```

The selector defaults to `.dark`. Put it on an ancestor of both the page and its portal destination, usually `html` or `body`. A dark pane can use its own portal target inside the pane. For a light island in a dark page, nest a provider with `scheme="light"`. When rendering the root yourself, pass the same mode and selector to `kitRootProps`, `KitStyle` and `DesignContext`.

For a static stylesheet, pass the same options to the token renderer.

```ts
import { renderTokens } from '@able.online/design';

const css = renderTokens(kit, { selector: ':root', scheme: 'class', darkSelector: '.dark' });
```

Class mode writes every colour twice, so its stylesheet is larger.

## Use the tokens in your own CSS

In Tailwind, map the ones you need. `inline` matters: it keeps the variable in each utility, so `bg-surface` follows the kit and scheme where it is used.

```css
@theme inline {
  --color-ink: var(--able-color-label);
  --color-muted: var(--able-color-secondary-label);
  --color-surface: var(--able-color-group-background);
  --color-line: var(--able-color-separator);
  --radius-card: var(--able-radius-group);
}
```

### Feed variables you already have

Many apps hold bare channels, read as `hsl(var(--primary) / 0.1)`. A custom property cannot be split into channels in CSS, so compute them from the kit:

```ts
import { hslChannels, kitColors } from '@able.online/design';

const colors = kitColors(kit);
hslChannels(colors.accent.light.hex); // "206.79 75% 43.92%"
hslChannels(colors.accent.dark.hex);
```

`kitColors` gives `{ light, dark }` as hex and OKLCH for every colour token. Pass `{ contrast: 'more' }` for the high-contrast values. Some colours are translucent: `hslChannels(hex, { over: '#FFFFFF' })` flattens one onto a background. The deprecated `on-fill-hover` and `on-fill-pressed` are left out, because they depend on the text colour around them.

### Motion in JavaScript

```tsx
import { kitMotion } from '@able.online/design';

const motion = kitMotion(kit, { reduced: prefersReducedMotion });

<m.div animate={{ opacity: 1 }} transition={motion.transitions.enter} />
```

`transitions` has `state`, `enter`, `exit` and `reveal`, in the shape `motion/react` takes. `duration` is in milliseconds. With `reduced`, every duration is 0.

## Mixing overlay libraries

Radix and React Aria each hide the rest of the page while a dialog is open, hold focus inside it and treat a press anywhere else as a dismissal. Neither knows about the other's popovers. By default a portal at the end of the body can become inert, and Escape can close both layers.

**Put the inner overlay inside the outer dialog.**

### Radix inside an Able dialog

```tsx
const [inside, setInside] = useState<HTMLElement | null>(null);

<Dialog title="Share note">
  <Popover.Root>
    <Popover.Trigger>Link settings</Popover.Trigger>
    <Popover.Portal container={inside}>…</Popover.Portal>
  </Popover.Root>
  <div ref={setInside} />
</Dialog>
```

A press outside both layers can close both with Radix inside an Able dialog.

### Able inside a Radix dialog

Use a portal target inside the dialog. Radix listens for Escape during document capture, before the open picker hears the key. Guard the outer layer's Escape and outside-interaction handlers while an Able popover in that dialog is open. Ignore exiting popovers so a second Escape can close the dialog immediately.

```tsx
const [inside, setInside] = useState<HTMLElement | null>(null);
const innerFirst = (event: Event) => {
  if (inside?.querySelector('.able-Popover:not([data-exiting])')) event.preventDefault();
};

<RadixDialog.Content ref={setInside} onEscapeKeyDown={innerFirst} onInteractOutside={innerFirst}>
  <RadixDialog.Title>Move note</RadixDialog.Title>
  <OverlayContainer container={inside}>
    <Select label="Folder">
      <ListBoxItem id="field">Field notes</ListBoxItem>
      <ListBoxItem id="shelf">Top shelf</ListBoxItem>
    </Select>
  </OverlayContainer>
</RadixDialog.Content>
```

### A host menu portalled to the body from an Able dialog

Prefer a portal target inside the Able dialog. If the host needs a body portal, mark the host content as a React Aria top layer to keep it interactive, and stop Escape from bubbling to the outer dialog. Use the kit's layer settings to place the dialog below the host menu. The mark alone cannot change the paint order.

```tsx
// The host menu is at 40. Able defaults to 1000 for overlays and 1100 for toasts.
const kit = createKit({ layers: { overlay: 30, toast: 60 } });

<DesignProvider kit={kit}>
  <DialogTrigger>
    <Button>Share</Button>
    <Dialog title="Share note">
      <RadixMenu.Root>
        <RadixMenu.Trigger>Permissions</RadixMenu.Trigger>
        <RadixMenu.Portal>
          <RadixMenu.Content
            style={{ zIndex: 40 }}
            data-react-aria-top-layer="true"
            onKeyDown={event => {
              if (event.key === 'Escape') event.stopPropagation();
            }}
          >
            <RadixMenu.Item>Can view</RadixMenu.Item>
            <RadixMenu.Item>Can edit</RadixMenu.Item>
          </RadixMenu.Content>
        </RadixMenu.Portal>
      </RadixMenu.Root>
    </Dialog>
  </DialogTrigger>
</DesignProvider>
```

Apply the mark and key handler to each such portalled surface. Test by mouse and keyboard. The menu should appear above the dialog, its choices should work, and each Escape should dismiss one layer and restore its trigger.

**Give the focus back without a ring.** Able's own overlays return the focus as it was: a trigger pressed with the pointer gets no focus ring when Escape closes them. A browser draws one in the same case, because it counts Escape as keyboard use. For a dialog of your own, set `data-able-focus="quiet"` on the trigger as you focus it, and remove it at the next key or when the focus moves elsewhere, whichever comes first. It applies to links, buttons and anything with a `tabindex` that the stylesheet draws the ring for. Leave it off when the keyboard opened the dialog.

## Pin and upgrade

Until 1.0, any release can change how a page looks. Pin an exact version or commit, read the [changelog](../CHANGELOG.md) when you move it (entries marked **Breaking** are the ones that can change a page), and keep a test that fails when a token you use disappears:

```ts
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildTokens } from '@able.online/design';
import { expect, test } from 'vitest';
import { kit } from './kit';

test('every Able token we use exists', () => {
  const known = buildTokens(kit).vars;
  const missing = readdirSync('src', { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.(css|tsx?)$/.test(file))
    .flatMap((file) => readFileSync(join('src', file), 'utf8').match(/--able-[a-z][\w-]*/g) ?? [])
    .filter((name) => !(name in known));
  expect(missing).toEqual([]);
});

test('the kit has not changed underneath us', () => {
  expect(buildTokens(kit).vars).toMatchSnapshot();
});
```

The snapshot shows every value an upgrade changes, in one diff to review.

## Beside a native app

From the same kit, text, links, accent fills, their labels, and the hover and press washes are identical in an Aluminium app and on the web. Two things are not:

- **Status fills.** Aluminium has one colour for each of `danger`, `warning`, `success` and `info`, solved to be readable as text. The web has two. `--able-color-danger-text` is Aluminium's `danger`. `--able-color-danger` is the fill behind a button or badge, and is brighter: the text colour used as a fill is too dark in light and washed out in dark. To match a native label, use the `-text` token.
- **The focus ring** can differ slightly, because the web also draws it on tinted rows.
