# Storybook accessibility audit

Run from the repository root with the workspace installed. The scripts use Playwright and resolve axe-core through the installed Storybook addon, including under Bun's isolated linker. Use a trusted local Storybook build. The server listens on loopback on an ephemeral port and closes after the run.

```sh
. ./env.sh
(cd packages/design && node_modules/.bin/storybook build -o ../../.cache/a11y-book)
node tools/a11y/run.mjs --static .cache/a11y-book --workers 6 --out .cache/a11y
node tools/a11y/keyboard.mjs .cache/a11y-book .cache/a11y/keys
node tools/a11y/alternatives.mjs .cache/a11y-book .cache/a11y/alternatives
node --test tools/a11y/gate.test.mjs
```

For CI, install the locked workspace with Bun, source env.sh, then set ABLE_CHROMIUM to the CI Chromium executable. Alternatively unset ABLE_CHROMIUM and install Playwright Chromium with the workspace Playwright CLI. Use the same Chromium, fonts and OS for repeatability. Run the build once. Use the audit command as a required step and upload the output directory even on failure. The separate keyboard command produces traces to review, not automatic APG assertions. Chromium needs browser launch permission on macOS.

- Use `--match 'components-(menu|tabs)--'` to restrict story IDs by regular expression. Each matching story still runs twelve times. Use different output directories for concurrent runs. Each worker reuses a page within a shared browser context. Use deterministic fixtures and clear any persisted app state in the story.
- `report.jsonl` contains a record per case in completion order. The key is story/language/purpose/scheme. It includes story status, play presence, addon findings, independent axe violations and incomplete rule IDs, measurements, focus stops and warning counts. `summary.txt` lists totals and the first regressions. `regressions.json` contains every increase. Addon and standalone axe can report the same node. Do not sum them as distinct defects.
- A new or increased count per story, probe, component part and variant exits nonzero. Runtime or play failures cannot be approved. A smaller count passes. Replacements at equal count and removed stories need review in the code diff. A new story with no warnings passes.
- Only after triage, run the full command with `--update` and review the diff to baseline.json. Never update in CI. Each key contains a story ID and issue. The twelve counts run in this order, light then dark for each pair of dials, technical marketing, product, machine, then friendly marketing, product, machine. An absent key means zero. Keep a reason for outstanding issues in [the accessibility guide](../../docs/ACCESSIBILITY.md). Rebuild and refresh when fixes land to ratchet down the counts.

The alternatives command asserts click-only slider and switch operation, expiry focus return and continued availability of Undo. It also captures forced-colour screenshots. The Node tests exercise the comparison logic with synthetic reports, including a play exception accompanied by a successful storyFinished event.

For local triage, repeat `--replay path/to/report.jsonl` to compare saved measurements without launching a browser. Later reports replace the matching keys, the static index specifies expected coverage and missing cases fail. Choose a new output directory. Replaying mixed snapshots is useful for checking fixes during parallel development. It cannot replace a complete CI run on a single revision.

## What the probes measure

Each case renders one preview with explicit globals, checks the outer kit and waits for Storybook's storyFinished event and fonts. Storybook play runs with reduced motion. The harness checks the resulting state, including themed portals. Stories that set a nested provider may override the requested outer theme. The independent axe run includes wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa and best-practice. Host page language, title and landmark coverage require separate page-level evaluation. If Storybook changes its channel or render API, verify the open helper before accepting a new baseline.

| Signal | Interpretation |
| --- | --- |
| size, kit | Raw CSS boxes and estimated extents from labels, thumbs and absolute pseudo-elements. Compare both dimensions with 24 and the resolved hit token. Includes some focus-only nodes. Inspect inline text, spacing and equivalent targets, clipping and overlapping hit areas manually. |
| text, edge | Relative sRGB luminance of computed colours composited over ancestor background colours. Compare normal text with 4.5, large text with 3 and borders, inset strokes or fills with 3. Disabled nodes retain measurements but are exempt from warnings. Edges include decorative separators and labelled actions. Check gradients, transparency groups, images, icon strokes, generated content, SVG and canvas separately. |
| focus, forced | Real Tab presses until body, a repeated element or a 300-stop error. Inspect outlines on the control, proxy, descendants or ancestors and compare with the inside or outside background according to offset. For date segments check the focused fill and foreground separately. Three hit tests across the midpoint estimate coverage. Forced-colour emulation also checks control ink and count. A fill, shadow or clipped ring, a floating layer, a hidden proxy or pointer-transparent cover can mislead these checks. Use the keyboard traces for roving focus and inspect actual pixels. |
| normal, narrow, double, spacing | Page overflow at 1280 and 320 CSS px, doubled root font and spacing overrides separately at 1280. Check scroll dimensions on clipped boxes and intersections between DOM text ranges. Review virtual rows, intentional truncation, translated or pinned content and internal scrolling regions. Root font scaling does not simulate full browser zoom. |
| motion | With reduced motion active, check calculated CSS timings including pseudo-elements and sample active Web Animations. Allow up to 200 ms for opacity fades and 1 ms for negligible transitions. Review scroll effects, JavaScript loops, video, delays and states that ended before sampling. |

The keyboard script opens stories without autoplay and uses browser keys. Read each trace alongside the story. Lines with arrows identify active elements. Snapshots include roles and state after significant steps. Live mutations are a sample of DOM changes, not spoken output. Check modal containment, dismissals, sorting, validation, drag alternatives and focus recovery. Test with real assistive technology before making a product claim.
