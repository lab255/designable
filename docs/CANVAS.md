# Canvas and texture

A ruling. It adds two things to a kit: a **canvas**, the host's own page
colour for each scheme, and a **texture**, a quiet procedural pattern on the
ground of a page. Both are optional. A kit that sets neither is unchanged:
the same kit object, the same kit id, the same native TOML, and the same
value for every existing token.

Implemented on the web. Sections 7 and 8 describe the work and its checks.

## 1. What was asked

> Kits should accept a host's own background and accent colour, but provide
> sensible defaults. We should also support textured backgrounds.

The accent half exists: `recolorKit(kit, { accent })` solves both schemes
again. The background half was deferred, because the window colour comes from
the neutral ramp and every other surface is placed on that ramp. This ruling
supplies it, and adds texture.

### The reference for texture

The reference given was zxcv.tools, a set of in-browser utilities. Its
shipped source was read; nothing from it is copied. What it does:

| Aspect | What the reference does |
|---|---|
| Kinds | Two, both geometric. A **dot grid** (dots about 2 px across on a 20 px pitch) in one theme, a **line grid** (1 px lines on a 48 px pitch) in another. A third theme has none. No grain, paper fibre, halftone, scanlines, gradient or mesh. |
| Ink | The theme's foreground colour at low alpha, so it inverts with the scheme for free. Dots are 15%; lines are 6% in light and 4% in dark. |
| Layering | One fixed, viewport-sized, inert layer behind all content. Cards and popovers are opaque and the same colour as the page, so text inside a card is on flat ground. Headings and loose page text sit directly on the pattern. |
| Pointer | Where the device can hover, the layer is masked by a 300 px radial spotlight that follows the pointer: half strength under it, 6% of strength elsewhere. So the pattern is nearly invisible at rest (dots under 1% effective) and peaks near 7.5%. Touch devices get no mask and so the full nominal strength. |
| Motion | The pattern drifts at 0.3 times the scroll distance, driven by script on scroll. Nothing in that code steps aside for reduced motion. |
| Canvas | Near-white and near-black per theme: a warm 99% white over a blue-black 5%, or pure white over 4% black. |

What we take: geometric texture in foreground ink at a few percent, opaque
cards over it, and scheme inversion from the ink rather than from a second
asset. What we leave: the pointer spotlight and the scroll drift (both need
script, and both move without being asked), and strength that differs between
touch and pointer devices.

## 2. Canvas

### 2.1 API

One shape, accepted in both places a kit takes colour:

```ts
/** The page colour a host brings. A scheme left out keeps the kit's own. */
interface Canvas {
  light?: HexColor;
  dark?: HexColor;
  /** The page colour when more contrast is asked for. Defaults to the nearest colour that meets the higher targets. */
  highContrast?: { light?: HexColor; dark?: HexColor };
}

createKit({ language: 'friendly', purpose: 'marketing', accent: '#0E9384', canvas: { light: '#FBF8F3', dark: '#15130F' } });

recolorKit(kit, { canvas: { light: '#FFFFFF', dark: '#000000' }, accent: '#0E9384' });
recolorKit(kit, { canvas: null });   // back to the ramp
```

- `canvas` is a colour seed like `accent`, `status` and `neutral`, so it sits
  beside them: `KitOptions.canvas`, `KitColors.canvas` and `kit.canvas`. A
  host that themes at build time uses `createKit`; one that takes its colours
  from a running app uses `recolorKit`. They produce the same kit.
- It is a core parameter, not a web one, because a host's native app has a
  window colour too (section 4).
- Colours are `#RRGGBB`. A malformed colour, or one with alpha below `FF`,
  throws `RangeError`: a surface that is not opaque cannot be solved against.
  A host that paints its own page still passes the colour, and leaves `paint`
  off.
- There is no single-colour shorthand. One colour cannot be both schemes, and
  guessing the other is how a host ends up with a dark mode nobody chose.
- `canvas: {}` and `canvas: null` mean no canvas. `recolorKit` returns the
  original kit when nothing changed, as it does today.

### 2.2 Identity

`kit.canvas` is present only when set, colours are normalised to upper-case
`#RRGGBB`, and its keys are always written in the order `light`, `dark`,
`highContrast`. `createKit` and `recolorKit` both place `canvas` as the last
key of the kit, so the two routes to the same canvas give the same JSON and
the same `data-able-kit` id. Removing the canvas removes the key and restores
the original id. Kits without a canvas keep the ids they have now.

### 2.3 How the surfaces re-anchor

Today each scheme has a ramp and every surface is a point on it. The rule
with a canvas:

> The canvas replaces the window. Every other surface keeps the distance in
> OKLCH lightness that the ramp gave it from the window, carries the canvas's
> hue and chroma, and is then fitted between a floor and a ceiling.

`k` is `neutral.contrast`; `Lc` is the canvas's OKLCH lightness.

| Surface | Light | Dark |
|---|---|---|
| `window-background` | the canvas | the canvas |
| `group-background`, `control-background`, `elevated-background` | `Lc + 0.78 × (0.015 + 0.025k)`, at most 1 | control and group `Lc + 0.82 × (0.04 + 0.02k)`; elevated `Lc + 0.82 × (0.09 + 0.02k)` |
| `sidebar-background` | `Lc − 0.78 × (0.035 + 0.005k)` | `Lc − 0.82 × (0.03 − 0.02k)`, at least 0 |
| Tinted elevation (`surface-raised`, `-overlay`, `-dialog`, drag) | unchanged step: the lifted colour above | `Lc + 0.82 × (t − (0.03 − 0.02k))` for the level's ramp position `t` |
| Status backgrounds | `Lc − 0.029`, same chroma rule as today | `Lc + 0.124`, same chroma rule as today |

Two adjustments in dark, applied to every surface lighter than the canvas:

1. **Lift.** A canvas darker than the ramp's own window gives three quarters
   of the difference back: add `0.75 × max(0, L_window − Lc)`. On true black a
   card would otherwise be one imperceptible step above the page; with the
   lift a control sits near L 0.17 and a popover near 0.21.
2. **Ceiling.** No surface rises above L 0.39, the lightest ground on which
   the label still reaches 7:1 under a pressed wash. When the tallest step
   would pass it, every step is scaled by the same factor, so the order
   window < control < elevated < overlay < dialog always holds.

With a dark canvas every kit, including flat and shadow kits, uses ramp
positions 0.08 for raised, 0.12 for elevated, 0.14 for overlay, 0.16 for
dialog and 0.20 for drag. The overlay step separates it from elevated.
In dark, a control is never darker than the page. In light, a card is never darker than the page
and a sidebar is never lighter. On a pure white canvas, cards are also white
and are told apart by their hairline and shadow, which is the system's
existing position: flat first, edges carry it.

What needs no re-anchoring, because it is translucent ink over whatever is
beneath: `separator`, `border`, `group-border`, `fill-hover`, `fill-pressed`,
`fill-disabled`, `fill-track`, `skeleton`, `scrim`. They are untouched.

What is solved again, by the same code that solves it today, against the new
surfaces: every label, `link`, `accent-text`, the accent and its label,
`accent-indicator`, `focus-ring`, `strong-border`, `control-border`, the
status text and fills, the agent colours, the chart series, and the
high-contrast edges. Two literals become derived when a canvas is set:
`thumb` and `control-raised` are white in light today; with a canvas they are
the lifted surface colour, so a warm page does not get a cold white knob.

**Greys follow the canvas.** When the canvas has a hue (chroma of 0.004 or
more), that scheme's ramp takes the canvas's hue in place of `neutral.hue`,
so secondary text and borders on a cream page are warm, not blue.
`neutral.chroma` and `neutral.contrast` still apply. A grey canvas leaves the
neutral hue alone.

### 2.4 Guarantees

For every kit, canvas in range, accent and scheme:

| What | Standard | More contrast |
|---|---|---|
| `label` on every surface, at rest, hovered and pressed | 7:1 | 7:1, aiming for 12:1 |
| `secondary-label`, `link`, `accent-text`, status text, `on-*` labels | 4.5:1 | 7:1 |
| `tertiary-label`, `placeholder` on every surface at rest | 4.5:1 | 4.5:1 |
| `control-border`, `focus-ring`, `accent-indicator`, chart series | 3:1 | 4.5:1 |
| `accent` against the window | 3:1 | 3:1 |
| Surface order (section 2.3) | holds | holds |

These are the guarantees kits have now; the canvas does not relax any.
Decorative lines (`separator`, `border`, `group-border`) carry no ratio, now
or then.

### 2.5 Range, clamping and warnings

A canvas has to be a light page or a dark page. The middle of the lightness
scale cannot hold 7:1 text and a ladder of surfaces at once.

| Scheme | Lightness (OKLCH L) | Chroma (OKLCH C) |
|---|---|---|
| `light` | 0.86 to 1 | at most 0.04 |
| `dark` | 0 to 0.28 | at most 0.04 |
| `highContrast.light` | 0.90 to 1 | at most 0.04 |
| `highContrast.dark` | 0 to 0.24 | at most 0.04 |

A colour outside the range is moved to the nearest colour inside it, keeping
its hue, and the build says so. It does not throw: a host's theme editor
should not crash the page because someone chose a mid-grey.

```ts
buildTokens(kit).warnings
// [{ kind: 'canvas', scheme: 'dark', value: '#3A3A44', used: '#2B2B34', reason: 'lightness' }]
```

`reason` is `'lightness'`, `'chroma'` or `'contrast'`. The last is for the
rare case where a colour is in range but a guarantee still fails for this
kit's accent; the canvas is then stepped towards its end of the scale, 0.01
at a time, until everything in section 2.4 holds. `validateKit` reports the
same warnings.

When `highContrast` is left out, the high-contrast canvas is the canvas moved
into the high-contrast range, which for most hosts is the canvas itself.

The numbers in this section and in 2.3 are starting values. The sweep test
in section 8 is the authority: if it finds a failing combination, the range
narrows. The test is never weakened to fit a number.

### 2.6 Server rendering and schemes

Nothing here needs a browser. `buildTokens`, `renderTokens` and `KitStyle`
produce the canvas in the kit's stylesheet on the server, so the first paint
is the right colour.

- `scheme="auto" | "light" | "dark" | "inherit"`: surfaces are
  `light-dark()` pairs like every other colour.
- `scheme="class"`: plain values, with the dark canvas under `darkSelector`.
- High contrast: the surfaces that differ are declared under
  `prefers-contrast: more`, by the existing diff.
- Forced colours: the system's `Canvas` wins, as now.
- For the browser's own chrome, read `buildTokens(kit).theme.colors.windowBackground`
  (`{ light, dark }`) and write two `theme-color` meta tags.
- A nested provider with its own canvas is its own scope. A light island on
  a dark page uses that kit's light canvas.

## 3. Texture

### 3.1 The kinds

A closed set of three. Each is CSS and inline SVG only: no image files, no
script, nothing random at run time.

| Kind | What it is | Pitch (`fine` / `regular` / `coarse`) | Suits |
|---|---|---|---|
| `dots` | Round dots, 1.5 px across with a half-pixel soft edge, on a square lattice | 12 / 16 / 24 px | Technical and friendly products, tool pages |
| `grid` | Hairlines both ways, 1 px, square | 24 / 32 / 48 px | Technical marketing and documentation |
| `grain` | Fine monochrome noise, like uncoated paper. One fixed 192 px tile from an SVG turbulence filter with a fixed seed, stitched so it has no seam | one scale | Friendly marketing, editorial pages |

`'auto'` chooses by the language dial: `grid` for technical marketing, `dots`
for technical product, `grain` for friendly marketing, `dots` for friendly
product.

Not in the set, and why:

- **Stripes, scanlines, halftone.** Fine repeating stripes are the pattern
  most associated with visual stress, and they shimmer on scroll at low
  pixel densities.
- **Gradients and mesh.** The hero's accent wash already exists and stays
  where it is. A page-wide colour field breaks "one accent; colour means
  something".
- **Anything that moves or follows the pointer.** Texture is ground. It does
  not animate, drift on scroll or react to the pointer, in any kit.
- **Host-supplied images.** Their worst pixel cannot be known, so text on
  them cannot be guaranteed. A host that wants a photograph uses `Media`.

### 3.2 API

Texture belongs to the kit, and components choose where it shows.

```ts
type TextureKind = 'dots' | 'grid' | 'grain';

interface Texture {
  kind: TextureKind | 'auto';
  /** Pitch. Ignored by grain. Defaults to regular. */
  scale?: 'fine' | 'regular' | 'coarse';
  /** Peak ink. Defaults to strong for dots, regular for grid and grain. */
  intensity?: 'subtle' | 'regular' | 'strong';
  /** Whether a painted page carries it. Defaults to true. False keeps it for grounds that ask. */
  page?: boolean;
}

createKit({ purpose: 'marketing', canvas: { light: '#FBF8F3', dark: '#15130F' }, texture: 'grain' });
createKit({ language: 'technical', texture: { kind: 'dots', scale: 'coarse', page: false } });
```

`KitOptions.texture` takes a kind, `'auto'` or the object; it is stored
normalised at `kit.web.texture`, present only when set. No kit has a texture
by default.

It is a kit input, and not a free prop on any component, for one reason: the
kit's text colours have to be solved against the textured ground (section
3.5), and only the kit build can do that. A texture can therefore be drawn
only under a kit that declares one. Under any other kit the ink is
transparent and the components below draw nothing.

Components say where:

| Component | Prop | Behaviour |
|---|---|---|
| `DesignProvider`, `kitRootProps`, `useKitScope` | `paint` (existing) | A painted scope carries the kit's texture unless `texture.page` is false. The scope gets `data-able-texture="<kind>"`. |
| `Section` | `texture?: boolean \| TextureKind` | Left out: a `plain` section is transparent over a textured page, so the pattern runs unbroken; `muted` and `inverse` bands are flat. `true` or a kind: the band draws its own. `false`: flat and opaque. |
| `Hero`, `CTA` | `texture?: boolean \| TextureKind` | As `Section`. A hero's texture fades out down the page with the same mask its backdrop uses. In a technical kit the hero's own twelve-column grid stands in for `grid`: never two grids. |
| `Texture` (new, `@able.online/design/react`) | `kind?`, `fade?: 'none' \| 'top'`, `ground?: 'window' \| 'group'` | An inert, `aria-hidden` layer that fills its nearest positioned ancestor. Match `ground` to the parent's opaque background so controls use the same solid backing. The fallback is the window background. |

A kind given on a component replaces the kit's kind there. Scale and
intensity are always the kit's.

### 3.3 Where texture may be

| May carry texture | Never |
|---|---|
| The page (a painted scope) | Cards and every `Surface` variant |
| `Section` bands, `Hero`, `CTA` | Popovers, menus, dialogs, sheets, toasts, tooltips |
| A host ground holding a `Texture` | Sidebars, headers, toolbars, tables, code blocks |
| | Controls, fields, tracks, and anything else a person types in or presses |

Cards stay opaque and flat. That is what makes texture safe to add to an
existing page: most text is already on a card, a field or a table, and never
meets it. Headings, leads, loose paragraphs and ghost, link and outline
controls do sit on the ground, and section 3.5 covers them.

A test holds the line, in the manner of the existing accent allow-list: only
the stylesheets of the components in the left column may read a texture
token or contain the `able-Texture` class.

### 3.4 Drawing

One mechanism for all three kinds: a layer filled with a single ink colour
and cut out by a mask.

- The layer is absolutely positioned, `inset: 0`, behind the ground's
  content, with `pointer-events: none` and `contain: strict`. On a painted
  scope it is the scope's `::before`; elsewhere it is the `Texture` element.
  The ground is `position: relative; isolation: isolate`.
- `background-color: var(--able-color-texture-ink)`.
- `mask-image` is the kind: a radial gradient for dots, two linear gradients
  for the grid, the SVG noise tile for grain. `mask-size` is the pitch.
- Because the ink is one flat colour and the mask can only remove it, **no
  pixel is ever stronger than the ink**. Where grid lines cross, the mask
  saturates; it does not double. This is the property the contrast guarantee
  rests on, and the reason the pattern is not drawn as stacked translucent
  gradients.
- The pattern's origin is the top start corner of its ground. The page layer
  is one element, so there are no seams between `plain` sections.
- It scrolls with the page. Nothing is `fixed`, nothing is animated, and
  there is no blend mode, filter or backdrop filter on the layer.

Tokens, emitted for every kit (new names; no existing value changes):

| Token | Value |
|---|---|
| `--able-color-texture-ink` | The label colour at the intensity below; `transparent` when the kit has no texture, in high contrast and in forced colours |
| `--able-texture-pitch` | The kit kind's pitch in px |
| `--able-texture-mask` | The kit kind's mask image; `none` when the kit has no texture |

| Intensity | Ink alpha, light | Ink alpha, dark |
|---|---|---|
| `subtle` | 3% | 4% |
| `regular` | 5% | 6.5% |
| `strong` | 8% | 10% |

The ceiling is the kit's own pressed wash (8% and 10%). A textured pixel at
full strength is never darker than a pressed row, which the system already
treats as a ground that text must read on.

Ink comes from the label, so it follows the scheme, the canvas and an
`inverse` section without a second set of rules.

### 3.5 Contrast

Text and edges are measured against the **worst textured pixel**: the ground
with the ink at full alpha laid over it. Because of the mask rule that pixel
is known exactly, and it does not depend on the kind.

When a kit declares a texture, the token build adds the textured form of the
window and of the group background to the list of surfaces everything is
solved against. From there the existing machinery does the work: washes,
tints and nested translucent surfaces are all composited over the textured
ground as they are over any other. In addition `label`, `secondary-label`,
`tertiary-label` and `placeholder` are solved again on the web against the
textured grounds at rest. Every guarantee in section 2.4 then holds on
texture.

For a kit with a texture, those four labels can differ slightly from
Aluminium's, in the way the focus ring already does. `aluminium.test.ts`
names the difference.

### 3.6 Behaviour

| Condition | Texture |
|---|---|
| Dark scheme | Same kind and pitch; ink is the light label at the dark alpha |
| `Section` or `CTA` with `tone="inverse"` | Re-resolves in the dark scheme. Both mark the inverse region with `[data-able-inverse]` so class mode treats it as a dark pane. |
| `prefers-contrast: more`, or a kit with `contrast: 'high'` | Off |
| Forced colours | Off; the layer is not rendered |
| `prefers-reduced-transparency: reduce` | Off |
| `prefers-reduced-motion: reduce` | Unchanged: it never moved |
| Print | Off |
| Machine kits | Refused. `buildTokens` ignores the texture and warns (`{ kind: 'texture', reason: 'machine' }`). A panel carries no ornament. |
| Right-to-left | Unchanged: every kind is symmetric |
| Text at 200%, zoom | Pitch is in px and does not scale with text. Nothing in layout depends on it. |
| A strict content security policy | Grain's mask is a `data:` image and needs `img-src data:`. Without it the mask does not load, and a mask that fails to load hides the whole layer: the page shows the flat canvas, never a flat tint. Dots and grid are gradients and need nothing. |

Performance rules, each checked in section 8:

- **No layout.** The layer is out of flow and strictly contained. Turning a
  texture on or off moves nothing.
- **No repaint on scroll.** The layer's content is static, so scrolling only
  rasters newly exposed tiles, like any other content.
- **Cheap to composite.** One flat colour and one repeating mask. The noise
  tile is filtered once at 192 px and reused.
- **No script.** Nothing listens to scroll, pointer or resize.

## 4. Native

| | Aluminium | Web |
|---|---|---|
| `canvas` | A core kit parameter: an optional `[canvas]` table (`light`, `dark`, and `[canvas.high_contrast]`). Section 2.3 is written as arithmetic on the ramp so the Rust builder is a transcription of it. | Same parameter, same arithmetic. |
| `texture` | Not exported. It is in `kit.web`, which Aluminium ignores. | Web only. |
| Greys follow the canvas | Yes; it is part of the ramp. | Yes. |
| Textured-ground label solve | No. | Yes (section 3.5). |

Order of work: the TypeScript engine implements the canvas first. The six
generated kit files have no canvas and stay byte-identical, so the existing
goldens and `export-kits --check` hold without change. Until Aluminium ships
the parameter, `toAluminiumToml(kit)` leaves `[canvas]` out and
`validateKit` adds `{ kind: 'canvas-native' }` so a host knows its
native build will show the ramp's window. When Aluminium has it, the goldens
gain canvas kits and the writer emits the table.

## 5. Stories and the sample site

Stories, each under all six kits in light and dark:

- **Foundations / Canvas.** The surface ladder (window, sidebar, group,
  control, elevated, overlay, dialog) with its text roles, for: no canvas;
  pure white and true black; warm paper and warm ink; a cool grey and a navy.
  A row of out-of-range canvases showing the clamped result beside the
  warning.
- **Foundations / Canvas and accent.** The 24 accents of the existing matrix
  on a warm canvas, both schemes: a solid button, a link, a ticked box, a
  focus ring.
- **Foundations / Texture.** Each kind at each intensity and scale, with a
  heading, a lead, a ghost button, a link and a card on it.
- **Marketing / Section** and **Hero** and **CTA**: a `texture` story each,
  including an `inverse` band and a hero under a sticky header.
- **A play journey** on the textured page story that tabs through the
  controls on the ground and asserts each focus ring is visible.

The sample marketing site uses both, one per look:

| Look | Canvas | Texture |
|---|---|---|
| Friendly | Warm paper: `#FBF8F3` light, `#15130F` dark | `grain`, on the page |
| Technical | `#FFFFFF` light, `#0B0D10` dark | `dots`, `page: false`: the pricing band and the closing call to action opt in; the hero keeps its column grid |

It also writes the two `theme-color` tags from the kit. The product and
console samples stay on the default ramp, as the control case.

## 6. Changelog

```md
### Canvas and texture

- Added: `canvas` on `createKit` and `recolorKit`: a host's page colour for light and dark, with an optional high-contrast pair. Surfaces re-anchor around it and every text and edge colour is solved again. Kits without a canvas are unchanged. See `docs/CANVAS.md`.
- Added: `texture` on `createKit` (`dots`, `grid`, `grain` or `auto`), the `Texture` component, and a `texture` prop on `Section`, `Hero` and `CTA`. Off in high contrast, forced colours, reduced transparency, print and machine kits.
- Added: tokens `--able-color-texture-ink`, `--able-texture-pitch` and `--able-texture-mask`.
- **Breaking:** `KitWarning` gains the kinds `canvas`, `canvas-native` and `texture`. Code that switches over every kind needs three more cases.
- **Breaking:** `AbleKit` and `CoreKit` gain an optional `canvas`, `WebKit` an optional `texture`, and `kitRootProps` can return `data-able-texture`. Code that builds these types by hand still compiles; code that enumerates their keys sees new ones.
- Changed: under a kit that declares a texture, a `plain` `Section` on a painted page is transparent, so the pattern runs through it. Pass `texture={false}` for an opaque band.
- Note: `toAluminiumToml` leaves the canvas out until Aluminium supports it; `validateKit` says so.
```

## 7. Build plan

Three sections. A owns the contract (types, tokens, solver); B and C build
against the names in this document, so all three can start together. B and C
integrate on A before their final verification.

### Section A: kit, engine and tokens

Owns `src/engine/**`, `src/kit/**`, `src/tokens/**`,
`scripts/export-kits.mjs`, `native/**`.

1. `CoreKit.canvas`, `KitInput.canvas`, `defineKit`; `KitOptions.canvas`,
   `KitColors.canvas`; key order and normalisation (section 2.2).
2. Range clamp and the `canvas` warning kind; `validateKit`.
3. The re-anchored surfaces in the engine's per-scheme build, entered only
   when a canvas is set; hue adoption; tinted elevation; status backgrounds.
4. `thumb` and `control-raised` from the lifted surface when a canvas is set.
5. `KitOptions.texture`, `kit.web.texture`, `'auto'`; the three tokens; the
   textured grounds in the solver; the four labels re-solved; the machine
   and high-contrast rules; `data-able-texture` in `kitRootProps`.
6. `toAluminiumToml` omits the canvas; the `native` warning.
7. Tests: section 8.1.

### Section B: texture rendering and components

Owns `src/styles/**` (a new `texture.css` and the paint rule in `base.css`),
`src/react/texture/**` (new), `src/react/provider/**`,
`src/marketing/section/**`, `hero/**`, `cta/**`, `site-header/**`,
`src/foundations/**` stories.

1. The layer: `Texture.tsx`, `Texture.css`, the painted-scope `::before`,
   the three masks, the fade, and the media-query table of section 3.6.
2. `texture` on `Section`, `Hero`, `CTA`; the transparent `plain` section;
   the hero's grid standing in for `grid`.
3. Audit every place that paints `window-background` to cover something on
   the page (sticky header backing, scroll fades, masks). Each must still
   look right over a textured page; fix with a translucent or masked form.
4. The allow-list test for texture tokens.
5. The stories of section 5.

### Section C: gates, sample site and documents

Owns `tools/a11y/**`, `tools/layout-shift/**`, `tools/shoot.mjs`,
`apps/site/**`, `docs/**`, `CHANGELOG.md`.

1. The gate changes of section 8.2 to 8.4, each with a self-test that fails
   on a deliberately broken fixture before it is trusted.
2. The sample site of section 5.
3. `DESIGN_LANGUAGE.md` (token tables, the kit parameter table),
   `ADOPTION.md` (a host canvas; the content security policy note),
   `ACCESSIBILITY.md` (how texture is measured), the changelog.

## 8. Verify plan

### 8.1 Unit tests

- **Identity.** For the six kits with no canvas and no texture: kit JSON, kit
  id, native TOML, and every token that exists today are equal to a snapshot
  taken before the change. New tokens are listed separately.
- **Sweep.** Six kits × both schemes × standard and high contrast × the 24
  accents × a grid of canvases covering the range in steps of 0.02 L, three
  chromas and eight hues, plus the corners. Assert every row of section 2.4
  and the surface order. This is the guarantee.
- **Clamp.** Out-of-range and malformed canvases: the moved colour, the
  warning, the `RangeError`.
- **Routes.** `createKit({ canvas })` and `recolorKit(createKit(), { canvas })`
  give equal JSON and ids; `canvas: null` restores the original kit.
- **Texture solve.** For each intensity, every text and edge token meets its
  ratio on the textured grounds, at rest, hovered and pressed.
- **Class mode.** `renderTokens(kit, { scheme: 'class' })` carries the dark
  canvas under the dark selector and resolves the ink to plain colours.
- **Aluminium.** Kits without a canvas still match the goldens; a canvas kit
  writes TOML without the table and warns.

### 8.2 Accessibility gate (`tools/a11y`)

The text and edge probes composite computed colours over ancestor background
colours, so today they cannot see a texture. Change:

- When no opaque ancestor lies between an element and a textured ground, the
  probe lays the resolved `--able-color-texture-ink` at full alpha over that
  ground and measures against the result. That is the worst pixel, whatever
  the kind.
- A new paint test proves the bound instead of assuming it. For each kind and
  intensity it screenshots a textured ground with no content, finds the
  pixel furthest from the ground colour, and fails if that pixel is further
  than the analytic worst pixel by more than one 8-bit step. This is the
  test that would catch a texture drawn in a way that stacks.
- New probes: the layer is absent in forced colours, under
  `prefers-contrast: more`, under `prefers-reduced-transparency: reduce`, and
  in print media; it has no animation or transition; it is `aria-hidden` and
  takes no pointer events.
- Run with the textured and canvas stories added. No baseline entry may be
  added for them.

### 8.3 Control pixel gate (`button-pixels`)

Run the control matrix on the default page, on a warm flat canvas and on
dots, grid and grain at every intensity. Sample the pixels beneath each
label stroke with the pattern as drawn, then repeat with the mask fully
open wherever texture is active. This puts the maximum ink behind even a
short label between dots. Keep the lower ratio for each label. Enabled
labels must reach 4.5:1 with no baseline. An unmeasurable label fails.

### 8.4 Layout gate (`tools/layout-shift`)

- All stories, wide and at 320 px, with zero findings, as now.
- A self-test fixture that renders the same page with the texture off and on
  and asserts every rectangle is identical.
- A one-off check, recorded in the pull request and not a gate: a trace of a
  textured marketing page scrolled top to bottom shows no paint attributed to
  the texture layer after first raster, with and without CPU throttling.

### 8.5 Screenshots

`tools/shoot.mjs` with `kits:all` in light and dark for the Canvas, Canvas
and accent, and Texture stories, the three marketing stories, and one full
sample-site page per look. Then the same in high contrast and forced colours
for the Texture story, to see it gone. Someone looks at every sheet: at 1× and
2×, for moiré in the grid, banding in the grain, a visible tile seam, a
cold-white control on a warm page, and a card that has lost its edge on
white.

### 8.6 Before done

Typecheck, unit tests, package build, Storybook build, `export-kits --check`,
the native sample's `--check`, the three gates above, and the adoption test
bed's browser tests.

## 9. Open questions

Each has a recommendation; the plan above assumes it.

1. **Aluminium first, or the web first?** The canvas changes the shared ramp
   model. *Recommend the web first*, with the parameter shaped as a core one
   and the arithmetic written down here, and Aluminium following as its own
   change. Nothing native changes until it does, and the warning says so.
2. **Clamp or refuse an out-of-range canvas?** *Recommend clamp and warn.*
   Only a malformed or translucent colour throws.
3. **Should greys take the canvas's hue?** *Recommend yes, always.* A warm
   page with blue-grey secondary text is the first thing a designer would
   flag. The alternative is a flag on `canvas` that nobody would turn off.
4. **Should any kit have a texture by default?** *Recommend no.* Flat first.
   `texture: 'auto'` is one word for a host that wants the considered choice.
5. **Texture on cards?** *Recommend never.* Opaque cards are what keep most
   text off the pattern, and the reference does the same.
6. **The pointer spotlight from the reference?** *Recommend not in the
   system.* It needs script on every pointer move and moves without being
   asked. If it is wanted for one marketing page, it belongs in that page.
7. **Texture in machine kits?** *Recommend refused,* as written.
8. **Grain and content security policy.** Grain needs `img-src data:`.
   *Recommend accepting that,* with the note in the adoption guide; dots and
   grid need nothing.
9. **The sample site's canvases** in section 5 are proposals for a fictional
   brand. *Recommend shipping them* as the worked example.
