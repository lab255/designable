# Changelog

All notable changes to `@able.online/design`.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Until 1.0, pin an exact version or commit.

**Breaking** marks anything that can change how an existing page looks or compiles: a token renamed or removed, a token's visible value changed, or a public type narrowed or widened.

## [Unreleased]

## [0.5.2] - 2027-01-02

- Changed: the docs and examples use Able Type 0.4.1, which fixes small figures, the italic j and accents. Letter widths and line heights are the same as in 0.4.0.
- Fixed: a dialog, sheet, popover, menu or command palette opened with the pointer and closed with Escape no longer leaves a focus ring on its trigger. The focus goes back as it was, so a trigger reached with the keyboard keeps its ring. An app with its own dialog can set `data-able-focus="quiet"` on the control that gets the focus back; see `docs/ADOPTION.md`.

## [0.5.1] - 2026-12-28

- Changed: the docs and examples use Able Type 0.4.0, which adds italics and shorter descenders. Upgrade with `npm install @able.online/type@0.4.0`; text can reflow slightly. The kit works with 0.3.1 as before.
- Fixed: apps bundled with webpack, including Next.js, shipped form controls that no page used, with the React Aria code behind them. A page with `Badge` and `Button` drops from 67 to 20 KB gzipped, and one that also has `Link` from 136 to 27 KB. Nothing changes in the API.

## [0.5.0] - 2026-12-26

### Agent family, polished

- **Breaking:** agent panes, messages, requests and tool-call reviews share one inset, one gap scale and four type roles. Status glyphs and spinners sit in one column. Docked panes have a start hairline and no radius; other placements get a full hairline and the dialog radius. Requests keep their decisions in view when content scrolls, and "1 more after this" sits in the request heading. The caller bar fits on one row. Bylines lose their sparkle. Preview notes move into the option picker beside a comparison table. No API or behaviour changes. See `docs/AGENT_POLISH.md`.
- Fixed: call spinners overlapping the title in full density, clipped batch labels, machine request actions scrolling out of view, target outlines that weren't concentric with their field, and an Approve button styled differently in the tether and the dock.
- Changed: in a multiple-choice question with Other, Next joins the pinned action row, so it comes after the Other field in focus order.

### Canvas, texture and kit

- **Breaking:** dots, grid and grain textures default to subtle ink. Set `intensity` to `strong` for the previous dots, or `regular` for the previous grid and grain. A textured technical `Hero` draws its grid in the texture ink. The untextured technical machine Zoom hero has a quieter guide, so its overline meets contrast.
- Changed: examples, docs and the sample site use a cool neutral grey canvas (`#F5F6F8` / `#121418`). The built-in kits are unchanged.
- Added: `typeface` on `createKit` (`able`, `able-luxe`, `able-technical`, or the default `system`) sets the sans and display stacks to Able's own typeface, spaced by optical size, with tabular figures and a slashed zero in readouts. Install `@able.online/type` and import its CSS yourself; without it, text falls back to the system fonts. The face is an alpha: Latin and roman only, with no mono. See `docs/ADOPTION.md`.
- **Breaking:** `press` defaults to `none` in every kit: colour answers, and nothing shrinks. Friendly marketing and product kits used to default to `subtle`; pass `press: 'subtle'` to keep it. Their kit ids change.
- Fixed: an outlined `Button`, `ToggleButton`, `SegmentedControl` segment or `ChoiceGroup` card keeps its outline at full weight while held. The press used to cut into it: at `subtle` it thinned, most visibly in Safari, and at `firm` and `exaggerated` it vanished. The press now lands at once instead of easing, so the outline stays even on the way.
- **Breaking:** the `///` spinner leans 15.8° (`SLASH_LEAN_DEG`, from 20°), the angle of the slash in Able's own typeface.
- Changed: the relief guidance puts flat first and prefers outset for depth; inset is for wells and pressed states. Token output is unchanged.
- **Breaking:** button slash spinners fill their icon slot with brighter resting bars.
- **Breaking:** the laptop frame in `MediaFrame` has a darker base in dark mode.
- **Breaking:** `NumericKeypad` shows range, error and code status at the end of the label row, and reserves space for wrapping errors.
- Fixed: `ProgressCircle` hides its completion tick until the value is complete.

### Components

- **Breaking:** friendly `Breadcrumbs` default to outlined pills (`variant="pill"`). Set `variant="button"` for the previous look. Technical kits keep chevrons.
- **Breaking:** outside technical machine kits, joined solid and soft buttons in `ButtonGroup` meet at a 1px gap that shows the surface beneath. Plain keys use a short hairline. Forced colours keep one contrasting seam. Technical machine kits keep their grey dividers.
- **Breaking:** compact `DataGrid` views keep the toolbar and reorder hint at regular density, so restoring a view doesn't move them. Column headings follow row density.
- Fixed: `DataGrid` value filters open from column headings without crashing, and Clear filters clears every column in one update. Reordering under a filter moves rows within the full custom order.
- Changed: buttons with `longPress` handle Shift+F10 on keydown and the context-menu key on keyup, and suppress the browser's own menu afterwards. A consumer's `onKeyDown` can veto either shortcut with `preventDefault()`.
- **Breaking:** the `DatePicker` time-zone list opens with eight zones, starting with the selection. Scroll or page for the full list, or type to search every zone. Search by city, region or offset is immediate, Clear keeps the current zone until you pick another, and leaving the field commits the best match.
- Added: `ComboBox` takes `popoverClassName` and `renderInput`, and holds its empty-state message while loading.
- Fixed: moving focus inside `DateField`, `DatePicker`, `ChoiceGroup`, `HoldToConfirm`, `TagField` and `PasswordField` no longer restyles the whole document (about 690 elements per change, now 2).
- Fixed: an overflowing `TabList` fades only its hidden edges, keyboard activation works when the list itself has focus, and Shift+Tab leaves the tab bar.
- Fixed: `Tree` announces when a lazy branch starts and finishes loading, with the number of children.
- Fixed: `InlineEdit` keeps the reading row's height while editing.

## [0.4.0] - 2026-12-22

### House accent, small corners and prices

- **Breaking:** the house accent is brand teal T1 `#0E7EA6` (exported as `ABLE_TEAL`), replacing the blue `#2456E6`. Every built-in kit, the native kit TOML files and the chart and focus colours derived from the accent follow. Pass `accent: ABLE_BLUE` to keep the old blue. The core engine's `DEFAULT_ACCENT`, which mirrors Aluminium's `DesignKit::new`, is unchanged.
- **Breaking:** a kit whose control radius is between 0 and 4px now draws its corners as squircles unless it sets `corners`. Larger corners stay circular arcs. No built-in kit is affected.
- Changed: prices in `PricingTable` and `ComparisonTable` use proportional figures, which removes the gap after the currency sign and inside 11. Values in table cells stay tabular.
- Fixed: with proportional figures, a price in `PricingTable` and `ComparisonTable` keeps the width of its widest period, so the unit and the cell don't move when the billing period changes.

### Canvas and texture

- Added: `canvas` on `createKit` and `recolorKit`: a host's page colour for light and dark, with an optional high-contrast pair. Surfaces re-anchor around it and every text and edge colour is solved again. Kits without a canvas are unchanged. See `docs/CANVAS.md`.
- Added: `texture` on `createKit` (`dots`, `grid`, `grain` or `auto`), the `Texture` component, and a `texture` prop on `Section`, `Hero` and `CTA`. Off in high contrast, forced colours, reduced transparency, print and machine kits.
- Added: tokens `--able-color-texture-ink`, `--able-texture-pitch` and `--able-texture-mask`.
- **Breaking:** `KitWarning` gains the kinds `canvas`, `canvas-native` and `texture`. Code that switches over every kind needs three more cases.
- **Breaking:** `AbleKit` and `CoreKit` gain an optional `canvas`, `WebKit` an optional `texture`, and `kitRootProps` can return `data-able-texture`. Code that builds these types by hand still compiles; code that enumerates their keys sees new ones.
- Changed: under a kit that declares a texture, a `plain` `Section` on a painted page is transparent, so the pattern runs through it. Pass `texture={false}` for an opaque band.
- Note: `toAluminiumToml` leaves the canvas out until Aluminium supports it; `validateKit` says so.
- Added: `ground="window" | "group"` on `Texture`, which sets the scope-only `--able-texture-ground` so controls on a local texture are backed by the colour actually beneath them.
- Changed: in a textured scope, controls and badges with a translucent fill at rest (and a pressed link) sit on an opaque backing of the ground, so the pattern never shows through a control. Untextured pages are unchanged.
- Fixed: in class mode with `contrast: 'system'`, dark panes use the high-contrast thumb colour (`#FFFFFF`) when increased contrast is requested.
- Fixed: `buildTokens` accepts `accent: 'system'` and uses the documented web fallback for derived colours, including agent and chart colours.
- Fixed: hovering inside a selected `RangeCalendar` range keeps readable text in forced colours.
- Fixed: nothing transitions inside a closed `Disclosure` panel. Chromium skips rendering there, so a transition that started inside never settled, and tools that wait for animations (Storybook's play, Playwright) stalled for seconds.


### Packaging and adoption

- **Breaking** — Install `react-aria-components` as a peer at `^1.23.0`. Able and host controls need the same copy for focus, overlays and context.
- Added per-component stylesheets for React, marketing and machine components. Load `styles/core.css` first, then entries such as `styles/react/Select.css`. The family stylesheets and `styles.css` remain available.
- Added `createKit`, `recolorKit` and the `KitColors` type to `@able.online/design/react`. The root and React entries share one engine and token cache. In React Server Components the functions from `/react` are client references. Import them from `@able.online/design` to call them on the server.
- Added source maps for all JavaScript entries and shared chunks.
- Fixed unused controls and English messages in small bundles. Date parsing now prepares its English vocabulary on first use. Each React entry carries one client directive.
- **Breaking** — The fallback kit in `styles/core.css` and `styles.css` now sits directly in `able.tokens`. Check overrides that relied on its lower priority in a nested layer.

## [0.3.0] - 2026-12-22

### Agent family, redesigned

The agent family shipped in 0.2.0 is rebuilt around tool calls, modes and human-in-the-loop decisions. See `docs/AGENTIC.md`, which also lists every rename in §9.4.

- **Breaking:** the model is now *tool calls* rather than proposals. The provider takes `tools` (each with `risk`, `effect`, `preview`, `run`, `undo`, `handoff`) instead of `actions`. An adapter yields call and turn events that map onto the Claude Messages API, and receives exactly one result for every tool call. That covers denials, Stop, retries and anything that finishes later, which arrives as a notice. `useAgentActions`, `proposals`, `accept`, `reject`, `resolve` and `canAccept` are replaced by `calls`, `approve`, `deny`, `answer`, `applyOption`, `dismiss`, `canApprove`, `canApplyOption` and `completeHandoff`.
- **Breaking:** removed `ProposalCard`, `ChangeList`, `AgentSteps`, `AgentStatus`, `AgentActivity`, `AgentMarker`, `MachineProposal` and `isPendingChange`. In their place:
  - `AgentDock`, `AgentCall`, `AgentCallGroup`, `AgentQuestion`, `AgentPreview`, `AgentModeSwitch`, `AgentPermissions`, `AgentLauncher`, `AgentSessionBar` and `MachineHandoff`;
  - on the console side, `AgentBadge` and the tether.
- **Breaking:** removed the tokens `--able-agent-hatch`, `--able-agent-wash` and `--able-shadow-agent`. `data-agent-state` values follow the new target states.
- Added: modes *Ask*, *Assist* (the default) and *Auto*.
  - Auto runs only reversible calls, within the app's scopes, up to 50 per run, and asks before it is first turned on.
  - "Always allow" lasts for the conversation.
  - Irreversible and consequential calls always need the confirmation dialog; `approve()` refuses them without `{ confirmed: true }`.
  - Physical actions are never run: they are handed to the operator's own guarded control and settled only by `completeHandoff`.
- Added: external agents through sessions (`openSession`, `pauseSession`, `closeSession`), for example an MCP client.
  - Sessions are capped at Assist, with random connection ids and grants tied to the connection.
  - A session can't act unattended unless opened with `unattended`, and then only for plain reads.
  - Calls run by a backend are approvable only while the backend holds them; otherwise they show as *Done elsewhere*.
- Added: questions (choice, multi, text and form, with validated answers) and option previews. Previews compare parameter sets without applying them, and go out of date when the person edits the console.
- Added: `ghostValue` on TextField, NumberField, TextArea, Select, ComboBox, DateField, InlineEdit, Switch, Checkbox, RadioGroup, SegmentedControl and Slider. It shows a proposed value without changing the control's box or its accessible value. InlineEdit never saves a ghost on blur.
- Added: `retainedRows` on `DataGrid`, and an overlay and dashed `line()` helper on Charts and `TrendChart`.
- Added: a reference Claude API adapter in `apps/workspace`. It runs only when a key is set, through a local server route, and the key never reaches the browser.
- Layout: no highlight, badge, ghost, tether or dock change moves the app or a control under the pointer. The layout gate gains `parameters.layoutShift.flow`, which lets a conversation transcript grow while checking that the reading position holds.

### Kits, tokens and provider

- **Breaking:** kit stylesheets are wrapped in `@layer able.tokens` and declare the full layer order, so host rules in later layers can override kit tokens. Pass `renderTokens(kit, { layer: false })` to wrap them yourself.
- **Breaking:** skeleton ink rises to 10% in light and 13% in dark. Default switch widths round to even pixels.
- Added: kit inputs `controlText.small`, `rowHeight`, `iconInk: 'quiet'`, `toggleTrack`, `highlight: 'glide'` and `tooltipDelay`. Clamped values are reported in `buildTokens(kit).warnings`.
- Added: `recolorKit(kit, { accent, status })` and `KitColors`. Derived colours keep contrast, and equivalent hex values give the same kit id.
- Added: `scheme="class"` with `darkSelector` on the providers, `KitStyle` and `kitRootProps`. Nested providers inherit it, and invalid selectors throw.
- Fixed: the token cache is bounded to the 32 most recent ids, and unused preset kits are no longer built.

### Controls

- **Breaking:** `TooltipTrigger`'s default delay is 700 ms (was 1,500). It follows the nearest kit's `tooltipDelay`, and an explicit `delay` still wins.
- **Breaking:** accent and danger ghost and outline buttons hover and press in their own tone.
- **Breaking:** SettingList rows follow the row-height token and keep their minimum targets.
- **Breaking:** ListBox, ComboBox and CommandPalette empty messages use the quiet, row-sized EmptyState.
- Changed: when a Dialog assigns initial focus to a prefilled, editable, single-line input, it selects the value, so typing replaces it. Read-only fields and an app's own `autoFocus` are left alone.
- Added: `EmptyState size="small"`, with inline prose and a link action. Small controls take `--able-text-control-small`, and quiet icon ink is available as a kit option.
- Fixed: SegmentedControl's focus ring uses the focus colour, and the `more` glyph has stronger dots.
- Fixed: Field reveal, clear, picker and stepper buttons keep 24 px press targets in compact controls without changing the field's height.

### Lists and overlays

- Added: with `highlight: 'glide'`, one highlight travels between menu and picker rows without moving them. It works in RTL and in virtualised lists, and falls back in forced colours.
- Fixed: Menu, Tree and List rows show the keyboard focus ring only for keyboard use, not on pointer hover.
- Fixed: custom row heights hold in compact checkbox rows and in pickers with avatars.
- Fixed: Able popovers inside another library's dialog (Radix, or one that focuses its first control) return focus to their trigger, and no longer swallow the next outside press.

## [0.2.0] - 2026-12-21

### Agent family (new)

- Added: `@able.online/design/agent` and `@able.online/design/styles/agent.css`, a family for an in-app assistant that proposes changes the app applies. See `docs/AGENTIC.md`.
  - Core: `AgentProvider`, `useAgent`, `useAgentActions`, `useAgentPane`, `useAgentTarget`, `useAgentScope` and `createScriptedAgent`. The core enforces a trust ladder by risk class and purpose: machine kits only propose, consequential changes need a confirmation (Undo too), and irreversible ones are finished by the person (`resolve(id, 'done-by-person')`). A change whose value moved becomes a conflict, never a write, and nothing the person is editing is overwritten. `canAccept` and `canUndo` take one id or a set and give the reason when they refuse.
  - Marking: `AgentTarget`, `AgentMarker`, `AgentScope`, `AgentOffscreenHint` and `targetAttributes(id)`. Targets in the console show suggested, applying, applied, conflict and failed, each with its own shape, glyph and word, and marking never moves layout. `AgentDiff` shows the old value struck through beside the new one, with its unit.
  - Conversation: `AgentPane` (dock, sheet or concierge, F6 between pane and console), `AgentThread`, `AgentMessage`, `StreamingText` with a safe Markdown subset, `AgentComposer`, `AgentStatus`, `AgentSteps`, `AgentSources` and `SuggestedPrompts`.
  - Review: `ProposalCard`, `ChangeList` with a review sheet for large batches, `AgentActivity` with Undo, and `MachineProposal`, which hands off to the operator screen's own guarded control.
- Added: agent tokens in every kit (`--able-color-agent`, `-on-agent`, `-agent-text`, `-agent-subtle`, `-agent-edge`, `--able-agent-hatch`, `--able-shadow-agent`, `--able-agent-bracket` and friends) and an `agent` kit option. The agent's hue keeps clear of the accent and the status colours, so it is teal with the stock accent. Existing tokens are unchanged.
- Added: icons `stop`, `send`, `attach`, `undo` and `locate`.
- Added: `rowProps` and `gridRef` (with `reveal`) on `DataGrid`, `items[].rowProps` on `PropertyList`, and `initialDraft` and `onEditingChange` on `InlineEdit` and `SetpointEditor`. None mention the agent; defaults are unchanged.
- Added: `overlay` on `TrendChart`, to draw bands or marks in data time over the plot.

### Busy indicators and press

- **Breaking:** busy indicators no longer step in machine kits. Spinner, indeterminate ProgressCircle and ProgressBar, and a waiting Button turn or glide smoothly there too, at a calmer pace.
- **Breaking:** a waiting Button in a technical kit shows a turning ring, not eight stepping ticks. Pass `spinner: 'dots'` to `createKit`, or `spinnerVariant="dots"` to the button, for discrete marks.
- **Breaking:** an explicit `press` level now applies in machine kits, which used to force it to 0. Their default is still `none`. Friendly machine kits now report `press: 'none'` instead of `'subtle'`; what they draw is unchanged.
- Added: `Spinner variant="ring" | "dots" | "slashes"`, `spinnerVariant` on ProgressCircle, Button and ComboBox, and a kit-level `spinner` parameter (`data-able-spinner` on the scope). `SLASH_LEAN_DEG` (20°) is the lean of the slashes.
- Fixed: a dot in the middle of Spinner, ProgressCircle and the ComboBox loading spinner. The undrawn completion tick painted a round cap at its start; it is no longer drawn until the value completes.

### Text, buttons and small controls

- **Breaking:** `CodeBlock` centres and morphs Copy into Copied. Without a title it places Copy beside the first line, fades the scrollable edges and keeps the language in the accessible name.
- **Breaking:** `InlineEdit` reserves the reading box during editing, and is at least 12rem wide (or its container's width) so a short value leaves room to type. In `PropertyList`, a single-line `TextField` replacing a plain value beside an action uses the value's space. Short actions reserve room for Edit and Done.
- **Breaking:** `TextMorph` (and `Button labelTransition="morph"`) centres its text in a box that never changes size, instead of setting it at the start. On a change the shared start slides sideways to its new centred place while the rest cross-fades; nothing moves up or down. The markup inside is now `.able-TextMorph-text > .able-TextMorph-line` (prefix, `.able-TextMorph-leaving`, `.able-TextMorph-part`); `.able-TextMorph-tail` is gone.
- **Breaking:** every seam between adjacent visible buttons in a joined `ButtonGroup` is one hairline in the control border colour, in every kit and state. Filled buttons used to be parted by a gap showing what was behind them, and ghost buttons had no line. A filled `SplitButton`'s action and chevron share one uninterrupted surface.
- **Breaking:** `Banner`'s dismiss button always sits in the top trailing corner, level with the first line, instead of moving under the text with the action. The action shares the first line only when the whole message fits on one line beside it; otherwise it sits under the text. The glyph and the close glyph are inset as far from the side as from the top, so the start padding grows slightly. `.able-Banner-controls` is gone.
- **Breaking:** `PropertyList` with `actionPlacement="end"` puts every row's actions in one trailing column, each as wide as the widest, so Copy and Edit line up and centre alike. The list is a grid with subgrid rows when any row has an action.
- Added: `TextMorph` (and `Button labelTransition="morph"`) keeps the longest run two texts share wherever it sits, not only a shared start: "Verified" to "Not verified" keeps "erified" and fades "V" out and "Not v" in before it. A run in the middle counts from three characters. The line's parts are now the new start, the shared run (`.able-TextMorph-shared`) and the new end, with the old start and end (`.able-TextMorph-leaving`, `data-side="start"` for the start) fading out beside the run.
- Fixed: `TextMorph` (and `Button labelTransition="morph"`) is now visible as a slide. It takes 360–520 ms instead of the kit's 200 ms medium duration, runs in machine kits too (it used to swap instantly there), and the old ending drops away at once while the new one fades in almost straight after (from about 45 ms, done by about 210 ms), so the two no longer smudge together. Under reduced motion the endings fade out and in instead of swapping instantly.
- Fixed: a `HelpTip` already open from hover no longer closes and reopens when it is pressed; the press pins it.
- Fixed: a checkbox or radio box keeps its press origin at its centre while the press eases out, even when an app sets `transform-origin` on its elements.

### Navigation and panes

- **Breaking:** overflow chevrons in `TabList` now follow the tabs in the focus order. Enter and Space scroll by a page.
- Added: `tabs` messages `earlier` and `later`, the names of the two overflow chevrons.
- **Breaking:** in a narrow `Pagination` with a page field, the visible “Page” prefix drops away to keep the field, total and both arrows on one line. The field keeps its accessible name.
- **Breaking:** `Stepper` and `Wizard` no longer mark optional steps. The `optionalDisplay` prop, the `optional` field on a step and the `stepper` messages `optional` and `optionalTip` are removed; say what a step needs in its own content instead.
- **Breaking:** the current step's underline in `Stepper` is one rule in every kit: under the whole step, square-ended in technical kits and round-ended in friendly ones.
- **Breaking:** with `underline={false}`, steps you can go back to are no longer underlined as links either. They answer the pointer with a wash, now as wide after the label as before the number.
- **Breaking:** a step with an error shows a plain exclamation mark in its number's frame, not the danger octagon. New icon: `exclamation`.
- **Breaking:** `TabList` is wrapped in a `.able-TabList-frame`, which now draws the list's rule. Tabs that overflow scroll without a scrollbar or gutter; the side that hides tabs fades, and a chevron there scrolls by a page for a pointer. CSS that targeted `.able-Tabs > .able-TabList` must target `.able-Tabs > .able-TabList-frame > .able-TabList`.
- **Breaking:** the grip menu of `SplitPane` (and of `PaneLayout`'s separators) offers sizes, One third, Half and Two thirds, each with a small picture of the split, instead of wider, narrower and equal sizes. The arrow keys still make the pane wider or narrower. The `splitPane` messages `wider`, `narrower`, `taller`, `shorter` and `equal` are no longer shown.
- Added: `presets` on `SplitPane` and `PaneLayout` (`{ size, label, description? }`), and `handleAlign="center" | "start"` to put the grip at the top of a separator. New `splitPane` messages: `oneThird`, `half`, `twoThirds`, `sizes`, `more`.

### Article, media and motion

- **Breaking:** `Contents` focuses the chosen heading and replaces the current history entry with its fragment. Scrolling respects the heading’s scroll margin and is smooth unless reduced motion is requested.
- **Breaking:** `DeviceFrame` rounds the case and screen to match the device even in square kits. The phone camera floats inside the screen.
- Added: `device="laptop"` on `DeviceFrame`.
- **Breaking:** `Marquee` and a scrolling `LogoCloud` slow to quarter speed on hover or focus. Click, tap, Enter or Space on the row toggles a persistent pause. The separate pause button is hidden by default.
- Added: `pauseControl` on `Marquee` to show the pause button, and `marquee` messages `pauseHint` and `resumeHint`.

### Machine

- **Breaking:** `AlarmList` gives each action an equal share of the row and stacks full-width actions in narrow panels.
- **Breaking:** `NumericKeypad` reserves one line above the value for the range, validation message or digit count. The display announces the full message even when it ends in an ellipsis.
- **Breaking:** `HoldToConfirm` reserves room for its instructions and shows the keyboard alternative in the same space as the hold key.
- **Breaking:** `SetpointEditor` exposes a spinbutton. Tab goes directly from a valid change to Confirm, followed by Cancel and the optional keypad, and they are laid out in that order: Confirm now comes before Cancel, and the keypad sits below the actions. The step keys remain available by pointer. Page Up and Page Down move ten steps, and Home and End move to the limits.
- Fixed: machine screens keep the header and soft keys in place while only the main pane scrolls.

### StatCard and tables

- **Breaking:** `StatCard` sets its unit about a thin space after the value instead of a control gap. The value and unit are now one `.able-StatCard-figure` paragraph (`.able-StatCard-value`, `.able-StatCard-unit`) rather than two `Text`s; CSS that resized the value through `.able-Text[data-role='large-title']` must target `.able-StatCard-figure`.
- **Breaking:** `StatCard`'s trend is drawn as an icon instead of a text arrow: a single bent stroke for a strong change and a zig-zag for a slight one (under half of `fullAt`), rising or falling; steady keeps a level arrow. New icons: `trend-up`, `trend-down`, `trend-up-slight`, `trend-down-slight`.
- Added: `unitAlign="baseline" | "top"` on `StatCard`; `top` hangs the unit from the top of the value's figures.
- **Breaking:** in friendly kits, `Table` and `PropertyList` drop the hairlines between rows (and under the table header) and group by space and the tinted header. Under the table's rounded corners, the first and last columns, the header and the last row are inset so text sits as far from the side as from the top or bottom edge. Technical kits are unchanged.

### Data, dates and search

- **Breaking:** `DataGrid`'s edge handle (`handle="edge"`) has no divider line; it is a tonal strip that darkens on hover and press. In cards it sits at the start by default.
- **Breaking:** buttons in `DataGrid`'s bulk bar use footnote type, so each is exactly a small button, like the grid's other controls.
- **Breaking:** `Pagination` shows the typeable page field by default when there are more than 7 pages; pass `pageInput={false}` for numbered buttons. Beside the field the previous and next arrows are ghost buttons, so the field is the only box.
- **Breaking:** `CommandPalette` defaults to one column: icon, title, tags and one line under the title (the description, or the matching snippet when the query matches it). The two-pane layout is `preview="pane"`; `showPreview` is deprecated and means the same.
- **Breaking:** an applied `DateRangeFilter` is marked with a small dot on its calendar icon instead of tinting the icon in the accent. Its border stays neutral.
- Added: `handleSide="start" | "top" | "end"` on `DataGrid` for the edge handle; `top` lays the grip across the top of each card (in a table it stays at the start).
- Added: `suffix` on `ComboBox`, for a clear button or similar inside the field before the chevron. Buttons in it do not open the list.
- Added: the date picker's time zone field has a clear button (`datePicker.clearZone` message). Select-all and delete also empties it.
- Fixed: the time zone field filters by city, country or abbreviation as you type, and is fast enough to keep up: the list is capped at 12 matches, drawn a moment after the text, and no longer virtualised. Text that names no zone stays in the field with a "No zone matches" error instead of reverting.
- Fixed: `Calendar availability="text"` underlines available dates in the accent as well as setting them heavier, so they are marked in every kit and scheme, and do not read as today.
- Fixed: the separators in an empty `DatePicker` field are as faint as the dd/mm/yyyy placeholders.

## [0.1.0] - 2026-12-18

The first release on npm.

### Breaking

#### Relief and press

- **Breaking:** controls are flat by default in every kit. Friendly marketing and friendly product kits were raised (`relief: 'pop'`). To keep the old look, pass `relief: 'pop'` to `createKit`.
- **Breaking:** a press gives less. In friendly marketing and product kits each edge of a held control draws in 0.25 px (`--able-press-inset`), and `--able-press-scale` is `0.996`, from `0.97`. See `press` below.
- **Breaking:** `press` has four levels: `none` (0 px), `subtle` (0.25 px), `firm` (1 px) and `exaggerated` (2.5 px). What `firm` drew before is now `exaggerated`, and what `subtle` drew is now `firm`. To keep the old look, pass `press: 'firm'` where you had the default or `subtle`, and `press: 'exaggerated'` where you had `firm`. `--able-press-scale` follows: `0.996`, `0.985` and `0.96`.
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

- **Breaking:** large fields and large buttons use larger type, one eighth above body (`size="large"` on TextField, DateField, Select, ComboBox, Button). They were only taller before. The control heights have not changed.
- **Breaking:** with `pageInput`, Pagination wraps "of N" under the page field when the row does not fit.
- **Breaking:** `Calendar` and the date pickers lose `showMonthYearPicker`. The month and year in the header are now buttons that open a month view and a year view, always.
- **Breaking:** `Breadcrumbs` is a list of `Breadcrumb` elements and no longer takes React Aria's collection props such as `items`. Friendly kits draw button-shaped levels by default; pass `variant="chevron"` for the old look.
- **Breaking:** `CommandPalette` no longer listens for Command+K and Control+K by itself. Pass `shortcut` to turn it on. A controlled palette renders no trigger unless you ask for one.
- **Breaking:** `Form` shows an error summary above the fields when a submit is refused. Focus goes to the field when there is one problem and to the summary when there are more. Pass `errorSummary={false}` to turn it off, or place an `ErrorSummary` yourself.
- **Breaking:** a `Dialog` with fields opens with focus on the first field, or on the one marked `autoFocus`, and an `AlertDialog` opens on Cancel. A dialog action that returns `false` or a promise that fails keeps the dialog open; any other result closes it, as before.
- **Breaking:** calendar days, range ends and the today mark follow the kit's corner radius instead of always being round, and every month is six rows tall.
- **Breaking:** available days in a calendar are accent-coloured when `isDateUnavailable` is given. Pass `availability="plain"` to turn it off.
- **Breaking:** the month and year in a calendar header are quiet text buttons, with no chevron or fill until hovered or focused. The month and year views have a "Back to" button, and Escape, that return to the day grid without changing the date.
- **Breaking:** available days sit on an accent tile (`availability="accent"`, the default). Pass `availability="text"` for accent figures only, as before.
- **Breaking:** a calendar showing several months shows the neighbouring months' days, faint and not selectable, so months of five and six weeks line up. Pass `outsideDays="hidden"` to hide them.
- **Breaking:** the current preset in `PresetList`, `DateRangePicker` and `DateRangeFilter` is marked with a tick instead of an accent-outlined button, and an applied `DateRangeFilter` marks only its icon in the accent.
- **Breaking:** a standalone `Disclosure` puts its chevron at the trailing edge of a full-width trigger, as `Accordion` does. Pass `chevronPosition="start"` for a trigger shaped to its title with the chevron leading.
- **Breaking:** `Stepper` and `Wizard` mark an optional step with a small grey ring and a legend instead of the word "Optional" under its label. Pass `optionalDisplay="text"` for the word (now in small type) or `"tip"` for an info tip. Every step reserves the current step's underline, so moving on no longer changes heights.
- **Breaking:** `FilterBar` is two rows: the filter menus, then an applied row that is always there, with the count and "Clear all" first and the tokens after them. "Clear all" is a small button and keeps its place, hidden, when nothing is applied; the saved-view button is as wide as its longest name. Apps that styled `.able-FilterBar-applied` as a wrapping flex item no longer need to.
- **Breaking:** `SplitPane` has a new separator: a hairline in a hit-target-wide gutter with a grip at its centre, instead of a collapse button above two short lines and a size popover. Drag it, use the arrow keys on it (Shift for bigger steps), Home and End, or press the grip for a menu of sizes; Enter, the menu or dragging past the edge hides the leading pane, and the grip shows it again. The panes share their space by ratio, so the gutter no longer counts against the leading pane's percentage. `label`, `primary`, `defaultSize` and `storageKey` work as before.
- **Breaking:** indeterminate `ProgressBar`, `ProgressCircle` and `Spinner` move in every kit and under reduced motion: they used to stand still in machine kits and with reduced motion, which reads as stuck. Machine kits step instead of gliding; with reduced motion they stay in place and pulse slowly. The bar's segment now eases at both ends instead of stopping hard at the start.
- **Breaking:** `DataGrid` puts a row's disclosure chevron inside its first cell, before the value, instead of in a column of its own. A reorderable grid leads each row with its drag handle, before the checkbox; the Move menu stays at the trailing edge and is gone from grids that cannot be reordered. Under a paginated grid the page buttons give way to "Page [3] of 42" and the per-page menu, and the hint text below the grid is gone. Buttons in the selection bar and under the grid take the grid's small control size.
- **Breaking:** `DataGrid` column menus are a sort row (ascending and descending; press the current one again to clear it) over a filter suited to the column's type. `DataGridViewState.filters` values widen from `string` to `DataGridFilter`: a string, `{ values }`, `{ min, max }` or `{ from, to }`. A string still filters as text.
- **Breaking:** `PropertyList` puts Copy and other actions at the trailing edge of the row. Pass `actionPlacement="inline"` to keep them beside the value.
- **Breaking:** a chart's reading is a raised card in the label colour instead of an inverse tooltip, with no frame around the current series or behind the series marks; the category and the current series are bold, the rest regular. A `DonutChart` reading opens beside its slice, from the slice or its row in the key, and the slice thickens.
- **Breaking:** `ChartGrid` panels have a value scale in a gutter as wide as the widest scale label in the grid, so every plot starts and ends at the same place; their ranges are rounded to readable steps (91 becomes 100). Pointing at or focusing a category marks it in every panel (`linked`, on by default), and the panels scroll together.
- **Breaking:** a held `Button`, a `SegmentedControl` segment and a `ChoiceGroup` card draw in by painting, not by moving: the fill is clipped `--able-press-inset` in on every edge, round and squircle corners included, and the border box and label stay put. Outer glints from `pop` and `inset` relief are clipped while held.
- **Breaking:** a `Button`'s pending spinner keeps moving in machine kits (in steps) and under reduced motion (a slow pulse instead of a turn).
- **Breaking:** a `Banner` with an action keeps the action and the dismiss button together on one line. On one line, the icon, text and buttons share a centre; wrapped, the icon sits on the first line.
- **Breaking:** `ComboBox` highlights the first match as you type: Enter or Tab takes it, the arrow keys move it, and Space toggles only after an arrow key moved the highlight. Tab with nothing typed moves on without choosing. While loading, the spinner takes the leading picture's place, or the chevron's, in the field.
- **Breaking:** a labelled `InlineEdit` in body text is at least as tall as a small button, so opening it no longer makes the row taller.
- **Breaking:** `FileUpload` stacks the picture, the words and the button when its drop area is narrow or taller than wide (`orientation="auto"`, the default). Pass `orientation="horizontal"` for the row in every width.
- **Breaking:** `TagField` and multiple `ComboBox` pills are spaced by a step that grows with the field size.

### Added

#### Kit options

- `press: 'none' | 'subtle' | 'firm' | 'exaggerated'`: how much a control gives under the pointer, from colour alone to a 2.5 px squeeze. Friendly kits default to `subtle`, technical kits to `none`.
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
- `TextMorph`, a short text that morphs into the next ("Copy" to "Copied"): the shared start stays still, the rest cross-fades inside a box reserved for the widest text. `Button labelTransition`: `fade` (default), `zoom` (the earlier look, where the state glyph grows in), `morph` or `none`. The default no longer scales the glyph.
- `ButtonGroup`, which folds buttons into a menu by `priority` when space runs out, `MenuButton` and `SplitButton`.
- `ComboBox`: `selectionMode="multiple"` with removable tags, icons and avatars, `onCreate`, `isLoading` and `noMatchesState`.
- `HelpTip`, and `descriptionDisplay="tip"` on fields and choice controls, to put help behind a button. `controlPosition="end"` puts a checkbox, radio or switch at the end of its row.
- `DatePicker entry="text"` reads typed dates such as "12/3", "tomorrow" and "next fri". `timeZone` and `timeZones` state and change the zone of a date with a time.
- `RangeCalendar modifierSelection`: Shift and click stretches the range from its anchor; Ctrl or Command and click starts a new one. Off by default.
- `DatePicker parsePaste`: pasting an ISO 8601 date or date-time fills the field, moves a time with an offset into the field's zone, and announces how it was read. On by default for `entry="text"`.
- `DatePicker` zone picker: type a city, a country or an abbreviation such as PST. The list is virtualised and the search index is built while the page is idle.
- `DateRangeFilter`, whose value stays relative ("Last 7 days") or fixed, and relative presets in `DateRangePicker`. `CalendarHeader`, `CalendarGrid`, `MonthGrid`, `YearGrid`, `CalendarPanel` and `PresetList` are exported to build your own.
- `DataGrid`: range selection with Shift and Control or Command, column filters, row reordering by drag or menu, pagination with a page size, and `viewState` to save and restore columns, widths, density, sort and filters.
- `CommandPalette`: avatars, descriptions, tags and a preview of the active result.
- `ChartGrid`, for charts side by side, and chart tooltips that name every series at a point.
- `ChartGrid direction`: `row` (default) or `column`, which stacks the panels on one shared category axis so a category's readings line up down the page. `linked={false}` turns off the shared crosshair. Line, area and bar charts mark the category under the pointer or focus.
- `StatCard trendTone` (`none`, `icon`, `value` or `row`), `goodDirection` (`up` or `down`), `delta.change` and `fullAt` (default `0.1`): the change is green when good and red when bad, paler the smaller it is, at full strength from `fullAt`. The arrow and the word still give the direction, and screen readers hear "better" or "worse".
- `Skeleton animation`: `pulse`, `wave`, `stagger` or `none`.
- `Dialog size`: `small`, `medium`, `large` or `fit`. The title and actions stay in view while the body scrolls.
- `Tabs variant`: `underline` (default), `pill` (button tabs at the control radius) or `attached` (folder tabs joined to a framed panel), in both orientations.
- `Disclosure chevronPosition`: `end` (default) or `start`.
- `Stepper`: `optionalDisplay` (`mark`, `text`, `tip`), `underline`, `onStepChange` (visited steps become buttons, to go back), and on vertical steppers `connector="line"` with `connectorFill` (`progress` or `none`). `Wizard` passes them on.
- `SplitPane`: `orientation="vertical"`, controlled `size` and `collapsed`, `minSize`, `maxSize`, `collapsible`, `fill` (panes fill a set height and scroll on their own) and `reflow="none"`.
- `PaneLayout`, an opt-in desktop workspace: tabbed groups of panes, split in half, resized, reordered and moved by drag, menu or keys. The layout is a JSON tree, controlled or not, with `openPane`, `movePane`, `splitPane`, `closePane` and friends to change it. `AppShell mainLayout="panes"` hands it the main region edge to edge; without it AppShell is unchanged.
- `ProgressBar indeterminateStyle`: `sweep` (default; glides end to end and back) or `pass` (runs through and leaves at the end). `ProgressCircle` draws a tick once the ring closes.
- `Pagination pageInput`: a typed page number, "Page [3] of 42", for long runs. Enter or leaving the field goes there; a number out of range goes to the nearest page and says so; Escape restores it; the arrow keys step.
- `DataGrid handle`: `grip` (default; square dots in technical kits, round in friendly) or `edge` (a rail down the row's leading edge, along the top of a card). Rows slide out of the way while one is dragged. Shift and click on a row's checkbox selects the run from the last one pressed. A grid over 200 rows is virtualised with or without pagination. `DataColumn filter` (`text`, `values`, `number`, `date` or `false`) and `filterValues` choose the column's filter.
- `PropertyList`: `action` for any control in the action slot, `edit` for a field in the value's place, and Copy morphs into Copied in place.
- `Tree handlePosition`: `end` (default) or `start`. `TreeNode expectedChildren` shows that many skeleton rows, at the children's depth, while a branch loads.
- `CommandPalette`: `snippet`, a line of matching text under a result, which search also reads.
- `Form validationErrors` takes `{ message, suggestion }` for a field. The field shows a "Use sam@example.com" button that fills the field, clears its error, says what changed and leaves focus in the field. `useErrorSummary` gains `resolve(field)`, which takes a problem off the list without moving focus.
- `FileUpload orientation`: `horizontal`, `vertical` or `auto` (default).
- `HelpTip`: opening one closes any other in the document.
- A `MenuButton` "Split" story, showing when to reach for `SplitButton` instead.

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

- A selected List row after the first drew its high-contrast edge one hairline short of the row.
- An expandable DataGrid sized its first column without the room its chevron takes, which wrapped a short header and left its sort button under the hit target in machine kits.
- Busy indicators (ProgressBar, ProgressCircle, Spinner, Button's spinner) stopped in machine kits and under reduced motion. They now step in machine kits and pulse in place under reduced motion.
- **Breaking:** `TrendChart` wraps its start and end times onto separate lines when they would overlap. Mixer screens stack the chart and editor when text is enlarged.
- **Breaking:** `AlarmBanner`, `AlarmList` and `ModeSelector` keep labels centred as check marks appear. At narrow widths, modes stack so their names stay legible.
- A utility class could not override the reset when Tailwind was loaded before Able: `px-4` on a plain button had no effect. Import `layers.css` first.
- Popovers, menus, selects, combo boxes, date pickers and tooltips take their `z-index` from `--able-layer-overlay`. React Aria's own inline value, 100000, had put them above toasts, and the kit's level had no effect.
- A tooltip inside a dialog closed as soon as the pointer moved onto it.
- Text on hovered, pressed and selected controls could fall below 4.5:1.
- Date field placeholders ("dd / mm / yyyy") are evenly spaced in every kit.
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
- `Avatar` initials were set low by the space kept for descenders. They are centred on their capitals.
- A `Checkbox` and `Radio` press shrinks from the box's centre in every `controlPosition`.
- The `Switch` on and off marks in technical kits are drawn on whole pixels, one weight for both, so the ring stays round at every size.
- Joined filled buttons in kits that draw a rim showed two lines and a sliver at the seam.
- A `ComboBox` avatar fits inside small fields, and its initials scale with it.
