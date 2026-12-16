# Layout stability

This gate checks the [layout stability rule](../../docs/DESIGN_LANGUAGE.md#layout-stability) in Chromium. Run it from the repository root with dependencies installed. Use the same ABLE_CHROMIUM executable as tools/shoot.mjs, or install Playwright Chromium.

```sh
. ./env.sh
(cd packages/design && node_modules/.bin/storybook build -o ../../.cache/stability-book)
node --test tools/layout-shift/classify.test.mjs
node tools/layout-shift/run.mjs --static .cache/stability-book
```

In CI, keep the exit status and archive `.cache/layout-shift/`. Each run replaces the report in its output directory. The gate fails on measurement or play errors and unapproved movement over 0.5 CSS px. Keep `baseline.json` empty. The separate accessibility gate evaluates axe results.

- `summary.md` groups findings by component and shows the largest delta. A single shift can affect many element boxes.
- `report.json` includes counts and individual cases with target measurements, skipped attempts, story overrides, actions and element deltas in x, y, width and height order. `cases.jsonl` streams finished cases while the job runs.
- `--shots` captures the viewport at rest and after release. Review clipped content, focus and animation separately.

For each interaction the report also records the document's scroll height before and after it. Opening a modal, popover, tooltip or toast must leave that height unchanged, even if the trigger and every sibling remain in place.

A field that holds pills (`TagField`, `ComboBox` with several choices) may change height when a pill is added or removed, but only by the number of lines the pills gained or lost. Any other growth, or a change of width, is reported as `wrap` or `inline`.

## Coverage

The default is friendly product light at 1280 × 900, six parallel pages and one high-priority target per story. Open overlays, expansion, selection and text entry take priority. Use `--limit 5` or `--full` to increase coverage. Each subsequent target gets a fresh page navigation. Story pages share storage. App URLs get separate browser contexts, with storage retained across attempts on the same route. Only point the tool at disposable test data. It clicks controls, edits fields and can submit forms.

```sh
. ./env.sh
node tools/layout-shift/run.mjs --static .cache/stability-book --narrow --out .cache/narrow
node tools/layout-shift/run.mjs --static .cache/stability-book --match '^components-accordion--default$' --all --dark --full --shots --out .cache/accordion
node tools/layout-shift/run.mjs --static .cache/stability-book --target 'expand|collapse' --match 'datagrid' --workers 3 --out .cache/grid
node tools/layout-shift/run.mjs --static .cache/stability-book --wrap portal --match '^components-(alertdialog|dialog|sheet|popover|menu|select|combobox|datepicker|tooltip|toast)--default$' --out .cache/portals
node tools/layout-shift/run.mjs --url http://127.0.0.1:3000/ --url http://127.0.0.1:3000/pricing --limit 3 --out .cache/routes
for wrapper in inline flex grid; do
  node tools/layout-shift/run.mjs --static .cache/stability-book --wrap "$wrapper" --out ".cache/wrap-$wrapper" \
    --match '^components-((accordion|disclosure|tree|datagrid)--default|tabs--(default|vertical)|switch--settings-rows)$' || exit 1
done
```

`--match` filters story IDs. `--target` filters paths and labels. `--all` requests six kits and `--dark` changes scheme for stories. Some stories pin their own globals. URLs use the app's own theme. `--narrow` uses 320 × 900. The wrapper fixture moves the first supported component into an inline block, centred flex item or fit-content grid track after load and skips play to preserve its initial state.

The `portal` wrapper lays out the Storybook page as a vertical flex container with a gap. A zero-height portal that joins normal flow will add a gap below the last element, even when every existing box stays put. Use it on stories with an overlay trigger. Each case must open an overlay, recorded as `openedOverlay` in the measurements.

## How to interpret a result

Load compares the first observable content frame, font readiness and a sample at least one second after the first. Stories with journeys then reload with play enabled. Each interaction compares settled geometry against rest after scrolling into view. The probe uses pointer hover, programmatic focus in keyboard modality, held press, release, typing and Tab away, clearing required fields first. It waits up to 1.2 seconds for finite animations. Use the keyboard and accessibility suite for real tab order and validation feedback.

The probe tracks persistent HTML and outer SVG boxes by node identity and path, including kit portals. It normalises scrolling and checks offset geometry for paint transforms. It flags load movement, target resizing or movement, inline changes elsewhere, block movement before the trigger and sibling movement during hover, focus or press. Block growth below a toggle is allowed. When a refused submit inserts and focuses an ErrorSummary, only the measured vertical space of that summary and new inline errors, including their gaps, may move controls within the submitted form. For single-expand accordions the probe subtracts the exact height of the preceding answer that closes. Dismissing a toast may shrink its bottom-anchored region. Undo may restore a table or list row and push later rows down by its height. The classifier ignores moving indicators, internals of the activated control, deliberately resized split panes, removal from tag groups and a shrinking tag editor after commit. Changing the number of chart points redraws marks and axis labels inside the fixed chart. The text inside a `TextMorph` is a moving indicator; its reserved box is not. An `InlineEdit` that swaps its text for a field is not a disclosure: any growth of what holds it, or movement after it, is reported as `swap`. A React Aria collection (List, ListBox, Tree, Table) builds its rows in a second pass, and on a busy page one frame can show it empty first: that block growth on load is excused, a width change is not. The app probe records an explicit language switch as a skip when it changes the root design language. New overlay content is allowed while the page behind it stays under test.

Inspect skips and target counts before drawing conclusions. Hidden, disabled, inert and covered controls, elements replaced during hydration, transient frames, very late loading, nested SVG graphics and controls revealed only by a further interaction can escape measurement. A changed node can still move persistent neighbours. This is a geometry check, not a browser CLS score. Verify hydration separately with scripts disabled and enabled, and check touch, Safari, assistive technology and actual drag gestures manually.
