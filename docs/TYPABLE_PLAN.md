# Typable: plan for a type family for Design.able.online

Status: **draft for the owner's approval.** No glyphs are drawn and no fonts
are built until this plan is approved. Open questions are in §12. Where a
question is still open, this plan names the recommended answer and marks it
*(default; see Q#)*.

---

## 1. Goals and non-goals

**Goals**

- One coherent family, **Typable**, with sans, serif and monospace members
  that share proportions, vertical metrics and a design voice, so they can be
  mixed on one line (UI label + inline code; serif body + sans caption).
- Fonts that work well at **interface sizes on screens** (11–15 px, 1× and 2×,
  on macOS, Windows and Linux) and at **text and display sizes in print**
  (6–14 pt body, up to 96 pt and more for headings).
- Real, shippable binaries: variable and static TTF/OTF and woff2, built
  reproducibly from text sources in git and checked by automated QA.
- First-class use in Design.able.online (`--able-font-sans`, `-mono`,
  `-display`), in Aluminium (native widgets on all three desktop backends) and
  in OpenBook (UI, document body, code).

**Non-goals for 1.0**

- Scripts other than Latin (Greek and Cyrillic are proposed for 1.1; CJK,
  Arabic, Devanagari and other scripts fall back to the system font. See §3.)
- Colour fonts, icon fonts and emoji. Icons stay in `src/react/icon`.
- Manual TrueType hinting instruction by instruction (VTT-style). We use
  autohinting, and decide from measurements whether anything more is needed
  (§6.4).

## 2. Family structure

Three families share one set of design parameters. Each is a variable font,
with static instances generated from it.

| Family | Axes (range) | Styles | Primary use |
|---|---|---|---|
| **Typable Sans** | `wght` 300–900, `opsz` 8–96, `GRAD` −50…+50 | Roman, Italic | Interface text, UI display, captions, machine readouts |
| **Typable Serif** | `wght` 300–800, `opsz` 8–96 | Roman, Italic | Document body and print publishing, editorial display |
| **Typable Mono** | `wght` 300–700 | Roman, Italic | Code, terminals, data tables, technical-kit labels |

### 2.1 Display and text: optical size, not separate designs

The brief asks for display versions and text/print versions. These are not
two separate designs. They are two ends of one **optical-size (`opsz`)** axis,
so every size in between is available and the browser can apply it with
`font-optical-sizing: auto`. Masters along the axis:

| `opsz` master | Size | What changes |
|---|---|---|
| **Caption** (8) | 6–9 pt print, ≤ 11 px screen | Larger x-height, wider spacing, open apertures, lower contrast, **ink traps** in tight joins (n, m, k, v/w vertices), sturdier hairlines in the serif |
| **Text** (14) | 10–18 | The reference design |
| **Display** (96) | 32 and up | Tighter spacing and kerning, finer detail, higher stroke contrast in the serif, smaller apertures, no ink traps |

**Ink traps are a print and caption feature.** At large sizes and on
high-resolution screens they show as notches, so they appear only toward the
Caption end of the axis and shrink to nothing by `opsz` 18.

### 2.2 Screen and print: two builds of the same masters

"Screen-optimised" and "print-optimised" are **two builds of the same
masters**, not different drawings. If they were different drawings, the same
document would lay out differently on screen and on paper.

| | **Screen build** | **Print build** |
|---|---|---|
| Outlines | TrueType (quadratic) | CFF2/CFF (cubic) |
| Hinting | ttfautohint on statics; variable font per §6.4 | None (not needed above 300 dpi) |
| `GRAD` axis | Included (Sans) | Dropped (fixed at 0) |
| Glyph set | Subsetted per script for woff2 | Full set |
| Defaults | Lining figures; `tnum` opt-in | Same defaults, plus the print features (§3.3) |
| Formats | woff2 (variable + statics), TTF | OTF (variable + statics) |

**`GRAD` (grade)** changes stroke weight *without changing advance widths*.
Design.able.online can use it to compensate for dark mode (light text on dark
bleeds and looks bolder) and for platform rendering differences (macOS renders
heavier than Windows DirectWrite), without any reflow. Aluminium can set it
per backend.

### 2.3 How the members relate

- **Shared vertical metrics.** All three families use the same UPM, ascender,
  descender, cap height and line gap, so mixed runs share a baseline and a line
  box. The serif's x-height is within 2% of the sans, so inline code and serif
  quotations do not bounce.
- **The sans is the skeleton.** The mono is derived from the sans skeleton,
  fitted to one advance of 600/1000 em. That ratio matches common code fonts,
  so column widths in terminals and editors carry over. The serif shares the
  sans's proportions and rhythm, but its stroke model has contrast and its
  terminals and serifs are drawn.
- **Weights line up** at 400 and 700 across all three members, so `<b>` in
  serif body and `<code>` inside it look like the same weight.

### 2.4 Mapping to the design system

| Token / role | Family |
|---|---|
| `--able-font-sans` | Typable Sans (`opsz` auto) |
| `--able-font-display` | Typable Sans, `opsz` follows size; marketing kits may opt into Typable Serif Display |
| `--able-font-mono`, `--able-label-font` (technical kits) | Typable Mono |
| `--able-text-readout` (machine kits) | Typable Sans, `tnum`, `zero` (slashed zero), Display optical size |
| Document body (OpenBook, print) | Typable Serif or Sans by document setting |
| Aluminium `FontFamily::System` / `Mono` / `MonoDigits` | Typable Sans / Typable Mono / Typable Sans with `tnum` (when an app opts in; §8.2) |

The current system stacks in `packages/design/src/kit/kit.ts` stay as the
**fallbacks**, and become the default if an app does not opt in.

## 3. Glyph coverage

### 3.1 Character sets

| Phase | Set | Approx. glyphs per style | Covers |
|---|---|---|---|
| **1.0** | Google Fonts **GF Latin Core** + **GF Latin Vietnamese** + Design.able UI extras | ~550–650 | Western, Central and Eastern European languages, Turkish, Vietnamese (stacked diacritics stress vertical metrics, so it is included now) |
| 1.1 | **GF Latin Plus**, **GF Greek Core**, **GF Cyrillic Core** *(default; see Q4)* | ~1,100 | Pan-European, Pan-African Latin, maths and science Greek, Slavic languages |
| Later | Latin Pro, Greek/Cyrillic Plus | — | Depends on demand |

**Design.able UI extras (1.0, all members):**
- Keyboard and UI symbols: ⌘ ⌥ ⇧ ⌃ ⎋ ⏎ ↩ ⌫ ⌦ ⇥ ⇪ ⏏ ␣, arrows ← ↑ → ↓ ↔ ↕ ⇐ ⇒ ↗ ↘, check and cross ✓ ✗, bullets • ◦ ‣, ellipsis, ⓘ-style circled forms *(only where the icon set does not already cover them)*.
- Currency: $ € £ ¥ ¢ ₹ ₺ ₽ ₩ ₪ ₫ ₦ ₱ ₴ ₸ ₿.
- Maths and units: − × ÷ ± ≈ ≠ ≤ ≥ ∞ ° ′ ″ ‰ µ Ω ∑ ∏ √ ∂ ∆, superior and inferior figures, fractions.
- Typographic punctuation: all quote styles (incl. „ ‚ « » ‹ ›), dashes (‐ – — ―), non-breaking and thin spaces, § ¶ † ‡ © ® ™ № ℮.

**Mono only (1.0):** box drawing U+2500–257F, block elements U+2580–259F, the
shade characters, the legacy terminal geometric shapes, and Powerline-style
separators (U+E0A0–E0B3 in the Private Use Area) *(see Q7)*.

**Scripts we do not cover.** Fallback is tested, not ignored. The OpenBook
canvas test string already contains `字`. Our line box has to sit well with
PingFang/Hiragino on macOS, Yu Gothic/Microsoft YaHei on Windows and Noto CJK
on Linux. We test that the line height does not jump when a fallback glyph
appears in a line.

### 3.2 OpenType features (all members unless noted)

`kern`, `mark`/`mkmk` (anchor-based diacritics, so combining marks work),
`ccmp`, `locl` (Romanian ș ț, Polish kreska, Catalan l·l, Dutch IJ, Turkish i
and ı, Vietnamese), `case` (case-sensitive punctuation for all-caps labels),
`tnum`/`pnum`/`lnum`, `frac`, `sups`/`subs`/`numr`/`dnom`, `ordn`, `zero`
(slashed zero), `calt`.

Stylistic sets for legibility in interfaces:
- `ss01`: **disambiguated forms**, l with a tail, I with serifs, 1 with a flag.
  The default in the **mono**, available in the sans for things like passwords
  and codes.
- `ss02`: single-storey a and g (an expressive alternate for friendly kits).
- `cv` variants in the mono: zero (slashed/dotted/plain), asterisk height,
  and braces.

**Serif only (print):** `smcp`/`c2sc` (small caps), `onum` (old-style figures,
off by default), `dlig` (a small set, off by default).

**Mono:** no programming ligatures in the default, so code reads exactly as it
was typed. An optional `calt` set for `->` `=>` `!=` `>=` and similar sits
behind `ss05` *(see Q7)*.

### 3.3 Legibility requirements that shape the drawings

These come from the product (dense UI, codes, machine readouts) and become
acceptance tests in §7:

- **I l 1 | ! i**, **O 0 o Q D**, **rn/m**, **cl/d**, **vv/w**, **5/S**,
  **8/B**, **2/Z** are distinguishable at 11 px on a 1× screen in the sans,
  and always in the mono.
- Apertures in **a c e s** are open enough that each letter keeps its shape at
  caption sizes and in bold.
- **Tabular figures share one width across all weights** in Sans and Mono, so
  a live readout does not jitter when its weight changes.
- Punctuation (. , : ;) is large enough to see at 11 px. Diacritics are clear
  of the glyphs above and below them at the tight line heights used in
  technical kits.

## 4. Naming

- Family names: **Typable Sans**, **Typable Serif**, **Typable Mono**. CSS uses
  the same names.
- Static instances use RIBBI style linking (Regular, Italic, Bold, Bold Italic)
  plus typographic family and subfamily names (`nameID` 16/17) for the other
  weights. Optical-size statics are separate families: **Typable Sans Text**,
  **Typable Sans Display**, **Typable Serif Caption**, **Typable Serif Text**,
  **Typable Serif Display**. Apps without variable-font support therefore still
  get a usable menu.
- Variable fonts have STAT tables with named axis values, so variable menus in
  apps (Pages, InDesign, Affinity, Figma) list sensible style names.
- PostScript names follow `TypableSans-SemiboldItalic`.
- **Before 1.0, check that the name is free:** search the existing font
  catalogues (Google Fonts, Adobe Fonts, MyFonts, Fontshare) and the
  trademark registers in the markets we ship to, and check `typable.*`
  package names on npm and PyPI. "Typable" is a common English word. *(See Q2.)*

## 5. Licensing

**Recommended: SIL Open Font License 1.1**, copyright Lab255, with **no
Reserved Font Name** *(default; see Q1)*.

- The OFL is the standard licence for open fonts. It allows embedding in apps
  and PDFs, serving as webfonts, and bundling with MIT code. It does not let
  the fonts be sold on their own.
- With no Reserved Font Name, consumers (and our own pipeline) can subset,
  convert and repackage the woff2 files and still call them "Typable". An RFN
  would force every subset to be renamed. Google Fonts also requires no RFN. If
  the name needs protecting, a trademark is the better tool.
- MIT does not suit fonts: it has no clauses for embedding or bundling, and
  font distributors do not recognise it. The design system's code stays MIT;
  the fonts carry their own `OFL.txt`.

**Provenance rule (applies under any licence):** every outline is drawn
original in this project. No outlines, components, spacing or kerning are
imported, traced or interpolated from any other font, including OFL fonts such
as Inter. Inter is OpenBook's current UI font and the most likely thing for an
agent to reproduce from memory. QA includes a **similarity check** that
compares Typable outlines against a reference set of popular fonts and fails if
any glyph is too close (§6.5).

**Copyright caveat:** typeface *designs* have weak or no copyright protection
in many jurisdictions (including the US), and outlines drawn largely by AI may
not be eligible for copyright at all. Font *software* generally is protected.
This barely matters for an OFL release. It matters a lot if the owner wants a
proprietary licence. *(See Q1.)*

## 6. Sources, build and QA

### 6.1 Where the fonts live

**Recommended: a new public repository, `lab255/typable`** *(default; see
Q3)*. It holds the sources, the build pipeline, proofs and releases. It
publishes:

- a GitHub release per version, with zips of the OTF, TTF and woff2 files;
- an npm package **`@able.online/typable`** containing woff2 files and
  `@font-face` CSS, whose fallback faces are tuned with `size-adjust`,
  `ascent-override` and `descent-override` so swapping from the system font
  does not shift layout. Publishing needs the owner's yes, as with the design
  package;
- a Rust crate or bundled asset path for Aluminium, if we embed the fonts
  (§8.2).

Reasons for a separate repo: a different licence; a Python and Rust font
toolchain that this Bun/TypeScript workspace does not need; large binary
release assets; and a separate release cadence. Design.able.online consumes it
like any other package. During development we can use a git dependency.

### 6.2 Source format: text in git, because agents draw in code

The Fable agents cannot use a GUI editor, so sources must be text and easy to
diff:

- **UFO 3 + designspace 5.** One `.glif` XML file per glyph per master. Merges
  are per glyph, so several agents can work in parallel without conflicts.
- **Parametric construction layer.** A shared `params/` file defines x-height,
  cap height, stem and hairline widths, overshoots, aperture and contrast for
  each master. Each glyph is written as a **Python construction function** that
  draws through a pen from those parameters. Masters are parameter sets fed to
  the same functions, so every master is **point-compatible by construction**
  (the usual cause of broken variable fonts). Where construction is not enough,
  a glyph can be hand-tuned per master in a GLIF override layer. QA checks that
  the overrides remain compatible.
- `features/` for the OpenType feature code (`.fea`); `glyphsets/` for the
  coverage definitions; `spacing/` for kerning groups and side-bearing rules.

A **Glyphs 3** file can be generated from the UFOs (glyphsLib) for anyone who
wants to open the family in a GUI editor. The UFOs stay the master copy.

### 6.3 Build pipeline

| Step | Tool | Output |
|---|---|---|
| Construct | `typable build-ufo` (our Python, `fontTools.pens`) | UFO masters |
| Compile | **fontc** (fast, Rust) for iteration; **fontmake** for release builds; CI compares the two | Variable TTF/OTF |
| Instance | `fontTools.varLib.instancer` | Statics per named instance and optical-size family |
| Hint | **ttfautohint** (statics); variable per §6.4 | Hinted TTF |
| Post-process | `gftools fix-*`, `fontTools.subset`, `woff2_compress` | woff2, per-script subsets |
| Proof | HarfBuzz (`hb-view`) + `drawbot-skia` → PNG/PDF proof sheets | Images the Fable agents and the owner review |

All of this runs as one reproducible command (`make all`, or `uv run
typable build`) with pinned tool versions in a lockfile. The same command runs
in CI on macOS, Windows and Linux.

### 6.4 Hinting decision

- **macOS** ignores hinting. **Linux** (FreeType in `hintslight`, the
  default) uses only vertical hints, which autohinting covers well.
- **Windows DirectWrite** with ClearType benefits from vertical hinting,
  especially at 100% scaling at 11–13 px. Legacy GDI paths (some
  Win32 controls, older apps) benefit most.
- Plan: ship **ttfautohint-hinted statics** and an **unhinted variable font**
  at first. Then measure the variable font on Windows at 100% and 125%
  (stem-darkness consistency and x-height rounding, §7.3). If it fails the
  threshold, hint the variable font too (ttfautohint's variable-font mode, or
  hand-edited control values on top of autohinting) before 1.0.
- Aluminium on Windows uses the statics if the variable font is not good
  enough. The choice is made per backend, not per app.

### 6.5 QA (runs in CI on every pull request; the gate for merging)

| Check | Tool | Fails on |
|---|---|---|
| Spec and production checks | **fontspector** / fontbakery (opentype, universal and googlefonts profiles) | Any FAIL; WARNs triaged |
| Browser sanitiser | **OTS** (`ots-sanitize`) | Any rejection (Chrome and Firefox drop the font) |
| Master compatibility | Our check + fontmake | Incompatible contours, anchors or components |
| Language coverage | **shaperglot** + `gflanguages` | A 1.0 target language reported incomplete |
| Regression | **diffenator2** against the last release | Unexplained glyph, metric, kerning or rendering changes (shown in the PR) |
| Metrics contract | Our test | Vertical metrics, x-height or cap height differ between members; mono advance ≠ 600; `tnum` widths vary by weight |
| Spacing and kerning | Our test (HarfBuzz-shaped strings) | Glyphs collide in a kerned pair; the sidebearings of a spacing group disagree; a `kern` entry exceeds the class bounds |
| Originality | Our test: outline similarity against a reference set of widely used fonts | Any glyph above the similarity threshold |
| Size budget | Our test | Latin woff2 for Sans Variable over 120 KB *(target; tune at M3)* |

## 7. Testing in Aluminium and OpenBook, on three platforms

### 7.1 Test corpus (written by the Astra agents, §9.3)

The corpus is versioned in `lab255/typable/corpus/`. Each entry is real
product or document text, tagged so tests can select it:

```json
{ "id": "alu.settings.sync-error", "surface": "aluminium", "context": "dialog-body",
  "lang": "en", "role": "Body", "text": "Sync paused: “Q3 Forecast.xlsx” is open on another device…",
  "stresses": ["quotes", "ellipsis", "digits", "truncation"] }
```

Coverage the corpus must reach:
- **Aluminium UI:** menu items with shortcuts (⌘⇧N), toolbar labels,
  settings panes, dialogs and alerts, form labels and validation messages,
  table and list cells, status bars, tooltips, and strings long enough to
  truncate or wrap, in every `TextRole` (LargeTitle…Caption).
- **Design.able.online:** the copy already in Storybook stories (marketing,
  product and machine kits), plus machine readouts (`12.50 bar`, `−0.003 mm`,
  `00:04:17`) and technical uppercase mono labels.
- **OpenBook documents:** long-form body text (2,000+ words per language),
  headings at every level, footnotes, captions, block quotes, tables of
  figures, mixed serif body with sans headings, inline code, and front and
  back matter for print.
- **Code and mono:** source in about 12 languages (TS, Rust, Python, Go, C,
  SQL, shell, JSON, YAML, Markdown, HTML/CSS, diff), terminal sessions, log
  output, box-drawing TUIs, and the confusable sets (`Il1|`, `O0oQ`, `rn m`,
  `{}()[]`, `''""``).
- **Languages:** English, German (long compounds), French, Spanish,
  Portuguese, Italian, Dutch, Polish, Czech, Turkish, Romanian, Vietnamese,
  Hungarian. Text in Greek, Cyrillic and CJK checks the fallback.

### 7.2 Where the tests run

| Surface | macOS | Windows | Linux |
|---|---|---|---|
| **Design.able.online** Storybook (web) | Chromium, WebKit (Safari), Firefox | Chromium (Edge), Firefox | Chromium, Firefox |
| **Aluminium** native widgets | AppKit / Core Text | Win32 + DirectWrite (and GDI where controls use it) | GTK 4 / Pango / FreeType + fontconfig |
| **OpenBook** (web app + print/PDF export) | Chromium, WebKit | Chromium | Chromium |

- Web: Playwright, and the existing `tools/shoot.mjs` for Storybook under all
  six kits in light and dark.
- Aluminium: `aluminium-testkit` native goldens. The GTK backend already
  records the resolved font (`platform font <family> <size>`), so a fallback
  shows up as a test difference rather than passing silently. We extend that
  to macOS and Windows. Windows runs on the existing Windows test host and in
  CI on `windows-latest`.
- Rendering conditions on each platform: 1× and 2× (and 125% and 150% on
  Windows); light and dark; ClearType on and off; FreeType `hintslight` and
  `hintfull`; subpixel and greyscale.

### 7.3 What we measure

| Measure | How | Pass |
|---|---|---|
| **Metrics compatibility** | Advance width of every corpus UI string in Typable Sans compared with the platform UI font (SF Pro, Segoe UI Variable, Cantarell/Adwaita Sans), at the same size | Median within ±3%, p95 within ±8% *(proposed; tuned at M3)*, so existing layouts and truncation behave much as they do now |
| **Truncation and wrapping** | Count of Aluminium widgets and Storybook components whose labels truncate or wrap, compared with the system font | No new truncations in the golden set |
| **Line box** | Line height and baseline position on each platform and engine; clipping of the Vietnamese and capital-diacritic test strings | Identical on all platforms to ±1 device px; no clipping (the usual Windows `usWin` metrics bug) |
| **Fallback harmony** | Line height of a line containing a CJK or emoji fallback, compared with a line without one | No jump in technical and product kits |
| **Confusables** | Render each confusable set at 10–14 px, 1×, on each platform; compute pairwise image distance; plus a visual review | Distance above threshold for every pair, in Mono always and in Sans at ≥ 11 px |
| **Stem consistency** | After rasterisation, measure the darkness of vertical stems and the pixel rounding of the x-height across sizes 10–20 px | No size where n and o rasterise at different x-heights; stem darkness monotonic in size |
| **Contrast in context** | Run the existing design-system legibility tests with Typable in place of the system stack | All pass in all kits |
| **Rendering regression** | Per-platform golden screenshots; diffenator2 between builds | Reviewed and approved diffs only |
| **Print** | OpenBook PDF export of the corpus documents at 8, 10 and 12 pt; ink-trap check at 6–8 pt; physical proofs on a laser printer (and offset if available) | Owner's review of the proofs (see Q9) |
| **Performance** | woff2 size; time to first render with `font-display: swap`; layout shift on swap | Within the §6.5 budget; CLS from the font swap < 0.01 |

## 8. Integration

### 8.1 Design.able.online

- Add a `fonts` option to the kit (`'system' | 'typable'`, default `'system'`
  until 1.0, then reconsider *(see Q8)*). It sets `--able-font-sans`, `-mono`
  and `-display` and the `GRAD` value per scheme. It is added in
  `src/tokens/build.ts` for every kit and documented in `DESIGN_LANGUAGE.md`.
- `@able.online/design` does not bundle the fonts. It documents installing
  `@able.online/typable` and importing its CSS, and `docs/ADOPTION.md` and
  `apps/tailwind` test that path.
- New stories: `Typography/Typable` (specimen, every role in every kit,
  confusables, readouts, mixed-member lines), plus a Storybook toolbar switch
  between `system` and `typable` so every existing story can be shot both ways.
- **Breaking** in `CHANGELOG.md` only if the default changes.

### 8.2 Aluminium (cross-repo change; coordinated with the Aluminium thread)

Aluminium cannot use Typable today. `FontFamily` in
`aluminium-core/src/protocol.rs` is `System | Mono | MonoDigits`, and every
backend resolves those to the platform UI and monospace fonts. Required work,
proposed to the Aluminium owner as a design doc first:

1. **App font registration**: `App::register_fonts(paths | bytes)`,
   process-private on each backend:
   - macOS: `CTFontManagerRegisterFontsForURL(…, .process)`;
   - Windows: a DirectWrite custom font collection
     (`IDWriteFactory5::CreateFontSetBuilder`), plus `AddFontResourceEx(…,
     FR_PRIVATE)` for any GDI-drawn controls;
   - GTK: `FcConfigAppFontAddFile` on the fontmap used by Pango.
2. **Theme-level family override**: the theme's `TypeRamp.family` (and a mono
   family) can name a registered family, so `System`/`Mono`/`MonoDigits` keep
   their meaning but resolve to Typable when a theme asks for it. No widget
   code changes.
3. **Variation and feature settings** in `TypeStyle` (`wght`, `opsz`, `GRAD`,
   `tnum`), mapped to `kCTFontVariationAttribute` / font features (macOS),
   `DWRITE_FONT_AXIS_VALUE` (Windows) and Pango font variations and features
   (GTK).
4. `TextMeasurer` measures with the identical face and variations (the
   backend contract already requires this), and `supports_family` reports
   honestly if a backend falls back.
5. Kit-built themes from `@able.online/design` (via the engine port in
   `src/engine/aluminium.ts`) pass the `fonts` choice through.

### 8.3 OpenBook

- OpenBook ships InterVariable today (`packages/ui/fonts/app-font.css`) and
  already has `--ob-font-body` and `--ob-font-heading` hooks. Typable is added
  as a font option behind those hooks; it does not replace Inter until the
  owner decides to.
- Tests: the UI under Typable Sans, document body in Typable Serif and Sans,
  code blocks in Typable Mono, the canvas-and-export measurement parity script
  (`packages/ui/scripts/canvas-export-measure`, an existing metrics-compatibility
  test), and PDF/print export.
- Changes go through OpenBook's own thread and repo rules, as with the design
  package adoption.

## 9. How the agents are organised

### 9.1 Roles

| Who | Model | Owns |
|---|---|---|
| **Coordinator** (this thread) | Opus 5.5 | The plan, the repo, the build pipeline and CI, QA tooling, integration into Design.able.online, Aluminium and OpenBook, merging, the decision log, and reporting to the owner |
| **Type director** | Fable 5.2 | The design brief, the parameter file, the control glyphs, and design review of every proof; final say on letterforms below the owner |
| **Sans designer** | Fable 5.2 | Typable Sans masters (roman, then italic) |
| **Serif designer** | Fable 5.2 | Typable Serif masters (roman, then italic) |
| **Mono designer** | Fable 5.2 | Typable Mono, derived from the sans skeleton; box drawing |
| **Spacing and kerning** | Fable 5.2 | Sidebearings, spacing groups, class kerning for all members; `opsz`-dependent spacing |
| **Metrics and hinting** | Fable 5.2 | Vertical metrics, ttfautohint control files, `GRAD` calibration, and the Windows hinting decision (§6.4) with the coordinator's measurement tools |
| **Corpus writers** (2–3) | GPT-6.3-Astra (codex provider) | The test corpus (§7.1): Aluminium UI strings, OpenBook documents, code and terminal samples, the multilingual set, and Storybook specimen copy |

### 9.2 Mechanics

- Each role runs as a **bb thread** (`claude-code` with `claude-fable-5-2`;
  `codex` with Astra). Threads persist across sessions, and the owner can open
  and redirect them. Short one-off reviews use Fable subagents from the
  coordinator.
- **Parallel work without conflicts:** each designer works in its own git
  worktree and owns a set of paths (its family's UFOs and construction
  modules). Shared files (`params/`, `glyphsets/`, the build) belong to the
  coordinator. Changes to them are requested with `bb thread tell`, as with
  the design-system rules in `AGENTS.md`.
- **Seeing what they draw:** a designer's loop is *edit construction code →
  `typable proof <glyphs>` → read the PNG proof → adjust*. Proofs include
  waterfalls at 9–96 px, word strings (`nonbonded`, `HOHOHamburgefonstiv`,
  `Typable`), the confusable sets, and kerning strings. A drawing is never
  reported done without the designer looking at its proof.
- **Review gates:** a designer submits a PR; CI QA must pass; the type
  director reviews the proofs; the coordinator merges. At each milestone gate
  (§10) the owner gets a specimen PDF and a short decision list.
- **Astra corpus flow:** Astra threads write to `corpus/` only. The
  coordinator checks them against a schema (ids, tags, languages, no lorem
  ipsum, no real personal data) and wires them into the tests. Astra does not
  judge letterforms; the Fable threads do not write test copy.
- **Budget:** at most about 6 concurrent threads (one coordinator, three to
  four Fable, one to two Astra). The control-glyph stage runs with the type
  director and the sans designer only, so a weak direction is caught before
  it costs the whole team's time.

### 9.3 What the Astra agents produce, by milestone

| Milestone | Corpus |
|---|---|
| M1 | Schema plus 300 UI strings (Aluminium and Design.able.online), confusables and readouts, English |
| M3 | Full UI set in the 13 languages; first document set |
| M4 | Code and terminal set |
| M5 | Long-form documents for print proofs (serif); front and back matter |
| M7 | Adversarial set: worst-case strings found in earlier test failures |

## 10. Milestones

Each milestone ends at a gate with something to look at. Sizes are relative,
since agent throughput on type design is not yet known; M2 calibrates the
estimate for the rest.

| # | Milestone | Deliverable at the gate | Gate |
|---|---|---|---|
| **M0** | Plan | This document | **Owner approves**, answers §12 |
| **M1** | Foundations | `lab255/typable` repo; a pipeline that builds a placeholder font through all QA in CI on 3 OSes; corpus v1; name and trademark search; the Aluminium font-registration design doc | Coordinator |
| **M2** | Direction | Design brief; parameters; **control glyphs** for Sans Regular, with Bold and Caption/Display extremes: `H O n o a e s g t f r 0 1 2 5 8 I l , .`; proofs in UI and paragraph settings beside the current system fonts | **Owner approves the direction** |
| **M3** | Sans roman | Latin Core plus extras, wght × opsz × GRAD, spacing and kerning; alpha woff2; Storybook `typable` switch; first metrics-compatibility and confusable results on 3 platforms | Owner review of the specimen and test report |
| **M4** | Mono | Mono roman, all weights, box drawing; code corpus tests in Storybook and OpenBook | Type director + test pass |
| **M5** | Serif roman | Serif, wght × opsz; print proofs from OpenBook | **Owner reviews physical print proofs** |
| **M6** | Italics | Sans, Serif and Mono italics | Type director + test pass |
| **M7** | Hardening | Vietnamese and all locales complete, hinting decision taken, full QA green, Aluminium font support merged, adversarial corpus clean | Coordinator |
| **M8** | 1.0 | Releases (GitHub; npm after the owner's yes); Design.able.online `fonts: 'typable'`; Aluminium and OpenBook opt-in | **Owner approves the release** |
| 1.1 | Scripts | Latin Plus, Greek, Cyrillic | — |

## 11. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Letterform quality from agents drawing in code** is not good enough: the shapes are correct but lifeless, or rhythm and colour are uneven | Medium–High | High | Small control set at M2 with an owner gate before scaling up; a proof-reading loop for every glyph; a dedicated type director; hand-tuned override layers where construction falls short. If M2 fails, fall back to a human type designer for direction, with agents producing the extensions |
| **Unintended likeness to existing fonts** (agents reproduce Inter, SF or Source Serif from memory) | Medium | High (legal and reputational) | Provenance rule; the automated similarity check; a design brief that states distinctive traits early |
| **Scope:** 3 members × 2 styles × ~600 glyphs × several masters | High | Medium | Ship order sans → mono → serif → italics, with each gate usable on its own; Greek and Cyrillic deferred to 1.1 |
| **Variable-master incompatibility** | Medium | Medium | Point compatibility by construction, and a compatibility check in CI |
| **Windows rendering** of the variable font at 100% | Medium | Medium | Hinted statics as a fallback; the measured decision in §6.4 |
| **Aluminium needs new API** on three backends in a separate repo | Certain | Medium | Design doc at M1; it can proceed in parallel; meanwhile Typable is tested in Aluminium with the system font registered under a test family name |
| **Name conflict** ("Typable") | Medium | Medium | Search at M1, before any public release; rename then if needed |
| **Copyright status of AI-drawn outlines** | — | Low under OFL, high if proprietary | Choose the licence knowingly (Q1) |
| **Astra availability or quality** for the corpus | Low–Medium | Low | Schema validation; the coordinator can fill gaps; Fable can write the corpus as a fallback, with the owner's OK |
| **Print verification needs physical output** that agents cannot produce | Certain | Medium | The owner prints the proofs (Q9); PDF and preflight checks in the meantime |
| **Webfont weight** (three variable families with italics) | Medium | Low | Per-script subsets, `unicode-range`, and loading only the members in use |

## 12. Questions for the owner

Each has a recommended default; answering "defaults" is enough to start M1.

1. **Licence:** open (SIL OFL 1.1, no Reserved Font Name), or proprietary
   (Lab255 only, licensed per app)? *Default: OFL 1.1, no RFN.* If
   proprietary, note the copyright caveat in §5.
2. **Name:** keep "Typable" subject to the M1 search, and are "Typable Sans /
   Serif / Mono" the member names you want? *Default: yes.*
3. **Repository:** new public repo `lab255/typable`, or inside
   `design.able.online` as `packages/typable`? *Default: new repo.*
4. **Glyph set:** is Latin Core + Vietnamese enough for 1.0, with Greek and
   Cyrillic in 1.1? Do you need any other script (Arabic, Hebrew, Devanagari,
   CJK) for OpenBook users? *Default: as planned.*
5. **Weights:** Sans 300–900, Serif 300–800, Mono 300–700? Do you need
   Thin/ExtraLight (100–200) for display? *Default: as planned.*
6. **Italics:** a true cursive italic for the sans, or a sloped roman with a
   few adjusted letters (a, e, f)? *Default: sloped roman for the sans and
   mono; true italic for the serif.*
7. **Mono extras:** programming ligatures (opt-in `ss05`), Powerline and Nerd
   Font PUA glyphs? *Default: opt-in ligatures; Powerline separators only, no
   Nerd Font icons.*
8. **Default in the design system:** should `@able.online/design` switch its
   default from system fonts to Typable at 1.0, or should Typable always be
   opt-in? Native-feeling apps usually prefer the system UI font. *Default:
   opt-in, and reconsider at 1.0 with the test data.*
9. **Print verification:** can you produce physical proofs (laser, and offset
   or a print shop if this is for real publishing)? Which print outputs matter
   most: books, reports, posters?
10. **Design direction:** do you have references or adjectives for the voice
    (neutral and Swiss, warm and humanist, geometric, technical)? Should
    Typable feel close to the platform UI fonts, so apps still feel native,
    or be distinctive? *Default: a humanist sans, close in width and
    x-height to SF and Segoe so layouts carry over; a transitional serif
    with sturdy caption masters; a mono derived from the sans.*
11. **Agent budget:** is about 6 concurrent threads acceptable, and do you
    want a token or cost ceiling per milestone?
12. **Aluminium:** may I propose the font-registration API (§8.2) to the
    Aluminium thread and repo now, in parallel with M1?
