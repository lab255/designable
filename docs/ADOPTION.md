# Adopting the design system

How to bring `@able.online/design` into an app that already has styles, Tailwind or another component library, a little at a time.

`apps/tailwind` is a small app set up this way, with tests for what this page promises. It needs React 19 and a browser with cascade layers. Browsers without `light-dark()` need [class-based dark](#light-and-dark).

## Install

```sh
npm i @able.online/design
pnpm add @able.online/design
bun add @able.online/design
```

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
| `styles/core.css`: reset, base and default tokens. Always needed. | 30 KB | 5 KB |
| `styles/react.css` | 245 KB | 30 KB |
| `styles/marketing.css` | 146 KB | 20 KB |
| `styles/machine.css` | 45 KB | 7 KB |
| `styles.css`: all of them | 464 KB | 60 KB |

Marketing and machine components use core components, so load `react.css` with either.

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

## Match the kit to your app

```ts
const kit = createKit({
  accent: '#1C79C4',
  radius: { control: 6, large: 8, xl: 12, group: 10 }, // controls, menus, dialogs, group boxes
  controlHeight: { small: 28, regular: 36 },
  motion: { short: 80, medium: 160, long: 240 },
  layers: { overlay: 50, toast: 60 },
});
```

- **Radii.** Steps you leave out follow `control`. Without `large`, a menu's corner follows the corner of its rows; without `xl`, a dialog's is 2.4 times the control radius, 32 px at most. `large` also rounds toasts and media, and `xl` large media and panels. `small` rounds parts inside a control, and `medium` rounds blocks the size of one.
- **Heights** are final. The kit's density does not scale them.
- **Durations** are in milliseconds and final.
- **Layers** are `z-index` values: `sticky`, `header`, `progress`, `overlay` and `toast`. `layerBase: 2000` lifts them all together instead. Dialogs, menus and popovers share `overlay` and stack in the order they open.

Radius steps, heights, durations and layers apply to the web. A native app built from the same kit uses the control radius and the regular height.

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

**You want plain values**, for a static stylesheet or a browser without `light-dark()`:

```ts
import { renderTokens } from '@able.online/design';

const css = renderTokens(kit, { selector: ':root', scheme: 'class', darkSelector: '.dark' });
```

The first way changes only how the scheme is chosen. The second writes every colour twice, so the file is larger.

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

Radix and React Aria each hide the rest of the page while a dialog is open, hold focus inside it and treat a press anywhere else as a dismissal. Neither knows about the other's popovers. An inner overlay left at the end of the page cannot be clicked, and Escape closes both at once.

**Put the inner overlay inside the outer dialog.**

Radix inside an Able `Dialog`:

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

Able inside a Radix `Dialog`:

```tsx
const [inside, setInside] = useState<HTMLElement | null>(null);
// Radix hears Escape and outside presses first. Leave them to the inner overlay while one is open.
const innerFirst = (event: Event) => {
  if (inside?.querySelector('.able-Popover')) event.preventDefault();
};

<Dialog.Content ref={setInside} onEscapeKeyDown={innerFirst} onInteractOutside={innerFirst}>
  <OverlayContainer container={inside}>
    <Select label="Folder">…</Select>
  </OverlayContainer>
</Dialog.Content>
```

With that in place, for a Radix popover and dropdown menu in an Able dialog, and for an Able menu, popover, select and combo box in a Radix dialog: focus stays inside, Escape closes one overlay at a time and returns focus, the page behind does not scroll, and nothing is left hidden or locked afterwards.

One difference remains. With Radix inside an Able dialog, a press outside both closes both.

## Pin and upgrade

Until 1.0, any release can change how a page looks. Pin a commit, read the [changelog](../CHANGELOG.md) when you move it (entries marked **Breaking** are the ones that can change a page), and keep a test that fails when a token you use disappears:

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
