# Agent family: visual polish ruling

Status: ruling for the agent family's visual pass after 0.4.0, ready to implement.
Scope: `packages/design/src/agent/**` CSS, plus small markup changes where a
class wrapper is missing. Behaviour, public props, messages, focus order and the
layout-stability guarantees in [AGENTIC.md §3.5](AGENTIC.md#35-zero-layout-shift)
do not change. Where a rule below would need any of those to change, it is listed
under **Open questions** and not ruled.

The reference for "in place" is Dialog, Popover, Toast, Disclosure, List, Table and
Field as they ship today. Every value below is a token. Where a value has to be
derived, the formula uses tokens only.

---

## 1. Diagnosis

The family looks as if it was built from parts, not designed as one surface.
Each part brings its own padding, so a pane stacks three or four different insets
and text edges. Several boxes nest inside each other, and colour and weight are
used in more places than hierarchy needs. Taken one at a time, none of these is
large. Together they make the pane look unpolished next to a Dialog, which has
exactly one inset, one text edge, one title size and one action row.

Evidence (rebuild with the commands in §9; paths are under
`.cache/agent-design/<language>-<purpose>-<scheme>/`):

| # | Symptom | Cause in CSS / markup | Screenshot |
| --- | --- | --- | --- |
| D1 | **Four left edges in one call.** In `density="full"`, the diff starts at one x, the status glyph at a second, "Details" at a third, and the compact row's glyph at a fourth. The text does not line up with anything. | Full density renders `summary` outside `.able-AgentCall-title`, so it gets no flex, no gap and no spinner sizing. `.able-AgentCall-line .able-Disclosure-trigger` pads `--able-space-xxs`, and `AgentDiff` has none. | `friendly-product-light/agent-agentcall--states…png` |
| D2 | **Spinner overlaps the first letter** ("Claude" becomes "◠laude") in full density. | `.able-AgentCall-title .able-Spinner { inline-size: 1.2em }` does not apply outside the title wrapper, so the spinner renders at its own default size inline. | same |
| D3 | **A failed or conflicting call turns red or amber from end to end**: glyph, title, "Details" and the chevron. | `.able-AgentCall[data-state='failed'] { color: danger-text }` on the root. | same |
| D4 | **Pane edge is half a border.** Standalone and region panes show a hairline only on the inline-start side, but all four corners are `radius-large`, so the top-left curve ends in nothing. | `.able-AgentPane { border-inline-start; border-radius: radius-large }` applies to every placement. | `friendly-product-light/agent-agentpane--default…png` |
| D5 | **The request reads as a slab, not a sheet.** It has a dark `strong-border` top rule at full bleed, a hard bottom edge on the status line, and no corner treatment. In friendly kits that rule is the darkest line in the pane. | `.able-AgentDock-request { border-block-start: strong-border; box-shadow: shadow-raised }`. The raised shadow falls downward onto the status line, not upward onto the thread. | `friendly-product-light/agent-agentdock--two-requests…png` |
| D6 | **Spacing adds up under the request heading.** A single change has about 27 px between the heading and the diff, against `space-sm` in a Dialog. | Heading `padding-block: sm`, then the Stack gap `space-control`, then the List row `padding: space-xs`, then the line-box leading. | same |
| D7 | **Rows sit 4 px inside the heading's edge** in every call group. | `.able-AgentCallGroup-row.able-ListItem { padding: space-xs }` with no compensating negative margin. | `friendly-product-light/agent-agentcall--large-batch…png` |
| D8 | **The focus ring on a group row is a full-bleed square** that touches the pane's content edge. It looks like a selection box, not a ring. | `ListItem` focus style inside `.able-AgentCallGroup-rows.able-List { border-radius: none }`. | same |
| D9 | **The status glyph is not on the content edge.** "Needs your OK" and "Working…" glyphs sit about 5 px inside the composer's edge. | `.able-AgentDock-symbol` is a 1.5em box that centres a 1em glyph. The call symbol is 1.25em, so the two columns also disagree with each other. | `…/agent-agentdock--two-requests…png`, `…/agent-agentpane--default…png` |
| D10 | **Two accent hues in one line.** Spinners are accent teal; the words and glyphs beside them are agent violet (launcher "Working…", dock status, pane status). | Spinners inherit `accent`. Agent glyphs use `agent-text`. | `friendly-product-light/agent-agentlauncher--working…png` |
| D11 | **The session bar takes three rows**: a switcher, then the caller and state, then actions right-aligned on their own row. The state dot is a text "●" at body size, heavier than the words. Pause is `outline` and Disconnect is plain text, so their weights do not match. | `.able-AgentSessionBar { display: grid }` has no column template. The dot is a literal glyph. | `…/agent-agentdock--two-requests…png` (both languages) |
| D12 | **Sparkles everywhere**: in the pane title, in every agent byline, in the status line, in target badges and in tether titles. The mark stops meaning anything. | `AgentMessage-by` renders the sparkle for every agent message. | `…/agent-agentpane--default…png` |
| D13 | **A byline inside the user bubble** ("You 5:54 PM") makes a two-line pill for a one-line message. The bubble's radius is `radius-large` (20 px in friendly product), so a one-line bubble becomes a lozenge. | `.able-AgentMessage[data-role='user']` puts the byline inside the padded fill. | `…/agent-agentthread--default…png`, `…/agent-agentpane--default…png` |
| D14 | **Notices carry a "Notice" byline** with a timestamp, so they weigh as much as a message. | `role='notice'` uses the full message anatomy. | `friendly-product-dark/agent-agentthread--run-summary…png` |
| D15 | **Composer foot controls have three heights**: the attach button is an icon ghost, the mode switch is small ghost, and Send/Stop is regular outline. | `AgentComposer-controls` mixes button sizes. | `…/agent-agentpane--default…png` |
| D16 | **The preview says the same thing three times**: a segmented picker, a comparison table, then a footnote list of the same options. The current column's outline is a violet 1 px border that does not match Table's selected edge. | `AgentPreview` table styles are bespoke (`padding: space-xs`, bold `td[data-different]`, `agent-edge` border). | `friendly-product-light/agent-agentpreview--three…png`, `…/agent-journeys-orders--compare-plans…png` |
| D17 | **The request's actions can scroll out of reach.** In a form question, and in machine kits, the action row is clipped by the request's maximum height, with no edge or fade to show that more is below. | Only the heading is sticky. | `friendly-machine-light/agent-agentdock--two-requests…png`, `friendly-product-light/agent-agentquestion--form…png` |
| D18 | **The target outline is not concentric with the field.** The outline's radius is the field's own radius plus a small gap, so the corners pinch. The field label touches the outline's inline-start edge. | `.able-AgentTarget { border-radius: calc((1 - structure) * radius-medium) }`. The label has no inline inset. | `friendly-product-light/agent-agenttarget--states…png` |
| D19 | **The tether's Approve is a tinted button**, while the request's Approve is solid accent. The same decision looks different in two places. | Tether uses `variant="tinted"` (or equivalent). | same |
| D20 | **A stray partial glyph is visible between the session bar and the request** in machine kits. Thread content shows through a gap. | The session bar has `max-block-size: 28%` and `overflow: auto`, and the request is anchored to the status line. | `friendly-machine-light/agent-agentdock--two-requests…png` |

Compare `…/components-dialog--open…png`. It has one inset (`space-xl` in a
dialog), a title in `title3`, a single `space-md` rhythm, actions on one row, and
no rule or box inside the surface.

---

## 2. Shared principles

### 2.1 One inset, one text edge

Define one private property on every agent root that can stand alone
(`.able-AgentPane`, `.able-AgentDock`, `.able-AgentThread`, `.able-AgentComposer`,
`.able-AgentSessionBar`, `.able-AgentTether`):

```css
--able-_agent-inset: var(--able-space-lg);
```

Children read it with the same fallback: `var(--able-_agent-inset, var(--able-space-lg))`.
`space-lg` is 16 px in friendly product, 14 px in technical product and 18 px in
machine kits. Density regions move it with the rest of the scale. Concierge (§3.1)
overrides it to `--able-space-xl`.

**Rule:** every line of text in the pane (title, byline, message, call title, diff,
request heading, status word, chip row, placeholder text) starts at exactly
`--able-_agent-inset` from the pane's inner edge, or at that edge plus the glyph
column (§2.2). Box edges (fields, buttons, focus rings) may sit outside it only
where the component's own padding puts its text back on the edge. A field's box sits
at the inset, and its text is further in, as in Dialog.

The trailing edge is the same: the last glyph of the close button, chevrons, "Skip"
and Undo end at `--able-_agent-inset` from the inner edge. Icon-only buttons at the
end use `margin-inline-end: calc(-1 * var(--able-control-padding-x) / 2)` or the
Button's existing `data-edge` hook, whichever Button already supports. The visible
glyph aligns; the hit target is unchanged.

### 2.2 The glyph column

Every agent row that leads with a glyph (call, status line, session bar, run
summary) uses the same two-column grid:

```css
grid-template-columns: var(--able-_glyph) minmax(0, 1fr) auto;
column-gap: var(--able-space-xs);
--able-_glyph: 1.25em; /* of the row's own font */
--able-_hang: calc(var(--able-_glyph) + var(--able-space-xs));
```

- The glyph is `1em`, centred in the column, and aligned to the first line:
  `align-self: start; block-size: 1lh; display: grid; place-items: center`.
- Spinners inside the glyph column are `inline-size: 1em` (not 1.2em) so a spinner
  and an icon have the same optical size.
- Secondary lines (diff, reason, error, details panel) start at `--able-_hang`,
  under the title's first letter, not under the glyph. This is the same rule
  `Disclosure[data-chevron='start']` already uses for its body.

### 2.3 Rhythm: four gaps

Inside the pane use only these vertical gaps:

| Gap | Token | Used between |
| --- | --- | --- |
| tight | `--able-space-xxs` | byline and message text; call title and its diff |
| related | `--able-space-xs` | lines inside one call row; chips; status glyph and word |
| part | `--able-space-sm` | heading and content of a request; message and its calls; paragraphs |
| unit | `--able-space-lg` | turns in the thread; content and the action row of a request (`--able-space-md`) |

No component adds its own padding on top of its parent's gap. Where a nested
component (List, Disclosure, Stack) brings padding, the agent CSS zeroes it rather
than adding to it.

### 2.4 Surfaces: one edge per surface, nothing nested

- The **pane** is the only surface with an edge. Its contents do not get borders or
  cards. Separation comes from space (§2.3) and, between header, body and foot, one
  hairline each.
- An **overlay** over the thread (the request, the tether) is a surface: it gets a
  fill (`--able-surface-raised` or `--able-surface-overlay`) and a shadow, and in
  flat kits a hairline in `--able-color-overlay-border`. It never gets a
  `strong-border`, except through `overlay-border`, which is already strong in flat
  and machine kits.
- **Fill or border** follows `--able-structure`, the switch the family already uses:
  friendly kits (structure 0) separate with a subtle fill, and technical kits
  (structure 1) with a hairline or rule. Write each such pair once as a mix (as
  `AgentMessage[data-role='user']` does today). Never ship both.
- High contrast and forced colours keep or add hairlines wherever a fill carries
  meaning (the current `@media (forced-colors: active)` blocks stay).

### 2.5 Radii are concentric

- An element's radius is never larger than its container's radius minus the inset
  between them: `max(0px, outer - inset)`.
- Docked pane: `--able-radius-none` (it meets the window edge like a SplitPane side).
  Floating pane (concierge, peek, region in a story): `--able-radius-dialog`. Sheet:
  already the dialog's.
- The user bubble, code and chips use `--able-radius-control` or `--able-radius-toggle`.
  Nothing in the pane uses `--able-radius-large` except the floating pane's own
  request corners (§3.6).

### 2.6 Type: four roles

| Role | Token | Used for |
| --- | --- | --- |
| Title | `--able-text-headline` | pane name, request heading |
| Reading | `--able-text-body` | messages, the diff in a request, question options |
| Row | `--able-text-callout` | call rows, group rows, session bar, composer chips, the diff inside a row |
| Meta | `--able-text-footnote` | bylines, times, status word, source, "1 more after this", parameters |

`--able-text-caption` and `--able-text-label` are not used inside the pane, except
that the technical byline keeps `--able-label-font`, `--able-label-case` and
`--able-label-tracking` at footnote size. Bold is `--able-text-headline-weight`, and
it is used only for the inserted value of a diff and for titles. Group row titles
lose `<strong>` weight and become callout at `--able-text-headline-weight` only
when the row has no diff.

### 2.7 One agent hue

The agent's identity colour (`--able-color-agent-text`) marks only things the agent
authored or proposes: the byline name, the target edge, the ghost value, and the
running or proposed glyph. Every spinner inside the family uses
`color: var(--able-color-agent-text)`. Settled states use `--able-color-secondary-label`
for "done" and the state's `-text` colour for failed or conflict, **on the glyph and
the result word only**. Actions (Approve, Apply, Send) stay on the system's accent;
they are the person's actions, not the agent's.

### 2.8 Technical vs friendly

| | Friendly | Technical |
| --- | --- | --- |
| Inset | `space-lg` | `space-lg` (14 px) |
| User message | `accent-subtle` fill, `radius-control`, no byline inside | inline-start rule `stroke-strong` in `separator`, no fill |
| Request edge | no top rule, upward shadow, top corners `radius-large` in a floating pane | hairline `overlay-border` top rule, no shadow (flat) |
| Byline | footnote, name at `headline-weight` | footnote in label font, case and tracking |
| Session dot | 0.5em circle | 0.5em square |
| Target outline | concentric radius (§3.13) | square with brackets (unchanged) |

### 2.9 Density per purpose

The tokens already scale. The ruling only adds:

- **Marketing (concierge):** inset `--able-space-xl`. Thread gap `--able-space-xl`.
  Request heading in `--able-text-title3`.
- **Product:** as specified.
- **Machine:** every interactive row has `min-block-size: var(--able-hit-target)`.
  The status line keeps `max(hit-target, control-height-regular)`. Bylines are shown
  only on the first message of a turn. Thread gap `--able-space-lg`.

---

## 3. Per component

Values are targets. "Remove" means delete the declaration.

### 3.1 AgentPane (`pane/AgentPane.css`)

- `.able-AgentPane`: declare `--able-_agent-inset: var(--able-space-lg)`.
  - `[data-placement='dock']`: `border-radius: var(--able-radius-none)`; keep
    `border-inline-start: hairline separator`.
  - `[data-placement='region']`, and any non-docked placement: full
    `border: hairline solid var(--able-color-raised-border)` and
    `border-radius: var(--able-radius-dialog)`. This fixes D4.
  - `[data-placement='concierge']`, `[data-peek]`: `border-radius: var(--able-radius-dialog)`
    (peek: start corners only); `--able-_agent-inset: var(--able-space-xl)`. Keep
    the overlay border and shadow.
  - Add `overflow: clip` so children never paint past the rounded corners.
- `.able-AgentPane-head`:
  - `padding-block: var(--able-space-sm)`, `padding-inline: var(--able-_agent-inset)`.
  - `min-block-size: calc(max(var(--able-hit-target), var(--able-control-height-regular)) + 2 * var(--able-space-sm))`.
  - `gap: var(--able-space-xxs)` between the menu and close buttons. Both are
    `size="small" variant="ghost"` icon buttons. The close glyph ends on the inset (§2.1).
  - The hairline below stays. Optional, if the thread exposes a scrolled state:
    make it transparent until the thread is scrolled, as `Dialog-body[data-above]` does.
- `.able-AgentPane-name`: `--able-text-headline`; the sparkle is `1em` in `agent-text`
  with `gap: var(--able-space-xs)`. This is the one sparkle in the pane chrome (§4).
- `.able-AgentPane-welcome`: `padding-block-start: var(--able-space-lg)`;
  `gap: var(--able-space-sm)`.
- `.able-AgentPane-banner`: drop the `group-background` fill. Show it as an empty
  state: `padding: var(--able-space-xl) var(--able-_agent-inset)`, icon in
  `secondary-label`, text callout, `gap: var(--able-space-xs)`.
- `.able-AgentPane-foot`:
  `padding: 0 var(--able-_agent-inset) var(--able-_agent-inset)`. The status line
  above it supplies the top gap. Keep `max-block-size`, `scroll-padding` and
  `scrollbar-gutter: stable` as they are.
- `.able-AgentPane-line` (peek line): `padding: var(--able-space-xs) var(--able-_agent-inset)`.
- Sheet: `.able-AgentPane-sheet .able-Dialog-content { padding: 0 }` stays. The pane
  inside reads the inset, so the sheet and the docked pane have the same text edge.

### 3.2 AgentSessionBar (`session/AgentSessionBar.css`)

Fixes D11 and D20.

- One row: `grid-template-columns: minmax(0, 1fr) auto; align-items: center;
  column-gap: var(--able-space-sm)`. Column 1 holds the caller line (glyph · name ·
  via) and the state. Column 2 holds the actions.
- Below `@container (inline-size < 20rem)`, the actions wrap under the caller line
  and are start-aligned, not end-aligned.
- `padding: var(--able-space-sm) var(--able-_agent-inset)`;
  `border-block-end: hairline solid var(--able-color-separator)`.
- Replace the literal "● " with an `aria-hidden` span
  `.able-AgentSessionBar-dot { inline-size: 0.5em; block-size: 0.5em; border-radius: calc((1 - var(--able-structure)) * 50%); background: currentColor }`.
  Its colour comes from the state: waiting `agent-text`, connected `success-text`,
  paused, expired and disconnected `secondary-label`. The word stays, so state is
  never shown by colour alone.
- State word: footnote, `secondary-label`.
- Actions: Pause and Disconnect are both `size="small" variant="ghost"`. Disconnect
  uses `tone="danger"` if Button supports it on ghost; otherwise plain ghost.
- The session switcher (SegmentedControl above the bar): `size="small"`, inline
  margins `var(--able-_agent-inset)`, `margin-block: var(--able-space-sm) 0`.
- Remove `max-block-size: 28%; overflow: auto`. With one row it is no longer needed,
  and the scroll box is what lets thread content show through (D20). If the cap must
  stay for very long caller names, clamp the caller line to one line with an ellipsis
  and a `title` instead.

### 3.3 AgentThread (`thread/AgentThread.css`)

- `.able-AgentThread-body`:
  `padding: var(--able-space-lg) var(--able-_agent-inset) var(--able-space-sm)`;
  `gap: var(--able-space-lg)`. Keep the end padding small: the dock and the
  reading space provide the rest.
- Calls hug their message: a `.able-AgentThread-entry:has(> [data-agent-outcome])`
  that follows a message gets `margin-block-start: calc(var(--able-space-sm) - var(--able-space-lg))`.
  Consecutive outcomes keep the current `-lg` (zero gap) because each call row carries
  its own `padding-block: var(--able-space-xxs)` (§3.6).
- `.able-AgentThread-family > [data-agent-parent]`: `margin-inline-start: calc(var(--able-_glyph) / 2)`;
  `padding-inline-start: calc(var(--able-_hang) - var(--able-_glyph) / 2 - var(--able-stroke-hairline))`.
  Child text then lines up with the parent's text column, and the hairline runs
  under the parent's glyph.
- `.able-AgentThread-latest`: `margin-block-end: var(--able-space-sm)`. Button
  `size="small"` and a pill (`radius-toggle`). It keeps its reserved `visibility`
  toggling.

### 3.4 AgentMessage (`thread/AgentMessage.css`)

- `gap: var(--able-space-xxs)` between the byline and the text (currently `xs`).
- `.able-AgentMessage-by`: footnote. In friendly kits the name is at
  `--able-text-headline-weight` in `label` (user) or `agent-text` (agent). In
  technical kits it keeps the label font, case and tracking at footnote size (no
  change from `--able-text-label` to a smaller role). Time is `tertiary-label`,
  tabular.
- **Remove the sparkle from agent bylines.** The coloured name identifies the agent,
  and the pane title already carries the mark.
- User message, friendly (structure 0):
  - The byline moves **outside** the fill. The message becomes the byline row,
    followed by a `.able-AgentMessage-bubble` wrapping only the text. This is a markup
    change: same nodes, one new wrapper.
  - Bubble: `padding: var(--able-space-sm) var(--able-space-md)`;
    `border-radius: calc(var(--able-radius-control) + var(--able-space-xs))`;
    `background: var(--able-color-accent-subtle)`.
  - Alignment: the user message `align-items: end`, and the bubble
    `max-inline-size: min(100%, 36ch + 2 * var(--able-space-md))` with
    `inline-size: fit-content`. A short message is then a short bubble at the
    trailing edge, not a full-width block offset by `space-lg`. The byline also aligns
    to the end.
  - Remove `margin-inline-start: calc((1 - structure) * space-lg)`.
- User message, technical (structure 1): keep the inline-start rule
  (`stroke-strong`, `separator`); `padding-inline-start: var(--able-space-sm)`;
  no fill; full width. Write it as one mix with the friendly rule, as today.
- `[data-role='notice']`: render as a single meta line, with no byline:
  `font: footnote; color: secondary-label`, and the time after a middle dot,
  `text-align: start`. The "Notice" label goes to `able-visually-hidden` so screen
  readers keep it (D14).
- `.able-AgentMessage-actions`: icon-only ghost `size="small"` buttons; trailing
  glyph on the inset. The hover-reveal by `opacity` stays.

### 3.5 StreamingText (`streaming/StreamingText.css`)

- Lists: `padding-inline-start: 1.25em` (currently 1.5em), so bullets hang inside
  the glyph column's width and list text starts at `--able-_hang`.
- `p + p`, and list after paragraph: `var(--able-space-sm)` (unchanged).
- Inline `code`: `padding: 0 var(--able-space-xxs)`; `border-radius: var(--able-radius-small)`;
  footnote size in mono (currently callout, which sets body text off its line).
- `pre`: `padding: var(--able-space-sm) var(--able-space-md)`; `border-radius: var(--able-radius-control)`;
  `overflow: auto`. In technical kits add a hairline `separator` border instead of
  the fill (structure mix).
- Caret: friendly is a 2 px bar (`stroke-strong`) with `radius-full`. Technical is a
  0.5em block (unchanged).

### 3.6 AgentCall (`call/AgentCall.css`, `call/AgentCall.tsx`)

Fixes D1 to D3.

- **Markup:** in `density="full"`, wrap `summary` in
  `<span className="able-AgentCall-title">` exactly as compact does. No API change.
- `.able-AgentCall`: `display: grid; grid-template-columns: var(--able-_glyph) minmax(0, 1fr) auto;
  column-gap: var(--able-space-xs); row-gap: var(--able-space-xxs); padding-block: var(--able-space-xxs)`.
  The title occupies columns 1 and 2. The diff, reason, error and "Details" occupy
  column 2, from line 2 onward. Undo occupies column 3 on line 1.
  - Implement with `display: contents` on `.able-AgentCall-line` if needed, or with
    `subgrid`. The Disclosure must keep its own box for semantics. Either is fine;
    the visible result is what matters.
- `.able-AgentCall-line .able-Disclosure-trigger`:
  `padding: var(--able-space-xxs) 0`. Remove the inline `xxs`, which is what
  shifts the glyph off the edge. Keep the ring visible with
  `outline-offset: var(--able-space-xxs)` and `border-radius: var(--able-radius-small)`.
- `.able-AgentCall-symbol`: `inline-size: var(--able-_glyph); block-size: 1lh`;
  icon or spinner at `1em`; colour by state:
  - proposed, running, forming: `agent-text`
  - done, done elsewhere: `secondary-label`
  - failed: `danger-text`
  - conflict: `warning-text`
- Remove `.able-AgentCall[data-state='failed'|'conflict'] { color }` from the root.
  Colour only the symbol and the result word: the result is wrapped in a span with
  `data-result`, a markup change. The title stays `label` and the chevron stays
  `tertiary-label` (D3).
- Caption text: the caller name and the tool title in `label`; the result word in
  `secondary-label` (or the state colour as above). Middle dots in `tertiary-label`.
- `.able-AgentCall-source`: footnote, `secondary-label` (not `agent-text`; §2.7).
- Disclosure chevron: end of the row, `1em`, `tertiary-label`, trailing glyph on the
  inset.
- Details panel (`.able-Disclosure-body` inside a call):
  `padding: var(--able-space-xs) 0 var(--able-space-sm)`. Content is footnote.
  - Tool name: mono, `tertiary-label`.
  - Parameters: `display: grid; grid-template-columns: max-content minmax(0, 1fr);
    gap: var(--able-space-xxs) var(--able-space-md)`.
  - `pre`: `background: var(--able-color-group-background)` (friendly) or hairline
    (technical); `padding: var(--able-space-xs) var(--able-space-sm)`;
    `border-radius: var(--able-radius-small)`; `max-block-size: 12lh; overflow: auto`.
- Undo: `align-self: start`; `min-block-size: 1lh` visually, with the hit target kept
  by the Button's own hit-area rule. Do not shrink the Button's box if it is what
  reserves the slot. Keep the `[data-reserved] { visibility: hidden }` slot as is.
- Compact caption `@container (inline-size < 17rem)` rule: unchanged (it is a
  reserve).

### 3.7 AgentCallGroup (`call/AgentCall.css`)

Fixes D6 to D8.

- Inner Stack: `--able-_gap: var(--able-space-sm)`. The action row gets
  `margin-block-start: calc(var(--able-space-md) - var(--able-space-sm))`.
- `.able-AgentCallGroup-row.able-ListItem`:
  `padding: var(--able-space-sm) var(--able-space-xs)`;
  `margin-inline: calc(-1 * var(--able-space-xs))`. Text sits on the inset, and the
  focus ring and hover fill get `space-xs` of air outside it.
  `border-radius: var(--able-radius-small)`. Separators: hairline `separator`
  between rows, inset by `--able-space-xs` on both ends (use a pseudo-element on
  `+ .able-ListItem`, not the border, so the ring does not inherit it).
- Row focus: `outline: var(--able-focus-width) solid var(--able-color-focus-ring);
  outline-offset: calc(-1 * var(--able-focus-width))` within that radius (D8).
  Located or hovered: `background: var(--able-color-fill-hover)`.
- Single change (no row title): the row has `padding-block: 0` and no separator. The
  diff directly follows the heading at the `part` gap.
- Row title (`strong`): callout at `--able-text-headline-weight`. The row's diff is
  callout too (via `.able-AgentCallGroup .able-AgentDiff { font: var(--able-text-callout) }`).
  In a single-change request the diff stays body.
- Skip/Restore: `size="small" variant="ghost"`, `align-self: center`, trailing text
  on the inset. Reserved TextMorph width unchanged.
- Large batch (`[data-virtual]`): keep `block-size` and `scrollbar-gutter`. Investigate
  the stray spinner fragments at the top-end of the scrollport in
  `agent-agentcall--large-batch`. They look like a row's running TextMorph being
  clipped by the virtualiser.
- "Show all 24": `variant="link" size="small"`, start-aligned on the inset.
- Reason field ("Reason for denying (optional)"): `size="small"`; label at footnote in
  `secondary-label` (pass through TextField's label styling; no new prop).
  `margin-block-start: var(--able-space-xs)`.

### 3.8 AgentDock (`dock/AgentDock.css`)

Fixes D5, D9, D10 and D17.

- `.able-AgentDock-line` (status line, reserved row):
  `padding-inline: var(--able-_agent-inset)`. Use the glyph grid (§2.2) instead of
  flex: `grid-template-columns: var(--able-_glyph) minmax(0, 1fr) auto auto`. Its
  block-size is **unchanged**. Footnote, `secondary-label`.
- `.able-AgentDock-symbol`: `inline-size: var(--able-_glyph)` (was 1.5em); glyph and
  spinner `1em`; `color: var(--able-color-agent-text)`. The glyph now sits on the same
  x as call glyphs and the composer's field edge.
- `.able-AgentDock-request`:
  - `padding: 0 var(--able-_agent-inset) var(--able-space-md)`.
  - Friendly: `border-block-start: none`;
    `box-shadow: var(--able-shadow-raised-up)` (**new token**, see below);
    `border-start-start-radius` and `border-start-end-radius`:
    `var(--able-radius-large)` when the pane is floating (concierge, sheet), and
    `none` when docked. The request then reads as a sheet that rises from the
    composer.
  - Technical and flat: `border-block-start: hairline solid var(--able-color-overlay-border)`;
    no shadow. One declaration covers both cases:
    `border-block-start: calc(var(--able-structure) * var(--able-stroke-hairline)) solid var(--able-color-overlay-border)`.
  - Machine: as technical. `overlay-border` is already strong there.
  - **New token** `--able-shadow-raised-up` in `tokens/build.ts`: the same layers as
    `--able-shadow-raised` with the y offset negated, and empty in flat kits. Per
    DESIGN_LANGUAGE "if a token is missing, add the token".
- `.able-AgentDock-heading` (sticky):
  `padding-block: var(--able-space-md) var(--able-space-xs)`; `font: var(--able-text-headline)`;
  `text-wrap: balance`. Concierge: `--able-text-title3`. The background matches the
  request's.
- **Sticky actions (D17):** the request's last action row (the `Inline` that holds
  Approve, Apply or Next) gets `position: sticky; inset-block-end: 0;
  padding-block: var(--able-space-sm) 0; background: inherit`. Add a top hairline
  `separator` only while content is scrolled beneath it. A scroll-driven animation is
  acceptable, `animation-timeline: scroll(nearest)` with an `@supports` guard;
  otherwise always show it. With this, the person can always reach the decision
  without scrolling, as in Dialog's footer. This changes paint only: the row is in
  flow already. Set `scroll-padding-block-end` to the row's height (`var(--able-control-height-regular) + var(--able-space-sm)`)
  so focus moves keep fields clear of it.
- `.able-AgentDock-next` ("1 more after this"): footnote, `secondary-label`. It sits
  on its own line under the action row at `space-xs`, start-aligned on the inset.
  Preferred, if the markup move is acceptable: move it into the sticky heading as a
  trailing footnote ("1 more") on the heading's first line
  (`grid-template-columns: minmax(0, 1fr) auto`). See the open questions.
- Motion: see §5.

### 3.9 AgentComposer (`composer/AgentComposer.css`)

Fixes D15.

- Chips row: Tag `size="small"`; `gap: var(--able-space-xs)`;
  `margin-block-end: var(--able-space-xs)`.
- Field: unchanged box (TextArea, `radius-control`). Its left edge is on the inset.
- `.able-AgentComposer-local`: `gap: var(--able-space-xs)` (was `space-control`).
- `.able-AgentComposer-controls`: every control is `size="small"`: attach (icon
  ghost), mode switch (ghost or SegmentedControl small) and Send/Stop. Send is
  `solid accent` when enabled and Stop is `outline`. One height:
  `--able-control-height-small`, with the hit target kept by Button.
  - The attach glyph's start edge sits on the inset (negative inline-start margin
    equal to the icon button's inner padding, §2.1).
  - `gap: var(--able-space-xs)` between attach and mode.
- Driven (external) state: the centred message is callout, `secondary-label`. Its
  reserved box is unchanged.

### 3.10 AgentModeSwitch and permissions (`mode/AgentMode.css`)

- The SegmentedControl (wide) is `size="small"`; the menu trigger (narrow) is a ghost
  small button with a trailing chevron in `tertiary-label`.
- `.able-AgentPermissions` popover: use Popover's own content inset instead of
  `padding: space-md`. Popover rows use `--able-space-xs` around rows plus
  `--able-space-row-inset-x` in each row. Headings inside are footnote,
  `secondary-label`.

### 3.11 AgentQuestion (`question/AgentQuestion.css`)

- Heading: as the dock heading (§3.8).
- Choice options: a vertical stack, `gap: var(--able-space-xs)`. Each option is an
  `outline` Button with `inline-size: 100%`, `justify-content: start`,
  `text-align: start`, `padding: var(--able-space-sm) var(--able-space-md)`, label in
  body. The description (`.able-Text`) is footnote in `secondary-label`, with
  `margin-block-start: var(--able-space-xxs)` (was `space-xs`).
  `min-block-size: max(hit-target, control-height-regular)` stays.
- Form questions: the form's field gap is `var(--able-space-md)` (was the form
  default, about `space-group`); labels are callout. Next/Skip join the sticky action
  row (§3.8).
- "Other" text answer: the field is `size="small"`, and the Answer button sits inline
  at the end when the width is at least 20rem.

### 3.12 AgentPreview (`preview/AgentPreview.css`)

Fixes D16.

- Picker: SegmentedControl `size="small"`, full width, `margin-block-end: var(--able-space-sm)`.
- Comparison table: match Table's look instead of a bespoke one.
  - `font: var(--able-text-footnote)`; headers in `secondary-label` at
    `--able-text-headline-weight`.
  - Cell `padding: var(--able-space-xs) var(--able-space-sm)` (Table's row inset at
    footnote size). The first column's inline-start padding is 0, so text sits on the
    inset.
  - Separators: hairline `separator` (was `stroke-regular`).
  - The first column (row labels) is `secondary-label`, **not** bold.
  - Changed values (`td[data-different]`): `--able-text-headline-weight` in `label`;
    unchanged values in `secondary-label`. This replaces "bold everything that
    differs" with a contrast step.
  - Current option column: `background: var(--able-color-agent-subtle)` in friendly
    kits; an `agent-edge` hairline frame (current behaviour, at `stroke-hairline`) in
    technical kits (structure mix). Radius on the column's top and bottom cells:
    `--able-radius-small`. Borders are already reserved as transparent; only their
    colour changes, so geometry is identical.
- The footnote list of options under the table ("Gdańsk · Arrives 14 Nov…") repeats
  the table. When the table is shown, render the list `able-visually-hidden`; when
  the transposed narrow form is shown, also hide it. Keep it in the DOM. See the open
  questions if it is the only place a note like "Suggested" appears; if so, move
  "Suggested" into the picker segment as a footnote second line.
- Apply/Adjust/Dismiss: the sticky action row (§3.8).

### 3.13 AgentTarget, AgentBadge, tether (`target/AgentTarget.css`)

Fixes D18 and D19. Behaviour, reserved gaps and the stability gate stay as they are.

- **Concentric outline:** `.able-AgentTarget` and its `::before`/`::after` edge:
  `border-radius: calc((1 - var(--able-agent-structure)) * (var(--able-radius-control) + var(--able-_gap)))`.
  The outline then follows the field's corner at a constant distance, as a focus ring
  does. It is already drawn with `outline-offset: calc(var(--able-_gap) - var(--able-_weight))`.
- The label inside the edge keeps its position. It must not move (stability).
  Instead, the **edge** grows outward by the same `--able-_gap` on the inline sides,
  so the label no longer touches it. This is a change to `outline-offset` only, which
  is paint.
- Badge (`.able-AgentBadge`): caption is fine here because it sits in the outline gap
  (an exception to §2.6, outside the pane). Its glyph is 1em in `agent-text`, and the
  gap between glyph and word is `space-xxs`. It sits on the label's baseline:
  `align-self: baseline` within the reserved slot.
- Tether (`.able-AgentTether`): it is a Popover, so it uses Popover's surface tokens.
  - `padding: var(--able-space-sm) var(--able-space-md)`; `gap: var(--able-space-xs)`.
  - Title row: glyph `1em` and title in callout at `headline-weight`.
  - The diff is body.
  - Actions: **Approve is `solid accent` `size="small"`**, the same as the dock
    (D19). Skip is `ghost`, and the more menu is an icon ghost at the end, with its
    trailing glyph on the padding edge. Approve has no fixed or stretched width.
- Grid cell marks: unchanged.

### 3.14 AgentLauncher (`launcher/AgentLauncher.css`)

- The spinner and the status word are both `agent-text` (D10). Spinner `1em`.
- The status word is footnote, `secondary-label` when idle, and `agent-text` when
  working or needing the person. The reserved `--able-_status-width` is unchanged.
- The count badge ("3") in technical kits: use the Badge component's look
  (`radius-toggle`, `fill-track` background), not a bespoke square.

### 3.15 AgentSources and citations (`sources/AgentSources.css`)

- Rows: `padding-block: var(--able-space-xs)`; the separator is a hairline between
  rows only (`li + li`), not above the first row.
- Index number: footnote, `tertiary-label`, tabular, in the glyph column (§2.2), so
  source titles line up with call titles.
- Citation chip: `padding-inline: var(--able-space-xxs)`, `radius-toggle`, footnote,
  `agent-text` on `agent-subtle`.

### 3.16 MachineHandoff (`machine/MachineHandoff.css`)

- Heading: dock heading.
- The readout diff keeps `--able-text-readout`; `gap: var(--able-space-md)` between
  the readout and the actions.
- "Open on screen" is `outline` regular (a machine control, not small).

### 3.17 AgentDiff (`diff/AgentDiff.css`)

- `gap: var(--able-space-xxs) var(--able-space-xs)` (was `xs sm`). With the arrow's
  own `margin-inline: space-xs` removed, the arrow and values are evenly spaced.
- The arrow is `0.875em` in `tertiary-label`; `vertical-align: -0.1em` (optical
  centre on the x-height, not `middle`).
- Deleted values: `tertiary-label` with `text-decoration-thickness: from-font`.
  Inserted values: `headline-weight`. Unchanged.
- Labelled diffs ("Warehouse Rotterdam → Gdańsk"): the label is `secondary-label`,
  with no weight change.

---

## 4. Remove

- The sparkle in agent message bylines (§3.4). The sparkle stays in the pane title,
  launcher, badge (outside the pane) and tether title.
- The "Notice" byline (§3.4).
- `color` on `.able-AgentCall[data-state=…]` roots (§3.6).
- The `strong-border` top rule on the request in friendly kits (§3.8).
- The `border-inline-start`-only edge on non-docked panes (§3.1).
- The text "●" in the session bar (§3.2).
- The `max-block-size: 28%` scroll box on the session bar (§3.2).
- `margin-inline: var(--able-space-xs)` on `.able-AgentDiff-arrow` (§3.17).
- `padding: var(--able-space-xxs)` inline on call disclosure triggers (§3.6).
- `padding: var(--able-space-xs)` (all sides) on group rows, replaced in §3.7.
- Bold row labels in the preview table, and `stroke-regular` table rules (§3.12).
- The duplicate option footnote list under the preview table, visually (§3.12).
- `--able-text-caption` inside the pane (the badge outside the pane keeps it).

---

## 5. Motion

All motion keeps the current rules: durations come from `--able-duration-*` and
easing from `--able-ease-*`. Distance scales with `--able-expression`, which is 0 in
machine kits and under reduced motion. Only `transform` and `opacity` are animated.

- **Request in:** `translate: 0 calc(var(--able-motion-distance) * 0.5 * var(--able-expression))`
  to 0, and opacity `calc(1 - var(--able-expression))` to 1, over
  `--able-duration-medium` with `--able-ease-emphasis`. The shadow fades in with the
  opacity. Half the current distance: the request is anchored to the status line, so
  a short rise reads as "from the composer".
- **Request out:** opacity only, `--able-duration-short`, `--able-ease-in`. No
  translate: a request that is resolved should not look as if it dropped.
- **Request to request** (the next of "1 more"): cross-fade the content inside the
  same surface over `--able-duration-short`. Do not replay the rise.
- **Call glyph change** (spinner to check): cross-fade over `--able-duration-short`.
  The glyph box is fixed, so nothing moves.
- **Status word:** keep TextMorph.
- **Thread "latest" button:** opacity and `scale: calc(1 - 0.04 * var(--able-expression))`
  to 1, over `--able-duration-short`.
- **Target edge:** unchanged (`able-AgentTarget` keyframes). The concentric radius
  makes the existing `outline-offset` settle look like a focus ring settling.
- **Pane arrive** (concierge): unchanged, with `scale: calc(1 - 0.02 * var(--able-expression))`
  added beside the translate so it matches Popover's `able-float-in` family.
- Nothing animates `outline-offset`, `padding` or `inset` that the stability gate
  measures.

---

## 6. Risks to the layout-stability gate

The gate (`tools/layout-shift`) compares border boxes between states. Every
reservation stays reserved; only its paint changes. Specific risks:

1. **Glyph column width (§2.2).** Moving the dock symbol from 1.5em to 1.25em changes
   the status line's internal layout once, in every state at the same time. The
   line's block-size is unchanged. Rebaseline the gate's reference **once**; then no
   state may differ from another. Do not mix 1.25em and 1.5em between states.
2. **Spinner 1.2em to 1em.** It must be the same in every state of a slot. The symbol
   box is fixed at `--able-_glyph`, so a glyph swap can never resize it. Verify with
   the `states` story.
3. **Full-density call markup wrapper (§3.6).** This is a static change. The
   compact/full choice is a prop, not a state, so the gate is unaffected, but
   rebaseline both densities.
4. **Colouring only the result word (§3.6).** Adding a `<span data-result>` must not
   change line breaking: no padding, no font change. Colour only.
5. **Request sticky actions (§3.8).** `position: sticky` does not change the border
   box of the row or the request. The request's height is unchanged. The thread's
   `--able-_request` end padding is still measured from the request's box. Check
   that the `ResizeObserver` that feeds `--able-_request` is on the request, not on
   the action row.
6. **Request corner radius and shadow (§3.8).** Paint only. `overflow: clip` on the
   pane (§3.1) must not clip the request's upward shadow: the shadow falls on the
   thread, inside the pane.
7. **User bubble moving to `fit-content` (§3.4).** This changes message geometry in
   friendly kits, but statically. A message never changes role or state. Rebaseline
   once. The streaming caret lives in agent messages only.
8. **Session bar to one row (§3.2).** It changes the bar's height once, statically.
   State changes (connected → paused → waiting) must not change the bar's height.
   The state word already morphs in a reserved width (TextMorph); keep it, and give
   the actions a reserved slot sized for the widest set (Pause/Resume plus
   Disconnect).
9. **Preview column fill (§3.12).** The current column moves between options. The
   borders it used are already reserved as transparent; the fill is a `background`.
   Both are allowed mechanisms. Keep `border-inline` at the same width on every cell.
10. **Target edge offset (§3.13).** Change `outline-offset` and `border-radius` only.
    Never add padding to `.able-AgentTarget`, or the field moves when a target is
    marked.
11. **Hidden option list (§3.12).** Use `able-visually-hidden` (clip), not
    `display: none`. Its box then stays out of layout in every option, consistently.

After implementation, run the gate on all `AgentTarget`, `AgentDock`, `AgentCall`,
`AgentPane` and journey stories in the six kits, plus high contrast.

---

## 7. Acceptance

A reviewer checks, for each of technical/product, friendly/product, friendly/machine,
technical/machine and friendly/marketing (concierge), in light, dark and high
contrast:

1. All text in the pane starts at one x (§2.1). Glyph-led rows start their glyph at
   that x and their text at x + hang.
2. The trailing glyphs (close, chevrons, Skip, Undo, Send) end at one x.
3. No surface inside the pane has a border except the request in technical and flat
   kits, and fields and buttons.
4. Only four type roles appear inside the pane (§2.6).
5. Spinners and agent glyphs are one hue.
6. The request's decision is visible without scrolling in every request story.
7. The layout-shift gate passes after one rebaseline commit (§6).

---

## 8. Open questions for the owner

1. **Composer as one box.** Apple-level polish usually puts the foot controls
   (attach, mode, send) inside the field's box, so the composer is one rounded
   container. That is a larger markup change, and it moves the field's border box. It
   is static (not per state), so the gate allows it, but it changes the composer's
   anatomy in AGENTIC.md §4.5. Rule now, or keep it for a later pass?
2. **Action order in the request.** Dialog puts actions at the trailing end with the
   primary last. The request puts Approve first, at the start. Matching Dialog changes
   focus order and the spec. Keep the request's order (the ruling assumes yes)?
3. **Reason for denying.** The optional reason field takes as much room as the change
   it is about. Show it only after the person presses Deny? That is a behaviour
   change (a second step), so it is not ruled here.
4. **"1 more after this" in the heading** (§3.8). This moves the node into the sticky
   heading. It is fine for screen readers if it stays inside the labelled region, but
   it is a markup move in `AgentDock.tsx`. OK?
5. **User byline.** With the byline outside the bubble, should friendly kits hide
   "You" visually and show only the time? The bubble's side and fill already say who
   wrote it.
6. **New token `--able-shadow-raised-up`** (§3.8). It is needed for an overlay that
   rises from below. Add it to the public token set, or keep it private
   (`--able-_shadow-raised-up`) inside the agent CSS?
7. **Preview footnote list** (§3.12). Is it ever the only place where an option's
   note ("Suggested", an arrival date) appears? If yes, those notes should move into
   the picker segments before the list is hidden.

---

## 9. Reproducing the evidence

```sh
. ./env.sh
# Build Storybook first if .cache/showcase is stale.
for g in technical:product:light friendly:product:light friendly:product:dark \
         technical:product:dark friendly:machine:light; do
  l=${g%%:*}; r=${g#*:}; p=${r%%:*}; s=${r#*:}
  node tools/shoot.mjs --static .cache/showcase --out .cache/agent-design/$l-$p-$s \
    --globals "language:$l;purpose:$p;scheme:$s" --wait 4000 \
    agent-agentcall--states agent-agentcall--large-batch agent-agentdock--two-requests \
    agent-agentpane--default agent-agentthread--run-summary agent-agentpreview--three \
    agent-agentquestion--form agent-agenttarget--states agent-agentlauncher--working \
    agent-journeys-orders--replan-late-orders agent-journeys-orders--compare-plans \
    components-dialog--open components-popover--open
done
```

Chromium needs the sandbox disabled on macOS. Retake the same set after
implementation, and put before and after side by side in the PR.
