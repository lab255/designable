# Changelog

All notable changes to `@able.online/design`.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Until 1.0, pin an exact version or commit.

**Breaking** marks anything that can change how an existing page looks or compiles: a token renamed or removed, a token's visible value changed, or a public type narrowed or widened.

## [Unreleased]

### Breaking

#### Relief and press

- **Breaking:** controls are flat by default in every kit. Friendly marketing and friendly product kits were raised (`relief: 'pop'`). To keep the old look, pass `relief: 'pop'` to `createKit`.
- **Breaking:** a press gives less. `--able-press-scale` is `0.985` in friendly marketing and product kits, from `0.97`. See `press` below.
- **Breaking:** relief shading stays off the label. `--able-control-sheen`, `--able-control-sheen-pressed` and `--able-piece-sheen` fade out within 28% of the control's height at either end, from 34 to 40%. Flat kits have no shading and are not affected.

#### Corners

Friendly kits only. Technical kits stay square.

| | Token | Marketing | Product | Machine |
| --- | --- | --- | --- | --- |
| Menus, popovers, selects, combo boxes, date pickers | `--able-radius-popover` (new) | 24 → 18 px | 20 → 15 px | 28 → 20 px |
| Dialogs, alert dialogs, sheets, the command palette | `--able-radius-dialog` (new) | 36 → 28 px | 30 → 24 px | 42 → 32 px |

- **Breaking:** a menu's corner is the corner of its rows (`--able-radius-row`, new) plus the space around them, so the two curves run parallel. A dialog's is 2.4 times the control radius, 32 px at most, and always rounder than a menu's.
- **Breaking:** pill kits get slightly rounder: menus 20 → 23 px, dialogs 30 → 32 px.
- If you set `radius.large`, menus use it. If you set `radius.xl`, dialogs use it.
- `--able-radius-large` and `--able-radius-xl` keep their values. Cards, media and toasts look the same.

#### Colour, standard contrast

Secondary, link, accent and status text is now solved to 4.5:1 on hovered and pressed surfaces and on surfaces nested in one another, not only on surfaces at rest. Secondary text and accent text are also solved on tinted rows. `tertiary-label`, and status text on an accent-tinted row, are not covered.

The values below are the friendly product kit's. Every kit moves in the same direction.

| Token | Light | Dark |
| --- | --- | --- |
| `--able-color-accent-text`, `--able-color-link` | `#2456E6` → `#2152E1` | `#5486FF` → `#79A3FF` |
| `--able-color-on-accent-subtle` | `#1F4FDF` → `#1846D4` | `#78A2FF` → `#90B3FF` |
| `--able-color-secondary-label` | `#55585D` → `#54565B` | `#A5A8AD` → `#B1B4B9` |
| `--able-color-danger-text` | `#CE2A2A` → `#C0151C` | `#FF7266` → `#FF8C7F` |
| `--able-color-warning-text` | `#995F00` → `#895500` | `#E19000` → `#EF9D22` |
| `--able-color-success-text` | `#007D39` → `#007032` | `#53BE70` → `#5CC678` |
| `--able-color-info-text` | `#056EBF` → `#0062AC` | `#52A9FE` → `#69B4FF` |
| `--able-color-fill-hover` (strength) | 5%, unchanged | 7% → 6% |
| `--able-color-fill-pressed` (strength) | 10% → 8% | 14% → 10% |
| `--able-color-accent-subtle` (strength) | 12%, unchanged | 22% → 15% |

- **Breaking:** with a bright accent in light, checkboxes, radios, switches, sliders, progress, selected dates and the marks on current links are darker than the accent, so they show at 3:1 on every surface, nested ones included. For `#00C2A8` in the friendly product kit, they go from `#00A28C` to `#008F7C`. Solid buttons keep the accent, and an accent that already passed, like the house blue, is unchanged everywhere.
- **Breaking:** `--able-color-focus-ring` changes by a hair in dark (`#497CFF` → `#477BFF`).

#### Colour, high contrast

These apply under `prefers-contrast: more`, and always in kits with `contrast: 'high'`, which the technical machine kit is by default.

- **Breaking:** the same text is solved to 7:1 on the same surfaces.
- **Breaking:** solid fills (`accent`, `danger`, `warning`, `success`, `info`, `selected-background`) meet 7:1 under their labels and 3:1 against every surface behind them. In light, a bright accent becomes a darker fill with a white label: `#FFD400` was `#AB8D00` under black and is now `#6A5600` under white. The house accent is `#1948D7` in light, from `#2456E6`, and `#6D9AFF` in dark, from `#477BFF`. Chart colours and the focus ring follow.
- **Breaking:** hover and press washes are no longer doubled in strength, because they took contrast from the text on them.
- **Breaking:** `--able-control-rim`, the edge of a filled control, is a solid colour at 3:1 or better on every surface, for any accent and relief. It was transparent in flat kits.
- **Breaking:** outlined buttons and choice cards have a stronger edge, at 3:1 or better on every surface and on selected rows. It fell to 2.3:1 on a selected row.
- **Breaking:** relief shading is off. Relief shadows stay.

#### Colour in Aluminium

- **Breaking:** `buildTheme` and the Aluminium engine give the new text, accent and wash colours too, in both contrasts. Text, links, accent fills, their labels, and the hover and press washes are now the same to the last digit on the web and in a native app.
- **Breaking:** Aluminium's `danger`, `warning`, `success` and `info` are now solved as text, and equal the web's `--able-color-danger-text` and its siblings. In the friendly product kit, `danger` is `#D63331` → `#C0151C` in light and `#FF7266` → `#FF8C7F` in dark.

**The web's `--able-color-danger`, `-warning`, `-success` and `-info` differ from the Aluminium tokens of the same name, on purpose.** Aluminium has one token for each status, and it has to be readable as text. The web has two: the plain name is the fill, the `-text` name is the text. The text colour used as a fill is too dark in light and washed out in dark, so web fills keep the status colour itself. In the friendly product kit, the web's `danger` stays `#D63331` in light and `#FF7266` in dark.

#### CSS and types

- **Breaking:** cascade layers are declared in one fixed order, which names Tailwind's layers too: `properties, theme, base, able.reset, able.tokens, able.base, able.components, able.patterns, able.utilities, components, utilities`. Unlayered CSS still beats all of them. If your CSS uses a layer called `base`, it now sits below Able; `components` and `utilities` now sit above it.
- **Breaking:** every kit's id changes, because kits now record `press`. This matters only if you wrote an id into a selector or a `data-able-kit` attribute by hand; use `kitRootProps` or `buildTokens(kit).id`.
- **Breaking:** `useScheme()` can return `'inherit'` as well as `'light'`, `'dark'` and `'auto'`.

#### Components

- **Breaking:** `Calendar` and the date pickers lose `showMonthYearPicker`. The month and year in the header are now buttons that open a month view and a year view, always.
- **Breaking:** `Breadcrumbs` is a list of `Breadcrumb` elements and no longer takes React Aria's collection props such as `items`. Friendly kits draw button-shaped levels by default; pass `variant="chevron"` for the old look.
- **Breaking:** `CommandPalette` no longer listens for Command+K and Control+K by itself. Pass `shortcut` to turn it on. A controlled palette renders no trigger unless you ask for one.
- **Breaking:** `Form` shows an error summary above the fields when a submit is refused. Focus goes to the field when there is one problem and to the summary when there are more. Pass `errorSummary={false}` to turn it off, or place an `ErrorSummary` yourself.
- **Breaking:** a `Dialog` with fields opens with focus on the first field, or on the one marked `autoFocus`, and an `AlertDialog` opens on Cancel. A dialog action that returns `false` or a promise that fails keeps the dialog open; any other result closes it, as before.
- **Breaking:** calendar days, range ends and the today mark follow the kit's corner radius instead of always being round, and every month is six rows tall.
- **Breaking:** available days in a calendar are accent-coloured when `isDateUnavailable` is given. Pass `availability="plain"` to turn it off.

### Added

#### Kit options

- `press: 'none' | 'subtle' | 'firm'`: how much a control gives under the pointer. Friendly kits default to `subtle`, technical kits to `none`.
- `radius` accepts named steps, such as `{ control: 6, large: 8, xl: 12, group: 10 }`. Steps you leave out still follow the control radius. Web only.
- `controlHeight` accepts `{ small, regular, large }` in px. These are final: density does not scale them.
- `motion` accepts `short`, `medium` and `long` in ms. These are final: `speed` does not scale them.
- `layerBase` lifts every stacking level by the same amount, and `layers` sets levels one by one. `DEFAULT_LAYERS` holds the defaults.

#### Tokens

- `--able-press-inset`: how far a pressed control draws in on each side.
- `--able-color-danger-hover`, `--able-color-danger-pressed`, `--able-color-inverse-hover` and `--able-color-inverse-pressed`: solid fills solved to keep their label readable.
- `--able-color-accent-indicator`, with `--able-color-on-accent-indicator` and `-hover` and `-pressed`: the accent where it alone shows a state. Use it in place of `--able-color-accent` for a mark, a filled track or a selected tile of your own.
- `--able-color-selected-edge` and `--able-color-danger-edge`: the edge of something selected, and of something invalid, such as a date range or row. Transparent in standard contrast, and 3:1 or better in high contrast.
- `--able-color-outline-border`: the edge of an outlined button or choice card. It is `border` in standard contrast and `control-border` in high contrast.
- `--able-color-hover-edge`: the edge of a borderless control while hovered or pressed. Transparent in standard contrast, and 3:1 or better in high contrast.

#### Components

- `Button`: `state`, or an `action` that returns a promise, shows pending, success and failure in the same box, with labels, icons and a spinner you can replace. `onLongPress` adds a held press, with a keyboard and context-menu way to the same thing.
- `ButtonGroup`, which folds buttons into a menu by `priority` when space runs out, `MenuButton` and `SplitButton`.
- `ComboBox`: `selectionMode="multiple"` with removable tags, icons and avatars, `onCreate`, `isLoading` and `noMatchesState`.
- `HelpTip`, and `descriptionDisplay="tip"` on fields and choice controls, to put help behind a button. `controlPosition="end"` puts a checkbox, radio or switch at the end of its row.
- `DatePicker entry="text"` reads typed dates such as "12/3", "tomorrow" and "next fri". `timeZone` and `timeZones` state and change the zone of a date with a time.
- `DateRangeFilter`, whose value stays relative ("Last 7 days") or fixed, and relative presets in `DateRangePicker`. `CalendarHeader`, `CalendarGrid`, `MonthGrid`, `YearGrid`, `CalendarPanel` and `PresetList` are exported to build your own.
- `DataGrid`: range selection with Shift and Control or Command, column filters, row reordering by drag or menu, pagination with a page size, and `viewState` to save and restore columns, widths, density, sort and filters.
- `CommandPalette`: avatars, descriptions, tags and a preview of the active result.
- `ChartGrid`, for charts side by side, and chart tooltips that name every series at a point.
- `Skeleton animation`: `pulse`, `wave`, `stagger` or `none`.
- `Dialog size`: `small`, `medium`, `large` or `fit`. The title and actions stay in view while the body scrolls.

#### Language

- `MessagesProvider`, and `messages` on `DesignProvider` and `DesignContext`, supply translated words for components. `strings` on a component replaces its own. `enMessages` holds the English defaults. Some React components still have English words built in.

#### Density

- `data-able-density="compact" | "regular" | "comfortable"` sets the density of any region. `regular` is the kit's own density, and the others are one step either side of it. Compact never shrinks a control below 24 px, and kits for touch or gloves keep their control and row heights.
- `DensityRegion` does the same and carries the density into menus, popovers and dialogs opened from the region. `DesignProvider` and `DesignContext` take a `density` prop.

#### Using it inside an existing app

- `scope="tokens"` on `DesignProvider`, `DesignContext` and `kitRootProps` sets custom properties and the colour scheme, and leaves the app's own elements alone. Layout components and links take the app's own type in this scope; other components look as they do in the full one. The default, `scope="kit"`, is unchanged.
- `OverlayContainer` puts the menus, popovers, tooltips and dialogs opened inside it into an element you choose, so they work inside another library's dialog.
- `scheme="inherit"` follows the CSS `color-scheme` already on the page, for apps that switch with a class.
- `renderTokens(kit, { scheme: 'class', darkSelector: '.dark' })` writes plain light and dark values in place of `light-dark()`.
- `kitColors(kit)` returns each colour token's light and dark values as hex and OKLCH. `hslChannels(hex)` returns the bare channels that `hsl(var(--name))` expects.
- `kitMotion(kit)` returns durations, easings, springs and ready-made transitions for JavaScript animation libraries.

#### Stylesheets

- `layers.css` holds the layer order alone, to import before other stylesheets.
- `styles/core.css`, `styles/react.css`, `styles/marketing.css` and `styles/machine.css`: one stylesheet per family. `core.css` is always needed. `styles.css` is still all of them together.

#### Installing

- `tools/release.mjs` puts the built package on a `release` branch, so an app can install it from git at a pinned commit.

### Changed

- The reset has no specificity, so any rule in a later layer, or any unlayered rule, overrides it.
- In forced colours, the edges and shading above step aside for the system's own.

### Deprecated

- `--able-color-on-fill-hover` and `--able-color-on-fill-pressed`. They are washes over whatever is beneath them, so they cannot promise a readable label. Use the `-hover` and `-pressed` token of the fill itself.

### Fixed

- **Breaking:** `TrendChart` wraps its start and end times onto separate lines when they would overlap. Mixer screens stack the chart and editor when text is enlarged.
- **Breaking:** `AlarmBanner`, `AlarmList` and `ModeSelector` keep labels centred as check marks appear. At narrow widths, modes stack so their names stay legible.
- A utility class could not override the reset when Tailwind was loaded before Able: `px-4` on a plain button had no effect. Import `layers.css` first.
- Popovers, menus, selects, combo boxes, date pickers and tooltips take their `z-index` from `--able-layer-overlay`. React Aria's own inline value, 100000, had put them above toasts, and the kit's level had no effect.
- A tooltip inside a dialog closed as soon as the pointer moved onto it.
- Text on hovered, pressed and selected controls could fall below 4.5:1.
- Opening a tooltip added a gap to pages laid out with flex or grid.
- Text fields ignored presses near their edges.
- Changing the year in a calendar reset the month.
- The bottom corners of a rounded `Table` showed a dark smudge.
- **Breaking:** `Pagination` marks the current page with an accent edge in both languages.
- **Breaking:** `Avatar` has an inset edge on selected rows and current pages so initials stay distinct from the surrounding tint.
- **Breaking:** `DataGrid` groups reorder buttons at the trailing edge to leave a separate target for the cell. A hidden resize input no longer adds a pixel of horizontal scrolling. Bulk buttons show focus outside their fill.
- A selected `List` row had only a faint tint in high contrast. It now has the same solid edge as `Table` and `DataGrid`.
- The outline of a read-only `Checkbox` or `Radio` was below 3:1. It is now dashed and at full strength.
- An empty `ListBox` showed no focus ring.
- A chart's reading could cover the chart's title on a narrow screen. It now opens over the plot.
- On a narrow screen, moving to a chart point out of view with the arrow keys showed no reading.
- Live numbers in `Gauge` and `TankLevel` changed width as their digits changed.
