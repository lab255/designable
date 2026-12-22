# Typable: plan for a parameterised type family for Design.able.online

Status: **approved 2026-12-17; M1 done (§10.1); M2 direction approved by the
owner 2026-12-19; M3 in progress.** The owner's decisions are recorded in §12.

---

## 1. Goals and non-goals

**Goals**

- One coherent family, **Typable**, with sans, serif and monospace members
  that share proportions, vertical metrics and a design voice, so they can be
  mixed on one line (UI label + inline code; serif body + sans caption).
- **Parameterised**: the letterforms are generated from parameter sets by a
  proprietary toolkit, the **Typable Studio**. The default parameter set is
  humanist. Other parameter sets produce house variants (Luxe, Technical) and
  one-off brand fonts for marketing (stretched stems, motifs, custom
  ligatures). §2.5 covers this.
- Fonts that work well at **interface sizes on screens** (11–15 px, 1× and 2×,
  on macOS, Windows and Linux) and at **text and display sizes in print**
  (6–14 pt body, up to 96 pt and more for headings).
- Real, shippable binaries under an open licence: variable and static TTF/OTF
  and woff2, built reproducibly by the studio and checked by automated QA.
- First-class use in Design.able.online (`--able-font-sans`, `-mono`,
  `-display`), in Aluminium (native widgets on all three desktop backends) and
  in OpenBook (UI, document body, code).
- **Scripts in waves after the Latin 1.0**: Greek and Cyrillic, then Arabic
  (right to left), then Devanagari, plus a CJK companion built on a separate
  track (§3).

**Non-goals**

- Publishing the toolkit. The studio, its construction code and its parameter
  sets stay closed. Only the output fonts are open (§5).
- Hebrew and Thai: not planned. They can be added as later waves.
- Colour fonts, icon fonts and emoji. Icons stay in `src/react/icon`.
- Manual TrueType hinting instruction by instruction (VTT-style). We use
  autohinting, and decide from measurements whether anything more is needed
  (§6.4).

## 2. Family structure

Three members share one parameter model. Each is a variable font, with static
instances generated from it.

| Member | Axes (range) | Styles | Primary use |
|---|---|---|---|
| **Typable Sans** | `wght` 100–900, `opsz` 8–96, `GRAD` −50…+50 | Roman, Italic (sloped) | Interface text, UI display, captions, machine readouts |
| **Typable Serif** | `wght` 100–900, `opsz` 8–96 | Roman, Italic (true cursive) | Document body and print publishing, editorial display |
| **Typable Mono** | `wght` 100–900 | Roman, Italic (sloped) | Code, terminals, data tables, technical-kit labels |

Every member covers the full 100–900 weight range. The thin end (100–200) is
for display. The `opsz` axis makes it sturdier at small sizes, so thin weights
used at UI sizes are thickened automatically, not drawn hairline-thin.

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

- **Shared vertical metrics.** All three members use the same UPM, ascender,
  descender, cap height and line gap, so mixed runs share a baseline and a line
  box. The serif's x-height is within 2% of the sans, so inline code and serif
  quotations do not bounce. **The line metrics are set at M1 for every planned
  script**, including Arabic and Devanagari, which need more room above and
  below. Adding a script later therefore never changes line heights.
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
| `--able-font-display` | Typable Sans, `opsz` follows size; marketing kits may opt into Typable Serif Display or Typable Luxe |
| `--able-font-mono`, `--able-label-font` (technical kits) | Typable Mono (or Typable Technical Mono) |
| `--able-text-readout` (machine kits) | Typable Sans, `tnum`, `zero` (slashed zero), Display optical size |
| Document body (OpenBook, print) | Typable Serif or Sans by document setting |
| Aluminium `FontFamily::System` / `Mono` / `MonoDigits` | Typable Sans / Typable Mono / Typable Sans with `tnum` (when an app opts in; §8.2) |

Typable is **opt-in**. The current system stacks in
`packages/design/src/kit/kit.ts` stay the default. Whether Typable becomes the
default is decided at 1.0, using the test data.

### 2.5 Parameter sets and variants

The studio generates every font from a **parameter set**. A parameter set is a
file of named values, for example: x-height (within 495–545), ascender
(730–780), descender (−200 to −240), stem and hairline widths, contrast and its axis, aperture, terminal style, serif shape, curve
tension (how round or square curves are), ink-trap depth, overshoot, spacing
and the `opsz` and `wght` behaviour of each. The construction code also
provides **motif hooks**: replaceable terminal, joint and serif shapes, and
extra glyphs or ligatures added by name.

| Kind | Parameter set | Licence | Who uses it |
|---|---|---|---|
| **Default** | Typable (humanist): open apertures, moderate contrast, width and x-height close to SF and Segoe so apps still feel native | OFL | Everyone |
| **House variant** | **Typable Luxe**: refined, for a professional or luxury feel. Higher contrast, finer detail, tighter display spacing, a more calligraphic serif. Sans, Serif | OFL | Marketing kits, editorial |
| **House variant** | **Typable Technical**: squarer curve tension, engineered terminals, echoes the `technical` kit. Sans, Mono | OFL | Technical kits, HMI |
| **Brand build** | Any custom set from the **marketing toolkit**: stretched stems, motifs (custom terminals, ink-trap styling, serifs), custom ligatures, logotype glyphs. Built under the brand's own font name | **Proprietary**, licensed per client | Individual marketing work |

Rules that keep variants compatible:
- **Vertical metrics are fixed across all variants.** UPM, cap height (700),
  the line box (975/−275, a 1.25 line height) and the clipping box (1150/450)
  are not parameters, and the studio rejects a parameter set that tries to set
  them. Variants can be swapped without changing line heights.
- Widths may differ between variants. The QA reports each variant's width
  difference from the default (§7.3), so anyone switching knows what reflows.
- Every variant passes the same QA as the default (§6.5). A brand build that
  fails the legibility or OTS checks is not shipped, however it looks.

## 3. Glyph coverage

### 3.1 Waves

| Wave | Release | Scripts | Approx. glyphs per style | How |
|---|---|---|---|---|
| **1** | **1.0** | **GF Latin Core** + **GF Latin Vietnamese** + Design.able UI extras | ~550–650 | Original |
| 2 | 1.1 | **GF Latin Plus**, **GF Greek Core**, **GF Cyrillic Core** | ~1,100 | Original |
| 3 | 1.2 | **Arabic** (Arabic, Persian, Urdu letters; right to left; Sans, Serif-matching Naskh, Mono) | ~600–900 | Original, with outside review (§11) |
| 4 | 1.3 | **Devanagari** (Hindi, Marathi, Nepali, Sanskrit conjuncts) | ~800–1,000 | Original, with outside review |
| CJK track | Separate releases, starting after 1.0 | **Typable CJK** companion: Simplified and Traditional Chinese, Japanese, Korean | 65,000 (the font-format maximum) | Derived from Source Han (OFL), re-fitted (§3.4) |

Vietnamese is in wave 1 because its stacked diacritics test the vertical
metrics early.

**Design.able UI extras (1.0, all members):**
- Keyboard and UI symbols: ⌘ ⌥ ⇧ ⌃ ⎋ ⏎ ↩ ⌫ ⌦ ⇥ ⇪ ⏏ ␣, arrows ← ↑ → ↓ ↔ ↕ ⇐ ⇒ ↗ ↘, check and cross ✓ ✗, bullets • ◦ ‣, ellipsis.
- Currency: $ € £ ¥ ¢ ₹ ₺ ₽ ₩ ₪ ₫ ₦ ₱ ₴ ₸ ₿.
- Maths and units: − × ÷ ± ≈ ≠ ≤ ≥ ∞ ° ′ ″ ‰ µ Ω ∑ ∏ √ ∂ ∆, superior and inferior figures, fractions.
- Typographic punctuation: all quote styles (incl. „ ‚ « » ‹ ›), dashes (‐ – — ―), non-breaking and thin spaces, § ¶ † ‡ © ® ™ № ℮.

**Mono only (1.0):** box drawing U+2500–257F, block elements U+2580–259F, the
shade characters, the legacy terminal geometric shapes, and the Powerline
separators (U+E0A0–E0B3, Private Use Area). No Nerd Font icon set.

### 3.2 OpenType features (all members unless noted)

`kern`, `mark`/`mkmk` (anchor-based diacritics, so combining marks work),
`ccmp`, `locl` (Romanian ș ț, Polish kreska, Catalan l·l, Dutch IJ, Turkish i
and ı, Vietnamese), `case` (case-sensitive punctuation for all-caps labels),
`tnum`/`pnum`/`lnum`, `frac`, `sups`/`subs`/`numr`/`dnom`, `ordn`, `zero`
(slashed zero), `calt`.

Stylistic sets for legibility in interfaces:
- `ss01`: **disambiguated forms**, l with a tail, I with serifs, 1 with a flag.
  The default in the **mono**. In the **sans** the tailed l and flagged 1 are
  already the default (M2 proofs: plain I and l were indistinguishable at
  11–13 px), so `ss01` there adds the serifed I, for passwords and codes.
- `ss02`: single-storey a (an expressive alternate for friendly kits). The
  sans g is single-storey by default (a two-storey g clogs at 11–16 px from
  Bold up); the two-storey g is a character variant, and a candidate default
  for the Serif and Luxe.
- `cv` variants in the mono: zero (slashed/dotted/plain), asterisk height,
  and braces.

**Serif only (print):** `smcp`/`c2sc` (small caps), `onum` (old-style figures,
off by default), `dlig` (a small set, off by default).

**Mono:** no programming ligatures in the default, so code reads exactly as it
was typed. `ss05` turns on code ligatures (`->` `=>` `!=` `>=` `<=` `::`
`===` `|>`) for those who want them.

**Arabic (wave 3):** `isol`/`init`/`medi`/`fina`, `rlig`, `liga`, `calt`,
`curs`, `mark`/`mkmk`, `locl` for Persian and Urdu figures and letters, and
kashida justification. **Devanagari (wave 4):** the full Indic shaping set
(`akhn`, `rphf`, `blwf`, `half`, `pstf`, `vatu`, `cjct`, `pres`, `abvs`,
`blws`, `psts`) and the reph and matra positioning that goes with it.

**Brand builds** add their custom ligatures and motif alternates as named
stylistic sets, so the default text stays readable as plain text.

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
- Weights 100–200 are display only. At `opsz` ≤ 14 the sans thickens them
  enough to pass the stem-darkness test.

### 3.4 Typable CJK (companion)

Drawing tens of thousands of ideographs well is not feasible within this
project. **Typable CJK** is therefore a separate companion family **derived
from Source Han Sans and Source Han Serif** (Adobe, OFL 1.1):

- Re-fitted to Typable's vertical metrics, baseline and line box, so a line
  mixing Latin and CJK sits together. Its weights are mapped onto Typable's
  100–900 scale.
- Its proportional Latin and punctuation are replaced or re-fitted from
  Typable. Our own design work goes into the glyphs that meet Latin text:
  full- and half-width punctuation, spacing around Latin, and figures.
- **Licence compliance**: Source Han has the Reserved Font Name "Source", so
  the companion must not use that name; "Typable CJK" is fine. It keeps
  Adobe's copyright notice beside ours in the OFL, and it is marked as derived
  in its name table, README and specimen. Because it is derived from another
  font, it is exempt from the originality check in §6.5. Every other Typable
  font must pass that check.
- Delivered as per-language subsets (SC, TC, JP, KR) with `unicode-range`
  slicing for the web, since full CJK fonts are many megabytes.

## 4. Naming

- **Brand and distribution** (owner, 2026-12-17): the family is published as
  **type.able.online** (site, specimens, downloads) and on npm as
  **`@able.online/type`**, alongside design.able.online and
  `@able.online/design`.
- **Rename** (owner, 2026-12-22): from the next release the family names
  change from **Typable** to **Able Type** (Able Type Sans, Able Type Mono,
  Able Type Luxe Sans and so on), in font menus and CSS. Releases 0.3.0 and
  0.3.1 went out as Typable. The owner checks the EU, UK and WIPO registers
  for "Able Type" first. The names below are the old ones until the rename
  lands.
- Member names: **Typable Sans**, **Typable Serif**, **Typable Mono**. CSS uses
  the same names.
- House variants: **Typable Luxe Sans**, **Typable Luxe Serif**, **Typable
  Technical Sans**, **Typable Technical Mono**. Companion: **Typable CJK SC /
  TC / JP / KR** (Sans and Serif).
- Brand builds use the brand's own name, never "Typable".
- Static instances use RIBBI style linking (Regular, Italic, Bold, Bold Italic)
  plus typographic family and subfamily names (`nameID` 16/17) for the other
  weights. Optical-size statics are separate families, for example **Typable
  Sans Text**, **Typable Sans Display**, **Typable Serif Caption**, **Typable
  Serif Text** and **Typable Serif Display**. Apps without variable-font
  support therefore still get a usable menu.
- Variable fonts have STAT tables with named axis values, so variable menus in
  apps (Pages, InDesign, Affinity, Figma) list sensible style names.
- PostScript names follow `TypableSans-SemiboldItalic`.
- **M1 name search (done):** no font or US trademark named Typable;
  `@able.online/type`, PyPI and crates.io names free. Before 1.0 the owner
  checks the EU, UK and WIPO registers and confirms the `able.online` npm org.
  The unrelated typable.com no longer matters for distribution, since the
  brand lives under able.online.

## 5. Licensing

| What | Licence | Where |
|---|---|---|
| Typable, Typable Luxe, Typable Technical (all members, all scripts) | **SIL OFL 1.1**, © Lab255, **no Reserved Font Name** | Public repo, npm |
| Typable CJK | SIL OFL 1.1, © Adobe (Source Han) and © Lab255; no new RFN; must not use "Source" | Public repo, npm |
| Brand builds | **Proprietary**, per-client licence | Delivered privately |
| Typable Studio (toolkit, construction code, parameter sets, QA tools) | **Proprietary, closed** | Private repo |
| Design.able.online code | MIT (unchanged) | This repo |

- The OFL **does not require publishing sources**. Releasing binaries alone
  under the OFL is normal and compliant, so the toolkit can stay closed while
  the fonts are open.
- With no Reserved Font Name, consumers (and our own pipeline) can subset,
  convert and repackage the woff2 files and still call them "Typable". If the
  name needs protecting, a trademark is the better tool.
- Aluminium and Design.able.online can bundle the OFL fonts. The fonts carry
  their own `OFL.txt` beside the MIT code.

**Provenance rule:** every outline in Typable, Luxe, Technical and brand
builds is drawn original by the studio. No outlines, components, spacing or
kerning are imported, traced or interpolated from any other font, including
OFL fonts such as Inter (OpenBook's current UI font and the most likely thing
for an agent to reproduce from memory). The only exception is Typable CJK,
which is openly derived and labelled as such. QA includes a **similarity
check** that fails if any original glyph is too close to a reference set of
popular fonts (§6.5).

**Copyright caveat:** outlines drawn largely by AI may not be eligible for
copyright, and typeface *designs* have weak protection in many jurisdictions.
This matters little for the OFL releases. For **brand builds**, the
proprietary licence may be hard to enforce against copying of the outlines.
The studio code and the parameter sets are protected as software and as trade
secrets. They are the real asset, and they stay private.

## 6. Studio, build and QA

### 6.1 Repositories

| Repo | Visibility | Contains |
|---|---|---|
| **`lab255/typable-studio`** | **Private** | The toolkit: construction code, parameter sets (default, Luxe, Technical, brand builds), the build pipeline, QA tools, proofs, the test corpus, CI |
| **`lab255/typable`** | Public | Only what is released: OTF/TTF/woff2 for the OFL families, `OFL.txt`, specimens (PDF/PNG), `@font-face` CSS, and the contents of the npm package `@able.online/type` |

- The studio's **release step** builds, runs QA, and then copies only the
  release files into `lab255/typable`. It refuses to copy any file that is not
  on an allowlist (no `.py`, `.glif`, `.designspace`, parameter files or
  proofs of unreleased brand builds). Brand builds never go to the public repo.
- Design.able.online, Aluminium and OpenBook consume the public repo or the
  npm package. They never depend on the studio.
- The npm package's `@font-face` CSS includes fallback faces tuned with
  `size-adjust`, `ascent-override` and `descent-override`, so the swap from the
  system font does not shift layout. Publishing to npm needs the owner's yes,
  as with the design package.

### 6.2 Source format: agents draw in code

The Fable agents cannot use a GUI editor, and the family is parameterised, so
the true source is code:

- **Parameter sets** (`params/<set>.toml`): the named values from §2.5, with
  values for each master (`wght` × `opsz`, plus italic).
- **Construction functions** (`glyphs/<script>/<glyph>.py`): each glyph is a
  Python function that draws through a pen from the parameters. It uses shared
  parts (stems, bowls, arches, terminals and serifs as motif hooks). Masters
  are parameter values fed to the same functions, so every master is
  **point-compatible by construction**. Incompatible masters are the usual
  cause of broken variable fonts.
- **Override layers**: where construction is not enough, a glyph can be
  hand-tuned per master and per parameter set in a GLIF override. QA checks
  that the overrides remain compatible.
- **Generated UFO 3 + designspace 5** are build artefacts, not sources. They
  are produced for compiling and for opening in a font editor, but they are
  never published.
- `features/` holds the OpenType feature code (`.fea`, generated where the
  parameter set adds ligatures or motifs). `glyphsets/` holds the coverage
  definitions, and `spacing/` the kerning groups and side-bearing rules.

### 6.3 Build pipeline

| Step | Tool | Output |
|---|---|---|
| Construct | `typable build-ufo --set <params>` (our Python, `fontTools.pens`) | UFO masters per parameter set |
| Compile | **fontc** (fast, Rust) for iteration; **fontmake** for release builds; CI compares the two | Variable TTF/OTF |
| Instance | `fontTools.varLib.instancer` | Statics per named instance and optical-size family |
| Hint | **ttfautohint** (statics); variable per §6.4 | Hinted TTF |
| Post-process | `gftools fix-*`, `fontTools.subset`, `woff2_compress` | woff2, per-script subsets |
| Proof | HarfBuzz (`hb-view`) + `drawbot-skia` → PNG/PDF proof sheets | Images the Fable agents and the owner review |
| Release | `typable release` (allowlist copy → public repo) | Public release files |

All of this runs as one reproducible command (`uv run typable build --set
default`) with pinned tool versions in a lockfile. The same command runs in CI
on macOS, Windows and Linux.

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
- **Aluminium on Windows draws all text with GDI today** (no DirectWrite), so
  it uses the **hinted statics only**: no variable axes and no OpenType
  features there. Typable therefore ships a hinted static for every weight a
  theme uses, plus a **Typable Sans Tnum** static family whose default figures
  are tabular (GDI cannot turn on `tnum`; Aluminium's `MonoDigits` resolves to
  it on Win32). The hinting quality of the statics is therefore a 1.0 gate,
  whatever the variable-font decision.

### 6.5 QA (runs in the studio's CI on every pull request and for every parameter set; the gate for merging and release)

| Check | Tool | Fails on |
|---|---|---|
| Spec and production checks | **fontspector** / fontbakery (opentype, universal and googlefonts profiles) | Any FAIL; WARNs triaged |
| Browser sanitiser | **OTS** (`ots-sanitize`) | Any rejection (Chrome and Firefox drop the font) |
| Master compatibility | Our check + fontmake | Incompatible contours, anchors or components |
| Language coverage | **shaperglot** + `gflanguages` | A target language of the current wave reported incomplete |
| Shaping | HarfBuzz test suites for Arabic and Devanagari (waves 3–4) | Wrong joining, conjunct or mark position |
| Regression | **diffenator2** against the last release | Unexplained glyph, metric, kerning or rendering changes (shown in the PR) |
| Metrics contract | Our test | Vertical metrics differ between members or variants; x-height or cap height differ between members; mono advance ≠ 600; `tnum` widths vary by weight |
| Spacing and kerning | Our test (HarfBuzz-shaped strings) | Glyphs collide in a kerned pair; the sidebearings of a spacing group disagree; a `kern` entry exceeds the class bounds |
| Originality | Our test: outline similarity against a reference set of widely used fonts | Any original glyph above the similarity threshold |
| Release allowlist | Our test | A file that is not on the allowlist is staged for the public repo |
| Size budget | Our test | Latin woff2 for Sans Variable over 120 KB *(target; tune at M3)* |

## 7. Testing in Aluminium and OpenBook, on three platforms

### 7.1 Test corpus (written by the Astra agents, §9.3)

The corpus is versioned in the studio under `corpus/`. Each entry is real
product or document text, tagged so tests can select it:

```json
{ "id": "alu.settings.sync-error", "surface": "aluminium", "context": "dialog-body",
  "lang": "en", "dir": "ltr", "role": "Body", "text": "Sync paused: “Q3 Forecast.xlsx” is open on another device…",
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
- **Languages (wave 1):** English, German (long compounds), French, Spanish,
  Portuguese, Italian, Dutch, Polish, Czech, Turkish, Romanian, Vietnamese,
  Hungarian.
- **Languages (later waves):** Greek, Russian, Ukrainian, Bulgarian, Serbian;
  Arabic, Persian and Urdu, with **bidirectional** text (UI strings in an RTL
  layout, Latin brand names and numbers inside Arabic, mirrored punctuation);
  Hindi and Marathi; Chinese, Japanese and Korean for Typable CJK, including
  mixed CJK and Latin lines. Until each wave ships, the corpus tests that the
  system's fallback font sits well with Typable.

### 7.2 Where the tests run

| Surface | macOS | Windows | Linux |
|---|---|---|---|
| **Design.able.online** Storybook (web) | Chromium, WebKit (Safari), Firefox | Chromium (Edge), Firefox | Chromium, Firefox |
| **Aluminium** native widgets | AppKit / Core Text | Win32 + DirectWrite (and GDI where controls use it) | GTK 4 / Pango / FreeType + fontconfig |
| **OpenBook** (web app + PDF export) | Chromium, WebKit | Chromium | Chromium |

- Web: Playwright, and the existing `tools/shoot.mjs` for Storybook under all
  six kits in light and dark, with fonts set to `system` and to `typable`.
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
| **Metrics compatibility** | Advance width of every corpus UI string in Typable Sans compared with the platform UI font (SF Pro, Segoe UI Variable, Cantarell/Adwaita Sans), at the same size | Median within ±5%, p95 within ±10% (owner, 2026-12-22, after the M3 measurements: the three system fonts differ by about 8%, so ±3% cannot be met on all three; Windows is the widest at +4.8% / 9.2%) |
| **Variant width difference** | The same strings in Luxe and Technical compared with the default | Reported in the specimen (not a gate) |
| **Truncation and wrapping** | Count of Aluminium widgets and Storybook components whose labels truncate or wrap, compared with the system font | No new truncations in the golden set |
| **Line box** | Line height and baseline position on each platform and engine; clipping of the Vietnamese, capital-diacritic, Arabic and Devanagari test strings | Identical on all platforms to ±1 device px; no clipping (the usual Windows `usWin` metrics bug) |
| **Fallback harmony** | Line height of a line containing a fallback glyph (CJK, emoji, a script not yet shipped), compared with a line without one | No jump in technical and product kits |
| **Bidirectional text** (wave 3) | RTL and mixed-direction strings in Aluminium on all three backends and in OpenBook: caret movement, selection, mirroring, numerals | Matches the platform's bidi behaviour; no clipping of marks |
| **Confusables** | Render each confusable set at 10–14 px, 1×, on each platform; compute pairwise image distance; plus a visual review | Distance above threshold for every pair, in Mono always and in Sans at ≥ 11 px |
| **Stem consistency** | After rasterisation, measure the darkness of vertical stems and the pixel rounding of the x-height across sizes 10–20 px | No size where n and o rasterise at different x-heights; stem darkness monotonic in size |
| **Contrast in context** | Run the existing design-system legibility tests with Typable in place of the system stack | All pass in all kits |
| **Rendering regression** | Per-platform golden screenshots; diffenator2 between builds | Reviewed and approved diffs only |
| **Print** | OpenBook PDF export of the corpus documents at 8, 10 and 12 pt; ink-trap check at 6–8 pt in high-resolution PDF renders; PDF/X preflight | The owner reviews the PDFs on screen. Physical proofs come later, before anything is used for real print publishing |
| **Performance** | woff2 size; time to first render with `font-display: swap`; layout shift on swap | Within the §6.5 budget; CLS from the font swap < 0.01 |

## 8. Integration

### 8.1 Design.able.online

- Add a `fonts` option to the kit (`'system' | 'typable' | 'typable-luxe' |
  'typable-technical'`, default `'system'`). It sets `--able-font-sans`,
  `-mono` and `-display` and the `GRAD` value per scheme. It is added in
  `src/tokens/build.ts` for every kit and documented in `DESIGN_LANGUAGE.md`.
- `@able.online/design` does not bundle the fonts. It documents installing
  `@able.online/type` and importing its CSS, and `docs/ADOPTION.md` and
  `apps/tailwind` test that path.
- New stories: `Typography/Typable` (specimen, every role in every kit,
  confusables, readouts, mixed-member lines, and each house variant), plus a
  Storybook toolbar switch for `fonts`, so every existing story can be shot
  each way.
- A `CHANGELOG.md` entry for the new option. It is not breaking, since the
  default does not change.

### 8.2 Aluminium (cross-repo change; scheduled for Aluminium wave 6, 2026-12-17)

**Status:** the owner scheduled Typable fonts as an Aluminium wave-6
workstream on 2026-12-17, on the plan below (it needs a wire-protocol bump).
Win32 uses GDI static instances plus a Tnum static; DirectWrite is not in
wave 6. Typable's M3 date, sent to Aluminium on 2026-12-19, is **2027-01-04**, with an interim
unkerned Sans for wiring on 2026-12-24. Their decisions:
- `FontFamily::Registered(FamilyId)` in process; **by family name on the
  wire**, interned at load. An unknown or unloadable name falls back to the
  role's system font with a diagnostic, never an error.
- Fonts can be registered at any time (startup is the documented pattern); a
  change re-lays out affected text.
- **Win32 is GDI-only** for v1 (`AddFontMemResourceEx(FR_PRIVATE)`, named
  static instances; see §6.4 for the Tnum family). Moving Win32 text to
  DirectWrite is a separate workstream and the owner's call.
- Kit themes name families by name, resolved to a `FamilyId` at theme load;
  `FontRoles` defaults to System.
- Headless measures registered families with `skrifa`/`read-fonts`; system
  roles keep the current heuristic.
- **Aluminium has no RTL today** (no mirroring or bidi). The Arabic wave needs
  an Aluminium RTL workstream first; tell Aluminium when wave 3 has a date.
- Aluminium's deadline is Typable's M3 date, **2027-01-04**.

Original proposal: `typable-studio/docs/integration/aluminium-fonts.md`.

Aluminium cannot use Typable today. `FontFamily` in
`aluminium-core/src/protocol.rs` is `System | Mono | MonoDigits`, and every
backend resolves those to the platform UI and monospace fonts. Required work,
proposed to the Aluminium owner as a design doc:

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
5. **Fallback chains** per family, so CJK and not-yet-shipped scripts fall back
   to Typable CJK or the system font in a known order, and **RTL readiness**
   for wave 3 (bidi layout and mirroring in the native text widgets, which
   the platforms provide but Aluminium's layout must respect).
6. Kit-built themes from `@able.online/design` (via the engine port in
   `src/engine/aluminium.ts`) pass the `fonts` choice through.

### 8.3 OpenBook

- OpenBook ships InterVariable today (`packages/ui/fonts/app-font.css`) and
  already has `--ob-font-body` and `--ob-font-heading` hooks. Typable is added
  as a font option behind those hooks; it does not replace Inter unless the
  owner decides to.
- Tests: the UI under Typable Sans, document body in Typable Serif and Sans,
  code blocks in Typable Mono, the canvas-and-export measurement parity script
  (`packages/ui/scripts/canvas-export-measure`, an existing metrics-compatibility
  test), and PDF export.
- Changes go through OpenBook's own thread and repo rules, as with the design
  package adoption.

## 9. How the agents are organised

### 9.1 Roles

| Who | Model | Owns |
|---|---|---|
| **Coordinator** (this thread) | Opus 5.5 | The plan, both repos, the studio's build pipeline and CI, QA tooling, the release step, integration into Design.able.online, Aluminium and OpenBook, merging, the decision log, and reporting to the owner |
| **Type director** | Fable 5.2 | The design brief, the parameter model and the default parameter set, the control glyphs, design review of every proof, and later the Luxe and Technical parameter sets; final say on letterforms below the owner |
| **Sans designer** | Fable 5.2 | Typable Sans construction (roman, then italic) |
| **Serif designer** | Fable 5.2 | Typable Serif construction (roman, then italic) |
| **Mono designer** | Fable 5.2 | Typable Mono, derived from the sans skeleton; box drawing; code ligatures |
| **Spacing and kerning** | Fable 5.2 | Sidebearings, spacing groups and class kerning for all members, with spacing parameters that vary with `opsz` and with the parameter set |
| **Metrics and hinting** | Fable 5.2 | Vertical metrics for all planned scripts, ttfautohint control files, `GRAD` calibration, and the Windows hinting decision (§6.4) with the coordinator's measurement tools |
| **Script designers** (waves 3–4) | Fable 5.2 | Arabic and Devanagari construction, each reviewed by a native-script specialist (§11) |
| **Corpus writers** (1–2 at a time) | GPT-6.3-Astra (codex provider) | The test corpus (§7.1): Aluminium UI strings, OpenBook documents, code and terminal samples, the multilingual and bidi sets, and Storybook specimen copy |

### 9.2 Mechanics

- Each role runs as a **bb thread** (`claude-code` with `claude-fable-5-2`;
  `codex` with Astra). Threads persist across sessions, and the owner can open
  and redirect them. Short one-off reviews use Fable subagents from the
  coordinator.
- **Concurrency:** about 6 threads at once (the coordinator, 3–4 Fable, 1–2
  Astra), with no spending ceiling. Usage is reported at each milestone gate.
  Roles that are not needed yet (Serif, scripts) start when their milestone
  does.
- **Parallel work without conflicts:** each designer works in its own git
  worktree of the studio and owns a set of paths (its member's construction
  modules and overrides). Shared files (`params/`, shared parts, `glyphsets/`,
  the build) belong to the coordinator and the type director. Changes to them
  are requested with `bb thread tell`, as with the design-system rules in
  `AGENTS.md`.
- **Seeing what they draw:** a designer's loop is *edit construction code →
  `typable proof <glyphs> --set <params>` → read the PNG proof → adjust*.
  Proofs include waterfalls at 9–96 px, word strings (`nonbonded`,
  `HOHOHamburgefonstiv`, `Typable`), the confusable sets and kerning strings,
  and the same glyphs under every parameter set, so a change that only works
  for the default is visible. A drawing is never reported done without the
  designer looking at its proof.
- **Review gates:** a designer submits a PR to the studio; CI QA must pass;
  the type director reviews the proofs; the coordinator merges. At each
  milestone gate (§10) the owner gets a specimen PDF and a short decision list.
- **Astra corpus flow:** Astra threads write to `corpus/` only. The
  coordinator checks them against a schema (ids, tags, languages, direction,
  no lorem ipsum, no real personal data) and wires them into the tests. Astra
  does not judge letterforms; the Fable threads do not write test copy.
- **Confidentiality:** threads working in the studio must not copy studio
  code or parameter files into public repos, thread messages that leave the
  machine, or issue trackers. The release allowlist (§6.1) is the backstop.

### 9.3 What the Astra agents produce, by milestone

| Milestone | Corpus |
|---|---|
| M1 | Schema plus 300 UI strings (Aluminium and Design.able.online), confusables and readouts, English |
| M3 | Full UI set in the 13 wave-1 languages; first document set |
| M4 | Code and terminal set |
| M5 | Long-form documents for print PDFs (serif); front and back matter |
| M7 | Adversarial set: worst-case strings found in earlier test failures |
| Waves 2–4, CJK | The language set for each wave, including bidi and mixed-script lines, written before that wave's drawing starts |

## 10. Milestones

Each milestone ends at a gate with something to look at. Sizes are relative,
since agent throughput on type design is not yet known; M2 calibrates the
estimate for the rest.

| # | Milestone | Deliverable at the gate | Gate |
|---|---|---|---|
| **M0** | Plan | This document | ✅ Owner approved 2026-12-17 |
| **M1** | Foundations | `lab255/typable-studio` (private) and `lab255/typable` (public); the parameter model's skeleton; a pipeline that builds a placeholder font through all QA in CI on 3 OSes, including the release allowlist; vertical metrics for all planned scripts; corpus v1; name and trademark search; the Aluminium font-registration design doc sent | Coordinator |
| **M2** | Direction | Design brief; default parameter set; **control glyphs** for Sans Regular with the weight (100, 900) and `opsz` extremes: `H O n o a e s g t f r 0 1 2 5 8 I l , .`; proofs in UI and paragraph settings beside the current system fonts; plus a quick Luxe and Technical rendering of the same glyphs, to show the parameter model can reach them | ✅ Owner approved 2026-12-19 |
| **M3** | Sans roman | Latin Core plus extras, wght × opsz × GRAD, spacing and kerning; alpha woff2; Storybook `fonts` switch; first metrics-compatibility and confusable results on 3 platforms | Owner review of the specimen and test report |
| **M4** | Mono | Mono roman, all weights, box drawing, Powerline, `ss05` ligatures; code corpus tests in Storybook and OpenBook | Type director + test pass |
| **M5** | Serif roman | Serif, wght × opsz; print PDFs from OpenBook | **Owner reviews the PDF proofs** |
| **M6** | Italics | Sloped italics for Sans and Mono; true italic for Serif | Type director + test pass |
| **M7** | Hardening | Vietnamese and all locales complete, hinting decision taken, full QA green, Aluminium font support merged, adversarial corpus clean | Coordinator |
| **M8** | 1.0 | Public release of Typable (GitHub; npm after the owner's yes); Design.able.online `fonts: 'typable'` opt-in; Aluminium and OpenBook opt-in; decision on whether Typable becomes the default | **Owner approves the release** |
| V1 | House variants | Typable Luxe (Sans, Serif) and Typable Technical (Sans, Mono), full QA; Design.able.online `fonts` options | Owner approves |
| V2 | Marketing toolkit | Motif hooks, stem stretching and custom-ligature tooling packaged for brand builds; one sample brand build kept private | Owner approves |
| 1.1 | Wave 2 | Latin Plus, Greek, Cyrillic | Owner review |
| 1.2 | Wave 3 | Arabic (Sans, Naskh-style Serif, Mono) and bidi tests across Aluminium and OpenBook | Native-reader review + owner |
| 1.3 | Wave 4 | Devanagari | Native-reader review + owner |
| CJK | Companion | Typable CJK SC, TC, JP and KR, Sans then Serif | Owner review |

V1, V2 and the waves after 1.0 can overlap, within the concurrency budget.

### 10.1 M1 status (2026-12-17)

| Deliverable | State |
|---|---|
| `lab255/typable-studio` (private), `lab255/typable` (public, README + OFL only) | Done |
| Pipeline on placeholder glyphs: build (variable TTF, CFF2 print, hinted statics, woff2), QA (metrics contract, shaped extents, OTS, compatibility, originality vs 18 reference fonts, release allowlist, size, fontbakery), proofs, release step; 16 tests | Done locally on macOS |
| CI on macOS, Windows, Linux | **Blocked**: GitHub assigns no runner to the private repo (likely Actions minutes or spending limit on the lab255 account) |
| Vertical metrics for all planned scripts | **Approved by the owner** 2026-12-17 (`docs/design/vertical-metrics.md` in the studio) |
| Corpus v1 (300 English entries) | Done |
| Name search | No font or US trademark conflict. Brand set to type.able.online / `@able.online/type`. **Owner to check** EU/UK/WIPO trademark registers (not reachable by agents) and ownership of the `able.online` npm org |
| Aluminium font-registration design | Scheduled as Aluminium wave 6 (owner, 2026-12-17); M3 date 2027-01-04 sent (§8.2) |

## 11. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| **Letterform quality from agents drawing in code** is not good enough: the shapes are correct but lifeless, or rhythm and colour are uneven | Medium–High | High | Small control set at M2 with an owner gate before scaling up; a proof-reading loop for every glyph; a dedicated type director; hand-tuned override layers where construction falls short. If M2 fails, bring in a human type designer for direction, with agents producing the extensions |
| **Parameterisation makes the design generic.** Parametric systems tend to produce bland, mechanical letters | Medium | High | Parameters drive structure, but every glyph keeps per-glyph override layers and optical corrections; the type director reviews the default as a design, not as a demo of the system; the M2 gate judges the default on its own merits |
| **Arabic and Devanagari quality** needs knowledge of the scripts' calligraphic traditions and conventions that agents may not reliably have | High | High | Each script gets its own control-glyph gate, plus review by a native-script type specialist (an outside person, to be found and paid; see the note in §12); shaping test suites in CI |
| **Unintended likeness to existing fonts** (agents reproduce Inter, SF or Source Serif from memory) | Medium | High (legal and reputational) | Provenance rule; the automated similarity check; a design brief that states distinctive traits early |
| **Toolkit leaks** into the public repo or elsewhere | Low–Medium | High (the toolkit is the proprietary asset) | Separate private repo; release allowlist test; the confidentiality rule for threads; pre-push scans |
| **Scope:** 3 members × 2 styles × ~600 glyphs × 9 weights' masters × several parameter sets, then four more script waves and CJK | Certain | High | Ship order sans → mono → serif → italics → variants → waves, with each gate usable on its own; fix metrics for all scripts at M1 so later waves don't disturb earlier ones |
| **Thin weights (100–200)** fail at UI sizes | Medium | Low | Optical-size thickening; documented as display weights; the stem-darkness test |
| **Variable-master incompatibility** | Medium | Medium | Point compatibility by construction, and a compatibility check in CI |
| **Windows rendering** of the variable font at 100% | Medium | Medium | Hinted statics as a fallback; the measured decision in §6.4 |
| **Aluminium needs new API** on three backends in a separate repo | Certain | Medium | Scheduled as Aluminium wave 6 (§8.2). Meanwhile Typable is tested on the web surfaces |
| **Win32 Aluminium is GDI-only**: no variable fonts and no `tnum` there | Certain | Medium | Hinted statics for every weight plus a Tnum static family (§6.4); DirectWrite migration is a separate owner decision |
| **Aluminium has no RTL**, which blocks the Arabic wave in native apps | Certain | High for wave 3 | Aluminium RTL workstream scheduled before wave 3; flag the date to Aluminium early |
| **CJK companion licence** (Source Han's Reserved Font Name and notices) | Low | Medium | Named "Typable CJK", Adobe's notice kept, marked as derived, licence check in the release step |
| **Brand-build licences are hard to enforce** (AI authorship) | Medium | Medium | Rely on contract terms and on keeping the toolkit and parameter sets private |
| **Name conflict** ("Typable") | Medium | Medium | Search at M1, before any public release; rename then if needed |
| **Astra availability or quality** for the corpus | Low–Medium | Low | Schema validation; the coordinator can fill gaps; Fable can write the corpus as a fallback, with the owner's OK |
| **Print verified only on screen as PDFs** for now | Certain | Medium | Ink-trap and hairline checks on high-resolution renders; physical proofs required before anyone uses Typable for real print publishing |
| **Webfont weight** (three variable families with italics, more scripts, CJK) | Medium | Low | Per-script subsets, `unicode-range`, and loading only the members in use |

## 12. Decisions (owner, 2026-12-17)

| # | Question | Decision |
|---|---|---|
| 1 | Licence | **SIL OFL 1.1, no Reserved Font Name** for the output fonts and the house variants. **Brand builds are proprietary.** The **toolkit stays closed and proprietary**. |
| 2 | Name | **Typable**: Sans, Serif and Mono, subject to the M1 search |
| 3 | Repositories | **Private `lab255/typable-studio`** for the toolkit; **public `lab255/typable`** for the released fonts only |
| 4 | Scripts | Latin 1.0, then waves: Greek and Cyrillic; **Arabic** (RTL); **Devanagari**. **CJK** as a companion derived from Source Han. Hebrew and Thai are not planned |
| 5 | Weights | **100–900 in all members** |
| 6 | Italics | True italic for the serif; sloped roman with adjusted letters for the sans and mono |
| 7 | Mono extras | Code ligatures opt-in (`ss05`); Powerline separators; no Nerd Font icons |
| 8 | Default in the design system | **Opt-in**; decide at 1.0 with the test data |
| 9 | Print | **PDF proofs only for now**; physical proofs later |
| 10 | Direction | **Parameterised**: humanist by default; house variants **Luxe** (refined, for a professional or luxury feel) and **Technical**; a **marketing toolkit** for brand builds with stretched stems, motifs and custom ligatures |
| 11 | Agent budget | About 6 concurrent threads, no ceiling; usage reported at gates |
| 12 | Aluminium | Propose the font-registration API to the Aluminium thread now |

**Note for later (not blocking M1):** waves 3 and 4 need an outside
native-script reviewer for Arabic and Devanagari. That means hiring someone,
which is the owner's call when wave 3 approaches.
