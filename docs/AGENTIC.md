# Agentic components

A component family for an in-application agent: an assistant that sits in a
pane beside the application's main working surface (the **console**), helps
the person do their work, and shows exactly what it suggests or changes *in
the console itself*, not only in its own pane.

This document is the design and the build plan. It sits beside
[`DESIGN_LANGUAGE.md`](DESIGN_LANGUAGE.md) (tokens and components),
[`PATTERNS.md`](PATTERNS.md) (archetypes, ladders) and
[`ACCESSIBILITY.md`](ACCESSIBILITY.md) (conformance), and follows all three.
Where they and this document seem to disagree, they win and this document is
wrong.

The family ships as `@able.online/design/agent` from
`packages/design/src/agent/`.

---

## 0. Principles

1. **The agent proposes; the app applies.** The agent never touches app
   state. Every change it wants is a typed `AgentChange` handed to the app's
   own `apply` function: the same path a person's edit takes, with the same
   validation, permissions, offline queue and audit. The library decides how a
   change is *shown and confirmed*; the app decides whether it is *allowed*.
2. **Show it where it lands.** Every change the agent proposes or makes is
   marked on the thing it changes, in the console, and the pane can always take
   you there and back.
3. **The person's hand wins.** Something the person is editing is never
   overwritten. Every change carries the value the agent saw; if that is no
   longer the value, the change becomes a conflict, not a write.
4. **Risk is declared by the app, not inferred by the agent.** Each action has
   a risk class. The purpose dial and the risk class together decide whether
   the agent may act directly, must propose, or may only explain.
5. **Confirm where the consequence is visible.** On a machine, a proposal is
   confirmed on the operator screen beside the live value, limits and
   interlocks, with the existing guarded controls. The pane never holds the
   button that moves metal.
6. **Never colour alone, never motion alone.** Suggested, applying, applied,
   conflicting and failed each have a distinct shape and word.
7. **Nothing new where something exists.** The family composes Button,
   TextMorph, Badge, Tag, Toast, Timeline, LiveRegion, Popover, Sheet,
   SplitPane, PaneLayout, Spinner, FileUpload, TextArea, Disclosure and the
   machine controls. New parts exist only where the system has no answer.

---

## 1. Interaction model

### 1.1 The loop

```
ask ──► agent works (streams text, runs steps) ──► proposes changes
                                                     │
              ┌──────────────────────────────────────┤
              ▼                                      ▼
   review in pane or on target            agent acts directly (allowed classes only)
   accept · edit · reject (each/all)                 │
              │                                      ▼
              ▼                               applied mark + Undo (Toast + activity)
   app applies (compare-and-set)                     │
              │                                      ▼
              └────────► applied mark + Undo ◄── person reviews or undoes
```

**Asking.** The composer at the foot of the pane. The person can see what the
agent can see (context chips: the current page, a filter, selected rows, an
attached file) and remove any of it before sending. Suggested prompts fill the
empty state and follow the page ("Re-plan the late Rotterdam orders").
CommandPalette gains an "Ask the assistant: *typed text*" result so the
assistant is reachable in three steps from anywhere.

**The agent proposing.** A proposal is a card in the thread: a one-line
finding, an optional reasoning disclosure, and a **change list**. Every change
in the list is simultaneously marked **suggested** on its target in the
console. Nothing in the console has changed yet.

**Reviewing.** Per change: **Accept**, **Edit**, **Reject**, **Show**. Per
proposal: **Accept all** / **Accept *n* selected**, **Reject all**. Review is
possible from either side:

- in the pane, on the change list;
- on the target, from its marker (a small button attached to the highlight)
  which opens a non-modal Popover with the diff, the reason and Accept /
  Reject / *Open in assistant*.

**Editing** a suggestion opens the target's own editor (InlineEdit, the form
field, the SetpointEditor) prefilled with the suggested value and focused. The
person's commit is the apply; the change is recorded as "accepted with edits"
(the agent is told the final value).

**Rejecting** clears the target's mark at once; the pane keeps the record
("Rejected") so the agent and the person can see it. Rejecting asks nothing;
an optional "Tell the assistant why" field appears after, never before.

**The agent acting directly** is allowed only for the risk classes and
purposes in 1.2. A direct action appears in the thread as an action step
("Filtered orders to *Late · Rotterdam*"), marks its target **applied**, and
for anything persisted shows a Toast with **Undo** (feedback ladder: a toast
confirms something already done and always offers Undo when there is one).

**Undo.** Every applied change, direct or accepted, gets an entry in the
session's **activity** (a Timeline in the pane's menu, and inline under the
proposal) with **Undo**, and a batch gets **Undo all**. Undo is itself
compare-and-set: if the person has changed the value since, the entry says
"You changed this after the assistant did" and offers no silent revert.
Undo has no time limit (WCAG 2.2.1); the Toast carrying it is persistent
because it has an action (`ToastQueue` already removes the timeout). Machine
changes have no undo: "Revert to 72 °C" is a new proposal with the same
confirmation.

### 1.2 Risk classes and the trust ladder

The app declares one risk class per action it exposes to the agent:

| Class | Meaning | Examples |
| --- | --- | --- |
| `view` | Changes what is shown, not data | Navigate, filter, sort, scroll, highlight, open a tab |
| `draft` | Writes into an unsaved draft the person will submit | Fill a form, prepare a reply, stage a filter set |
| `reversible` | Persists, and can be undone | Change a promised date, reassign, retag, rename |
| `consequential` | Persists; costly but recoverable, or reaches someone else | Cancel an order, send to a customer, bulk-close |
| `irreversible` | Cannot be undone | Delete permanently, pay, publish to a carrier |
| `physical` | Moves equipment or process | Setpoint, mode, start, stop, open a door |

The ladder, by purpose. "Direct" means the agent may act and the target is
marked applied with Undo; "Propose" means it must wait for the person.

| Class | Marketing | Product | Machine |
| --- | --- | --- | --- |
| `view` | Direct | Direct | **Offer only.** The agent shows a "Go to TIC-204" button; it never changes screen, level or soft-key page by itself |
| `draft` | Direct, marked until reviewed | Direct, marked until reviewed | Propose |
| `reversible` | Direct with Undo (rare: a billing toggle) | **Propose** by default; *Direct with Undo* for one record when the app sets `policy.reversible = 'direct'` | n/a (everything that persists is at least `physical` or goes through Propose) |
| `consequential` | Never; hand off to the page's own CTA | Propose, then a confirm that names the object and consequence (AlertDialog wording, 3.3.4) | Propose |
| `irreversible` | Never | Propose; the person performs the final step themselves (type-to-confirm), the agent cannot press it | Never |
| `physical` | n/a | n/a | **Propose, then confirm on the operator screen** with HoldToConfirm or ArmedAction as the screen already requires; before and after with units, limits and interlocks; never auto-apply; never the default focus |

Rules that hold on every rung:

- A batch takes the rung of its riskiest change.
- Policy can lower a rung (make something stricter) per app, per action or per
  user; it can never raise `physical`, `irreversible` or `consequential`
  above Propose. The provider enforces this, not the stories.
- The agent never acknowledges or shelves an alarm, never changes mode, and
  never acts during an active high-priority alarm on a machine except to
  explain. Proposals that arrive while the line is offline or a value is stale
  are shown as **out of date** and cannot be confirmed.
- A machine proposal is checked again at confirm time (the value the agent saw,
  interlocks, mode, quality). If anything moved, the review says what and asks
  again.

### 1.3 Working, streaming, interruption, cancel

The built-in store moves from `idle` to `thinking` and then `working` as
events arrive. A run can finish as `done`, `stopped` or `failed`. Outstanding
changes leave it `waiting` until the person decides. The separate `offline`
flag stops an active run and queues messages until reconnection. The status
display also accepts `offline` on externally supplied runs.

- **Agent status** (pane header) shows the state as a word and a kit spinner:
  "Reading 214 orders…" → "Checking stock in Rotterdam…" → "3 changes to
  review". Labels change with TextMorph inside a reserved width. The spinner
  follows `--able-spinner`; it is essential motion and moves in every kit.
- **Stop** is always visible while the agent works: the composer's Send button
  becomes Stop (same slot, TextMorph with `reserve`), and Escape in the
  composer stops the run. A second Escape follows the container (closes the
  Sheet).
- **What Stop leaves.** Text streamed so far stays, ending in a "Stopped"
  note. Completed steps keep their result. A step that was applying a batch
  either finishes atomically or rolls back: never half a batch. Proposals
  already made stay reviewable. Marks for changes that were never proposed are
  removed.
- **Typing while the agent works** is allowed. Enter queues the message
  ("Sends when the assistant finishes · Cancel"), shown as a pending user
  message; Stop then sends it at once.
- **Offline.** The composer stays usable; sending queues with "Sends when
  you're back online". Pending proposals stay visible but Accept is disabled
  with the reason, because apply would fail.
- **Failure.** A failed run ends in an error message (what happened, whether
  anything was changed, Retry). A failed apply marks the target **failed**
  with the app's own message, leaves the old value, and keeps Retry on the
  change.

### 1.4 When the person edits what the agent is changing

Every `AgentChange` carries `before` (the value the agent saw). Apply is
compare-and-set through the app's `read(target)`.

| Situation | Behaviour |
| --- | --- |
| Person starts editing a target that has a **pending suggestion** | The suggestion stays visible beside the editor. When the person commits, if their value differs from `before`, the change becomes **conflict**: "You changed this to 14 Jan. The suggestion was based on 12 Jan." Actions: *Keep mine* (rejects), *Use suggestion*, *Ask to revise*. |
| Agent wants to apply a direct `draft` change to a field that **has focus or unsaved typing** | It does not. The change waits as a suggestion on that field; other fields fill. The person's typing is never replaced. |
| Value changed underneath (another user, the process, a sync) before accept | Conflict, same card. On a machine: "Process value moved from 72 °C to 70 °C since this was suggested", and the proposal must be reviewed again. |
| Person changes a value **after** the agent applied it | The applied mark clears (the person has reviewed it by acting). Undo for that change is withdrawn with the reason. |
| Person undoes the agent's change by hand | Treated as rejection after the fact; the activity records it. |

The store also exposes `claim(target)` for app editors that want to say "I'm
editing this" explicitly (InlineEdit and SetpointEditor can call it when they
open; see 3.15).

---

## 2. The pane → console link

### 2.1 Targets

A **target** is anything in the console that a change can point at. It has a
stable, semantic id chosen by the app, built from a **scope** and a path:

```
orders/MP-58214/promised      a cell
orders/MP-58214               a row
orders/:column/promised       a column
order-form/address.postcode   a field
order/MP-58214/warehouse      a PropertyList row
line4/TIC-204/setpoint        a machine setpoint
line4/trend/outlet@08:17-08:19  a chart region
pricing/team                  a whole section
```

Ids are data, not DOM ids. A change is stored against its id whether or not
anything with that id is mounted.

### 2.2 The coordination API

Three layers, so any component can be a target without knowing about the agent:

1. **`AgentProvider`** holds the store (runs, messages, changes and their
   states), the **registry** of mounted targets and **scopes**, the policy, and
   the adapter to the agent. One per app, around both pane and console.

2. **`<AgentTarget id label>`** wraps anything. It renders one element
   (`div` by default, `as` to change it, or `asChild`-style `render` for a
   component that must own its root), registers the node, and draws the
   marking. **`useAgentTarget(id, { label })`** is the hook form for a
   component that spreads props onto its own element (a grid row, a
   PropertyList row):

   ```tsx
   const target = useAgentTarget(`orders/${order.id}`, { label: `Order ${order.id}` });
   <Row {...target.props} />   // ref, data-agent-target, data-agent-state, aria-describedby
   target.state                // 'idle' | 'suggested' | 'applying' | 'applied' | 'conflict' | 'failed' | 'rejected'
   target.change               // the AgentChange, for an inline diff
   ```

3. **`data-agent-target` / `data-agent-state`** attributes are the lowest
   layer. The family stylesheet styles `[data-agent-state]` anywhere, so plain
   HTML, Tailwind or a third-party grid can be marked by setting two
   attributes; registration then happens with `registerAgentTarget(id, node)`.

**`AgentScope`** (`<AgentScope id="orders" reveal={…}>` or
`useAgentScope('orders', { reveal })`) owns a region that can contain targets
that are not mounted: a virtualised list, a paginated table, a collapsed
section, another tab, another route. Its `reveal(targetId)` makes the target
mountable and returns the outcome:

```ts
type RevealResult =
  | { status: 'shown'; node: HTMLElement }
  | { status: 'hidden'; reason: string; unhide: () => void } // "Hidden by the Status filter" · Show anyway
  | { status: 'gone'; reason: string };                         // "MP-58214 was deleted"
```

The app applies through **`useAgentActions(scope, { read, apply, undo })`**:
`read(id)` returns the current value for compare-and-set and for the diff;
`apply(change)` and `undo(change)` return promises that reject with an
`Error` whose message is shown on the change.

### 2.3 Under a virtualised DataGrid

`DataGrid` virtualises any page over 200 rows (React Aria `Virtualizer`), and
also paginates, sorts and filters. The registry treats mounting as a cache,
never as truth:

- **State lives in the store, keyed by id.** A row that scrolls out unmounts
  and unregisters its node; the change and its state stay. When the row
  remounts, `useAgentTarget` reads the state and the mark is back on the first
  paint. Nothing flickers because the marking is CSS on attributes present at
  render.
- **Counting what is out of view.** The scope knows every target id it owns
  from the store. `AgentOffscreenHint` (rendered by the scope at its top and
  bottom edges, inside the scroll region) says "2 suggestions above ↑" /
  "1 below ↓" from the ids that are in the store but whose nodes are absent or
  outside the scrollport (an IntersectionObserver on mounted nodes, plus "not
  mounted" for the rest). Pressing it reveals the nearest one.
- **Reveal.** `Show` calls the scope's `reveal`. For DataGrid this needs a
  generic imperative handle (see 7.2): find the row's index in the
  sorted-and-filtered rows; if absent, return `hidden` with the filter that
  hides it; if on another page, change page; then scroll the virtualiser to
  the index (`block: 'center'`), wait for the row to register (a promise on
  the registry, resolved on registration, rejected after 1 s), then focus.
- **Sorting** may move a target; that is fine, ids are stable.
- **Columns** hidden by the person's view state reveal as `hidden` ("The
  Promised column is hidden · Show column").
- **Narrow layout.** Below the grid's narrow breakpoint rows become a list;
  row and cell targets resolve to the list item and the labelled value inside
  it. The same ids work.

The same contract covers the workspace's own `Collection` (a paginated
`Table`, routed by query string): its reveal sets the page or clears a filter
through the router.

### 2.4 Target states and how each is marked

| State | Meaning | Technical kits | Friendly kits | Marker (glyph + word) |
| --- | --- | --- | --- | --- |
| `suggested` | Proposed, nothing changed yet | Four corner brackets in `agent-edge`, hairline hatch fill | 2 px outline in `agent-edge` following the target's radius, `agent-subtle` tint, soft outer glow | ✦ "Suggested" |
| `applying` | Apply in flight | Brackets, hatch, marker spinner | Outline, tint, marker spinner (glow breathes at expression > 0) | spinner "Applying" |
| `applied` | Changed by the agent, not yet reviewed | Solid inline-start bar (strong stroke) in `agent-edge`, no fill | Inline-start bar, faint tint | ✦✓ "By assistant" + Undo in the marker popover |
| `conflict` | Base value moved | Brackets dashed in `warning-text` | Outline dashed in `warning-text` | ⚠ "Changed since" |
| `failed` | Apply failed | Brackets in `danger-edge`/`danger-text` | Outline in `danger-text` | ⚠ "Not applied" |
| `rejected` | Person rejected | Mark removed immediately | Mark removed immediately | none (recorded in the pane only) |
| `located` | Transient: just reached by Show, or pointed at from the pane | Brackets step out by `--able-space-xxs` and thicken | Outline thickens, glow strengthens | unchanged |

`located` lasts while the target holds focus or the pointer rests on the
matching change in the pane, then returns to the underlying state. It is never
timed.

Every state differs in **shape** (brackets / bar / dashed), **glyph** and
**word**, not only colour. All marking is drawn with `outline`, inset
`box-shadow`, `background-image` and pseudo-elements, so **marking never
changes the target's box** (layout stability). The marker sits in the
target's inline-end top corner, outside the content box (in the outline gap),
and never covers text; inside dense containers (grid cells, readouts) the
marker becomes the inline-start bar's glyph and its words move to the
accessible description.

### 2.5 Rendering on existing components

For a grid, call `const { targetAttributes } = useAgent()` in the component.
Pass `rowProps={row => targetAttributes("orders/" + row.id)}` to `DataGrid`.
The callback can be inline. It runs without hooks on mounted rows and supplies
the ref and mark in both table and list layouts. A selected row keeps its
selection outline around the mark. For a memoised grid, include the helper in
the callback dependencies so a changed mark reaches an already mounted row.

```tsx
const { targetAttributes } = useAgent();
const rowProps = useCallback(
  (row: Order) => targetAttributes("orders/" + row.id),
  [targetAttributes],
);
```

| Target | How it is wrapped | Marking | Diff |
| --- | --- | --- | --- |
| **TextField, NumberField, Select, ComboBox, DateField** | `<AgentTarget id="order-form/address.postcode">` around the field | Around the whole field (label, control, help). Brackets/outline at the field's outer edge; marker at the label line's end | A line under the control, before the help/error slot, growing on the block axis only: "~~BS1 4D~~ → BS1 4DJ · Accept · Reject". The control keeps the current value until accepted. For `draft` fills the control already holds the new value and the line reads "Filled from *PO-2291.pdf* · Looks right · Undo" |
| **InlineEdit** | `<AgentTarget>` around it | Around the value's box | Suggested value after the current one, same line, wrapping on the block axis only; Edit opens with the suggestion prefilled |
| **PropertyList row** | `useAgentTarget` on the row (`items[].rowProps`, see 7.2) | The `dt`+`dd` row; bar at inline start of the row | In the value: `<del>` old, `<ins>` new; in `actionPlacement="end"` the marker takes the action slot's leading position |
| **DataGrid cell** | Column `render` returns `<AgentTarget as="span" id="orders/MP-58214/promised">` (no grid change needed) | Inline-start bar inside the cell, hatch/tint fill | Same line: new value, then old struck in `tertiary-label`; the old part elides first when narrow. Row height never changes. Full diff in the marker popover and the pane |
| **DataGrid row** | `rowProps={row => targetAttributes("orders/" + row.id)}` (3.16) | Brackets/outline around the row (inset so the sticky first column is covered) | Per-cell diffs inside it |
| **DataGrid column** | Header `render` wraps the header; the column's cells read the column state | Brackets around the header; hatch on the column's cells | The pane lists the column change ("Hide *Owner*", "Sort by *Promised*") |
| **Table (workspace Collection)** | Same as DataGrid via `render`, rows via `Row` props | Same | Same |
| **Machine SetpointEditor** | `<AgentTarget id="line4/TIC-204/setpoint">` around the editor; Readout beside it is not marked | Brackets in all machine kits (structure wins over language in machine: an operator must read "proposed" at a distance). No glow | `72 °C → 66 °C` in readout type, delta "6 °C lower", limit position "High alarm 68 °C", see 3.12 |
| **Machine tag** (EquipmentTile, Readout, AlarmList row) | `<AgentTarget>` around it | Brackets only; never a fill (fills are reserved for live state) | None: tags are explained, not changed |
| **Chart region** (Charts, TrendChart) | `<AgentTarget id="line4/trend/outlet@…" region={{ from, to }}>` inside the chart's plot area as an overlay band | A bracketed band (technical) or tinted band with rounded ends (friendly) over the time range, labelled at its top edge ("Rising since 08:17") | None. The band names the evidence; the chart's table gets a matching row marker |
| **Whole section** (Surface, FormSection, marketing Section) | `<AgentTarget as="section">` | Brackets/outline at the section's edge; marker beside its heading | None |
| **Locker / map item (kiosk)** | `<AgentTarget>` around the tile | Friendly outline + glow; static at expression 0 | None |

Fields and grids give the target a focusable element: Show focuses the input,
the grid cell (through the grid's focus), or the editor's input. A
non-interactive target (section, chart band, tag) gets `tabIndex={-1}` on the
`AgentTarget` element and is focused there, with `scroll-margin` from
`--able-space-group` so it is not obscured by sticky chrome (2.4.11).

### 2.6 Inline diff

`AgentDiff` renders a change's `before` and `after`:

```
technical   72 °C → 66 °C          friendly   72 °C → 66 °C
            ‾‾‾‾‾ (struck, tertiary)            (struck, tertiary)
```

- `<del>` holds the old value (strikethrough in `tertiary-label`, which still
  meets 4.5:1), `<ins>` the new (`label`, weight +1 step, no underline).
  Between them a direction arrow that flips in RTL (`arrow-right` mirrored by
  logical transform).
- Screen readers do not announce `del`/`ins` reliably, so each half carries a
  visually hidden prefix from the catalogue: en "Current 72 °C, suggested
  66 °C"; de "Aktuell 72 °C, vorgeschlagen 66 °C". For `applied`: "Was 72 °C,
  now 66 °C" / "Vorher 72 °C, jetzt 66 °C".
- Values are formatted by the caller (`display`) or by `Intl.NumberFormat` /
  `machineNumbers(locale)` from `value`, `unit` and `precision`, so German gets
  "64,5 °C". Units are secondary type, never dropped.
- Optional `delta` ("6 °C lower" / "6 °C niedriger") and `limits` (machine).
- Long text values (an address, a note) diff by word, with the shared run kept
  plain (reusing `sharedRun` from TextMorph for short values; a word diff for
  longer ones), capped at three lines with "Show full change".
- Strikethrough is never the only cue: order, the hidden prefix and the arrow
  carry it in forced colours and to readers.

### 2.7 Moving between the two

**Pane → console.**

- Every change row has **Show** (`locate` icon + "Show"). It reveals the target
  through its scope, scrolls it into view (`block: 'center'`, instant at
  expression 0 and under reduced motion), focuses it, and marks it `located`.
  Focus landing on the target reads its name, value and description (2.4).
  If the pane is a modal Sheet (narrow screens), Show first collapses the
  Sheet to its peek height (3.1), so the console is not inert.
- **Pointing**: while the pointer rests on a change row or focus is on it,
  its target (if visible) is marked `located`, without moving anything.
  Off-screen targets light the matching `AgentOffscreenHint` instead.
- Reveal outcomes other than `shown` are shown in the row: "Hidden by the
  *Status* filter · Show anyway", "On page 3", "MP-58214 was deleted".

**Console → pane.**

- The target's **marker** is a real button (24 px hit target minimum, 48 px
  in machine kits) placed after the target in DOM order. It opens a non-modal
  Popover with the diff, reason and Accept / Reject / **Open in assistant**,
  which focuses the change row in the pane.
- In grid cells, where an extra button would break the grid's keyboard model,
  the marker is not a tab stop; **Shift+F10 / the context menu** on the cell
  offers the same actions (DataGrid already uses Shift+F10 for menus), and
  the description says so.
- **Back**: `Mod+.` from a focused target goes to its change row; from
  anywhere else in the console it goes to the composer; from the pane it
  returns to the last focused console element. The pane is a React Aria
  landmark (`complementary`), so **F6 / Shift+F6** cycles to and from it and
  restores the last focused element inside it: Show → look → F6 is a round
  trip with no configuration.
- After Accept or Reject from the marker Popover, focus returns to the target;
  after Accept or Reject in the pane, focus moves to the next undecided change
  row, or to the proposal's summary when none is left (never lost to `body`).

---

## 3. Component inventory

All components follow the anatomy rules: root `able-Agent<Name>`, parts
`able-Agent<Name>-<part>`, data attributes for variants and states,
`@layer able.components`, logical properties, a forced-colours block, motion
tokens, `strings` for every word via `defineMessages`. Interactive parts are
React Aria. "Kits" below names only what changes; everything else follows the
tokens.

### 3.1 `AgentPane`

**Purpose.** The assistant's home beside the console.
**Anatomy.** Header (agent name, `AgentStatus`, menu: New conversation,
Activity, Close) · `AgentThread` · `AgentComposer`. A `complementary`
landmark named by the agent's name ("Assistant").
**Placement** (`placement` prop):

- `dock` (default ≥ 45 rem): the pane is the secondary side of a `SplitPane`
  (`collapsible`, `storageKey`, presets one third / half), or a pane in
  `PaneLayout` (`panes.assistant`). The pane does not own layout; it fills
  what it is given and sets `scrollbar-gutter: stable` on the thread.
- `sheet` (< 45 rem, or chosen): a `Sheet edge="end"` (`bottom` on phones)
  opened by the launcher. Because a modal Sheet makes the console inert,
  the sheet has a **peek** state (header + status + one line, non-modal, at
  the block-end edge) that Show and "Back to console" use; the full sheet is
  modal again when reopened.
- `concierge` (marketing): a launcher button at the block-end, inline-end
  corner opening a non-modal panel (Popover-sized at ≥ 30 rem, Sheet below).
- `region` (machine): a fixed region in the operator screen's detail area,
  opened by an **Assist** soft key; never overlays the process view or the
  status bar; never opens by itself.

**States.** Empty (greeting, what it can do here, suggested prompts) ·
conversation · working · waiting for you · offline (banner in the pane:
"You're offline. Messages send when you reconnect.") · error · **no
permission** ("The assistant can't see Billing. Ask an admin to turn on
access.") · disabled by policy (machine: "Assist is unavailable while the line
is in manual").
**Props.**
```ts
interface AgentPaneProps {
  label?: string;                      // "Assistant"
  placement?: 'dock' | 'sheet' | 'concierge' | 'region';
  isOpen?: boolean; defaultOpen?: boolean; onOpenChange?(open: boolean): void;
  prompts?: readonly SuggestedPrompt[];
  emptyState?: ReactNode;
  shortcut?: boolean | { key?: string }; // Mod+. ; ignored in machine kits
  strings?: Strings<'agentPane'>;
}
```
**Keyboard.** F6 in/out (landmark); `Mod+.` toggles focus pane ↔ console when
`shortcut` is on; Escape in a Sheet closes it (after Stop, 1.3). Opening moves
focus to the composer; closing returns it to the launcher.
**Screen reader.** Landmark named "Assistant"; opening announces nothing
extra (focus lands in a labelled composer).
**Kits.** Technical: hairline separator, square, mono overline for step names.
Friendly: rounded inner surface, `--able-surface-raised`. Marketing:
concierge with spring enter at expression 1. Product: dock. Machine: region,
48 px targets, no shortcuts, no motion beyond the spinner.

### 3.2 `AgentThread`

**Purpose.** The conversation, oldest first, scrolled to the end.
**Anatomy.** A labelled `section` ("Conversation") containing one `article`
per message; a "Jump to latest" button appears (reserved slot) when the
person has scrolled up while new content arrives; the thread never yanks
scroll while the person is reading.
**Keyboard.** Tab moves through the interactive parts of messages (Show,
Accept, citations). No roving focus: messages are documents, not options.
**Screen reader.** Not a live region (see 5.1). Each `article` is labelled
"Assistant, 10:24" / "You, 10:23" and has `aria-busy` while streaming.
**Kits.** Density follows purpose; machine shows at most the last exchange
plus proposals, with history behind "Earlier".

### 3.3 `AgentMessage`

**Roles.** `user` (inline-end aligned bubble in friendly, plain block with a
"You" overline in technical) · `agent` (full-width prose with the agent glyph)
· `step` (an action the agent took or is taking, compact, see 3.8) · `notice`
(system: "Conversation started on Orders") · `error` (danger glyph, what
happened, whether anything changed, Retry).

The built-in store emits `user`, `agent` and `notice` messages. The thread
renders `run.steps` and `run.error` with the agent reply, which keeps partial
text and receives `status: 'failed'` on an error. The `step` and `error`
roles support standalone messages supplied by the host.

**Anatomy.** Overline (who, time) · body (`StreamingText`, or children) ·
attachments · sources (3.13) · actions (Copy, Retry, feedback thumbs optional).
**States.** streaming · complete · stopped ("Stopped") · failed · queued (user
message waiting to send: "Sends when the assistant finishes · Cancel").
**Props.** `{ role, author?, time, dateTime, status?, children | text, sources?, actions? }`.
**Kits.** Friendly user messages use `accent-subtle` bubbles with
`--able-radius-large`; technical uses no bubbles, a 2 px inline-start rule in
`separator` for user turns. The agent never gets a bubble: its text is
content.

### 3.4 `StreamingText`

**Purpose.** Text arriving in pieces.
**Behaviour.** Accepts `text` that grows; renders a safe Markdown subset
(paragraphs, lists, emphasis, inline code, code blocks via CodeBlock styling,
links; no raw HTML, no images). Appends without re-rendering finished
paragraphs. A caret (a block in technical, a soft bar in friendly) shows at the
end while streaming; it does not blink (2.2.2), it simply sits at the end.
**Motion.** Expression 0: text appears as it arrives. 0.5: each new word fades
in over `--able-duration-short`. 1: words fade and rise by
`calc(var(--able-motion-distance) * 0.15)`. Reduced motion: as 0.
**Screen reader.** See 5.1: completed paragraphs are announced; tokens never.
**Props.** `{ text: string; isStreaming: boolean; onComplete?(): void }`.

### 3.5 `AgentComposer`

**Purpose.** Ask, attach, and see what the agent can see.
**Anatomy.** Context chips (a `TagGroup` labelled "The assistant can see",
each removable: "Orders · Late · Rotterdam", "3 selected rows", "PO-2291.pdf")
· `TextArea` (auto-grows to 6 lines, then scrolls) · attach (`FileUpload`
trigger, `attach` icon) · Send/Stop (one slot, TextMorph `reserve`).
**States.** Empty (Send disabled with no tooltip dependency: the label says
"Send") · typing · working (Stop) · queued · uploading (chip shows progress
with ProgressCircle) · upload failed (chip in danger with Retry/Remove) ·
offline · disabled by policy.
**Keyboard.** Enter sends, Shift+Enter new line; Escape stops while working;
Backspace at the start of an empty field focuses the last chip (TagGroup
keys take over); Up in an empty field recalls the last message for editing.
**Screen reader.** The field is labelled "Message the assistant"; the chips
group is its `aria-describedby` summary ("Can see: Orders filtered by Late
and Rotterdam, 3 selected rows").
**Props.** `{ context?: AgentContextItem[]; onContextChange?; accept?: string; placeholder?; strings? }`.
**Kits.** Machine: no attachments, no free typing by default
(`input="prompts"`): operators choose from suggested questions and a
NumericKeypad-free text field is offered only when a keyboard is present.

### 3.6 `ProposalCard`

**Purpose.** One proposal: what the agent wants to change and why.
**Anatomy.** Header: agent glyph, finding ("3 late Rotterdam orders can ship
from Gdańsk by Friday"), risk Badge when above `reversible` ("Sends to
customer") · reasoning (`Disclosure`, closed by default in product, open in
machine) · `ChangeList` · footer actions: **Accept *n*** (solid accent, the
pane's one primary), **Reject all** (ghost), **Review** (opens 3.7 for batches
> 8) · outcome line after decision ("2 applied · 1 rejected · Undo").
**States.** pending · partly decided · applying (actions disabled, status on
the button: "Applying 2 changes…") · applied · rejected · stale ("Out of date:
MP-58217 changed since") · failed (per change) · expired (machine: line state
changed).
**Keyboard.** Tab order: finding → reasoning → change rows → footer. Accept
uses the count in its name ("Accept 2 changes").
**Screen reader.** `role="group"` named by the finding; outcome line is a
`useLiveRegion` status inside the card.
**Props.**
```ts
interface ProposalCardProps {
  proposal: AgentProposal;           // { id, finding, reason?, changes, risk }
  onDecide?(decisions: AgentDecisions, confirmed: boolean, edited?: AgentValue): void; // default: the store
  onEdit?(change: AgentChange): Promise<AgentValue | undefined>; // consequential edits go through the dialog
  confirm?: 'auto' | 'dialog';       // auto = by risk class; consequential always confirms
  consequence?: string;              // default: the action declaration's consequence
  onOpenAction?(change: AgentChange): void; // irreversible: the app's own flow, then resolve(id, 'done-by-person')
  groupBy?(change: AgentChange): string;
  renderFeedback?(record: ChangeRecord): ReactNode;
}
```
Accept *n* and Undo all check the whole set with `canAccept(ids)` and
`canUndo(ids)`. When the set is refused (for example, a scope with no
`applyBatch`), the card shows the reason and offers each change on its own.
A superseded change shows why and has no decision controls.
**Consequential** proposals: Accept opens an `AlertDialog` naming the objects
and the consequence ("Send revised dates to 3 customers? They'll get an email
from Quayside.") with Cancel focused (3.3.4). **Irreversible**: the card
offers "Open *Delete order*" which takes the person to the app's own
type-to-confirm; the agent cannot complete it.
**Kits.** Machine uses `MachineProposal` (3.12) instead.

### 3.7 `ChangeList`

**Purpose.** The list of changes in a proposal, and the review surface for
large batches.
**Anatomy.** A `GridList`-style list (React Aria `GridList`, `selectionMode=
"multiple"` with leading checkboxes meaning *accept*), each row: target label
("Promised · MP-58214"), `AgentDiff`, reason (one line), state glyph+word,
Show, Edit, Reject. Above 8 rows: group by scope or object, with "Select all
in Rotterdam" and a count; in a Sheet "Review 24 changes" for very large
batches, with filter by state.
**States per row.** undecided · accepted · rejected · applying · applied ·
conflict · failed · hidden (reveal outcome) · gone.
**Keyboard.** Arrows move rows; Space toggles accept; Tab moves into the row's
actions; Enter on a row runs Show. Shift+Arrows extend selection.
**Screen reader.** Row name = label + diff text; description = state and
reveal outcome; selection is announced by GridList as "selected" which the
list's label frames as "Changes to accept".
**Kits.** Technical: dense rows, mono labels for tags/ids. Friendly: roomier,
diff on its own line. Machine: never more than one change per proposal.

### 3.8 `AgentSteps`

**Purpose.** The agent's plan and progress.
**Anatomy.** An ordered list of steps: glyph (queued: hollow; running: kit
spinner; done: check; skipped: dash; failed: danger; needs you: ✦), label,
optional detail ("214 orders read"), duration once done. Collapsed to "4
steps · 12 s" when the run ends, expandable (Disclosure).
**States.** planned · running · done · stopped · failed (with Retry from
this step if the adapter supports it).
**Screen reader.** `ol` with each step's state in its text; step transitions
are *not* announced individually; `AgentStatus` speaks for the run.
**Kits.** Technical: mono step numbers, hairline connector. Friendly: soft
dots. Machine: hidden unless asked ("How did you work this out?").
Product layout follows `ProcedureSteps`' visual grammar without its
"verified progress" semantics (those stay machine-only).

### 3.9 `AgentStatus`

**Purpose.** What the agent is doing, in one line.
**Anatomy.** Spinner (kit variant) or state glyph · label (TextMorph, reserved
to the widest catalogue label) · Stop (when working, if not already in the
composer).
**States.** idle (nothing shown, or the agent name) · thinking · working
(step label) · waiting ("3 changes to review") · stopped · failed · offline.
**Screen reader.** Owns the run's polite live region (5.1): "Assistant is
working", "Assistant replied", "3 changes to review", "Stopped".
**Props.** `{ run?: AgentRun; showStop?: boolean }` (defaults from the store).

### 3.10 `AgentTarget`, `useAgentTarget`, `AgentScope`, `AgentOffscreenHint`

Specified in 2.2–2.5. Props sketch:
```ts
interface AgentTargetProps extends HTMLAttributes<HTMLElement> {
  id: string; label: string;          // label: "Postcode" — used in the pane and announcements
  as?: 'div' | 'span' | 'section' | 'li' | 'td';
  marker?: 'auto' | 'pin' | 'bar' | 'none';
  region?: { from: number; to: number }; // chart band
  focusTarget?: () => HTMLElement | null; // what Show focuses; defaults to first focusable, else self
}
```
The hidden description node (`aria-describedby`) is rendered by the provider
in a portal, one per target with a non-idle state: "Suggested by the
assistant: postcode BS1 4DJ instead of BS1 4D. Press Control+period to
review." / German equivalent.

### 3.11 `AgentMarker`

**Purpose.** The marker on a target and its review Popover.
**Anatomy.** Button (glyph, word when room) → Popover (diff, reason, Accept,
Reject, Edit, Open in assistant; for `applied`: "Changed by the assistant at
10:24", Undo, Looks right).
**States.** follows the target. **Keyboard.** Enter opens; Escape closes and
returns to the marker; Popover is non-modal and does not trap focus.
**Kits.** Technical: square chip, mono uppercase word ("SUGGESTED").
Friendly: pill, sentence case. Machine: 48 px chip, word always shown.

### 3.12 `MachineProposal`

**Purpose.** A setpoint or mode proposal on an operator screen.
**Anatomy.** Tag and label ("TIC-204 · Outlet setpoint") · current → proposed
in readout type with unit ("72 °C → 66 °C") · delta ("6 °C lower") · limits
bar (low/high alarm and operating range, the proposed value marked) · process
value now, with quality · interlocks summary (InterlockList, compact) · reason
(open) · sources (the trend band, the event) · actions: **Review on screen**
(navigates only when pressed, to the level that owns the control, opens its
review with the value prefilled and focuses the review heading) and
**Dismiss**.
**Confirm.** On the operator screen, in the existing review: the screen's
HoldToConfirm or ArmedAction, labelled with the value ("Hold to apply 66 °C").
The proposal card never contains the confirm control.
**States.** pending · out of date (value, mode, quality or connection moved;
what moved is named) · blocked (interlock not met, listed) · confirmed · dismissed.
**Kits.** Technical machine: brackets, mono tag, no tint. Friendly machine
(kiosk): proposals are not used for physical actions at all; the kiosk agent
explains and highlights only.

### 3.13 `AgentSources`

**Purpose.** Where an answer came from.
**Anatomy.** Inline numbered references in the text (superscript-free: a small
`Tag`-like chip "1" with an accessible name "Source 1: Event log 08:17") and a
list under the message: icon by kind (record, document, page, chart, external),
title, detail ("Event log · 08:17:09"), and **Show** for console sources (they
are targets too: a citation to a trend range marks the band) or a link for
documents/external pages (`external` icon, opens in a new tab with the usual
announcement).
**Keyboard.** Chips are links/buttons in reading order; the list is a plain
list of links.

### 3.14 `SuggestedPrompts`

**Purpose.** Starting points.
**Anatomy.** A labelled group of soft buttons (2–4), each a whole question,
contextual to the page. Pressing sends it. Machine: these are the main input.

### 3.15 `AgentActivity`

**Purpose.** What the agent changed this session, with Undo.
**Anatomy.** A Timeline of applied changes, newest first: diff, time, by whom
("Accepted by you" / "Applied by the assistant"), Undo or the reason it is
gone. Undo all per proposal. Opened from the pane menu, and summarised inline
under a decided proposal.

### 3.16 Headless core (no UI)

`AgentProvider`, the store, `useAgent()` (send, stop, runs, messages),
`useAgentActions`, `useAgentScope`, `useAgentTarget`, `registerAgentTarget`,
`createScriptedAgent(script)` (the fake agent for stories and demos), the
`AgentAdapter` interface:

```ts
interface AgentAdapter {
  send(input: AgentInput, ctx: { context: AgentContextItem[]; signal: AbortSignal }): AsyncIterable<AgentEvent>;
}
type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'step'; id: string; label: string; status: 'running' | 'done' | 'failed'; detail?: string }
  | { type: 'propose'; proposal: AgentProposal }
  | { type: 'act'; change: AgentChange }          // direct action; refused by the provider if policy forbids
  | { type: 'source'; source: AgentSource }
  | { type: 'error'; message: string }
  | { type: 'done' };

interface AgentChange {
  id: string;
  target: string;                 // 'orders/MP-58214/promised'
  label: string;                  // 'Promised · MP-58214'
  action: string;                 // app action id, carries the risk class
  before: AgentValue; after: AgentValue;   // { value, display?, unit?, precision? }
  reason?: string;
  limits?: { low: number; high: number; unit: string }; // machine
}
```
The provider owns the lifecycle (`proposed → accepted → applying → applied |
failed | conflict`, `rejected`, `undone`, `stale`) and enforces policy: an
`act` event for an action whose class requires Propose is converted into a
proposal, never applied. No network code in the package; real adapters (for a
hosted model) live in apps.

#### Using the core

Import from `@able.online/design/agent`. Load `styles.css` or add
`styles/agent.css` after core and React. Put both surfaces inside one
`<AgentProvider adapter={adapter} actions={{ reschedule: 'reversible' }}>`.
The nearest kit sets the purpose. Unknown actions are refused. The app must
omit alarm acknowledgement, shelving and mode changes from its exposed actions.
Set `policy.blocked` to a translated reason during a high-priority alarm.
Use `name`, `offline` and `policy.restrict(change)` for per-session overrides.

Each action declaration can be a risk string or an object. Supply a localised
consequence for consequential actions so confirmation can name both the
object and the effect. The host provides the wording for both directions.

```tsx
<AgentProvider actions={{
  reschedule: 'reversible',
  dispatch: {
    risk: 'consequential',
    consequence: change => `The carrier receives a new delivery date for ${change.label}.`,
  },
}}>
  {children}
</AgentProvider>
```

- In the console, call `useAgentActions('orders', { read, apply, undo })`.
  `read(target)` returns an `AgentValue`. Each write must still atomically
  compare the expected value and unit in the app. Supply `applyBatch(changes,
  direction)` for multi-record decisions in one scope. Without a transaction
  the batch fails before any write. Call `refresh(target)` after external
  updates and release the function returned by `claim(target)` when editing ends.
- `useAgent()` returns `run`, `runs`, `messages`, `offline`, `proposals` and
  `changes.get(changeId)`. Call `send(text, context)`, `stop()` or
  `cancel(queuedMessageId)`. A reply links to its proposals by `proposalIds`.
  Refused and duplicate `act` or `propose` requests append a `notice`.
  The run continues without a write or an extra proposal link.
  For tests, pass `createScriptedAgent([...events, { wait: 500 }, ...more])`
  as the adapter and call its `advance(500)`. Pass its `now` to the provider
  for deterministic timestamps.
- `canAccept(idOrIds)` and `canUndo(idOrIds)` return `true` if the person can
  start that decision, otherwise a localised reason string. Compare with
  `=== true`. Pass all selected change ids together before offering a batch
  action. Multiple ids require distinct targets in one scope with `applyBatch`.
  For `decide`, check only the ids being accepted. For the explicit conflict
  action use `canAccept(id, { useSuggestion: true })`. These checks leave
  records untouched. The store checks again on commit.
- `isPendingChange(record)` identifies changes that still need a decision.
  A newer valid proposal on the same target retires the pending record as
  `stale` with `reviewed: true`, an explanation in `error` and the replacement
  change id in `supersededBy`. The old suggestion stays in history and can
  no longer be applied, even if the person rejects the replacement.
- Check `requiresConfirmation(id)` for every member of a batch. The original
  batch risk and current declaration both count. `consequence(id)` returns the
  host's string or the result of its `(change) => string` formatter, or
  `undefined` when the host supplied no wording.
- `accept(idOrIds)`, `reject(id)`, `decide(decisions)`, `review(id)` and
  `undo(idOrIds)` take change ids. Consequential changes require a fresh
  confirmation in each direction. Pass `{ confirmed: true }` to `accept` or
  `undo` only after that confirmation. For `accept`, use `{ useSuggestion: true }`
  after reviewing a conflict, or `{ edited: value }` from the editor opened by
  `edit(id)`.
  `decide(decisions, confirmed?)` takes a map from change ids to `'accept'` or `'reject'`
  and always returns a `Promise<boolean>`, including for rejections alone.
  Adapters can observe final values with `onDecision`.
- After the person completes an irreversible step in the app, call
  `resolve(changeId, 'done-by-person'): boolean`. It records an applied,
  reviewed change with `resolution: 'done-by-person'` and `appliedAt`, without
  writing or offering Undo. It returns false unless the record is pending
  and irreversible.
- For machine writes, provide `check(change)` returning
  a blocking reason or undefined, and call `confirmOnScreen(id)` only from
  the guarded operator control. A stale record requires a fresh proposal.
- `show(targetId)` returns a `RevealResult`. Use `locate(targetId)` and
  `locate()` for pointing. A scope can delegate to
  `gridRef.current.reveal(rowId, columnId)` and supply `indexOf(targetId)`
  for off-screen order. The grid's DOM ref is unchanged.
- `targetAttributes(targetId: string)` on `useAgent()` or the store returns
  `ref`, `data-agent-target`, `data-agent-state` and `data-agent-located`.
  The hook also supplies a localised `aria-description` for marked rows.
  Return these from `DataGrid.rowProps` (2.5). The ref registers the node and
  cleans up on unmount. Virtualised rows recover the current state on remount.
  The hook's helper changes identity when records or the located target change.
  Use `[targetAttributes]` for memoised callbacks (2.5). Headless callers
  using the store directly subscribe to its snapshot to refresh their view.
  For custom hosts call `registerAgentTarget(id, node)` and run its cleanup
  on detach. Use `waitForTarget(id)` when routing.
- The pane calls `useAgentPane({ element, open, beforeShow, shortcut })`.
  `open(changeId?)` focuses a change or the composer. Resolve `beforeShow`
  after the sheet releases the console. Register the pane with React Aria’s
  `useLandmark` for F6. Use `createAgentStore({ purpose, actions, adapter })`
  and `store.getSnapshot()` for headless use or pass the store to the provider.

**Cut from the brief's list:** a separate "applied by agent mark" component
(it is a state of `AgentTarget`/`AgentMarker`) and a separate "target
overlay" (marking is CSS on the target, not an overlay layer, so it scrolls,
clips and reflows with it; only chart bands are overlays, inside the chart).

---

## 4. Visual language

### 4.1 Identity

The agent is known by three things together: a **glyph** (`sparkle`, already
in the icon set), a **word** (the app's name for it, "Assistant" by default),
and an **agent hue**. The glyph and word carry identity in forced colours and
greyscale; the hue only helps.

**The agent hue** is its own colour, not the accent: the accent already means
"the one action" and "selection", and a suggestion must not read as either.
It is solved per kit like the chart series:

- Seed: violet (OKLCH hue ≈ 295°). If that is within 32° of the kit accent,
  use the alternate seed, teal (≈ 195°). Never within 32° of any status hue
  (danger, warning, success, info) in either scheme; in machine kits this is
  a hard check because status colours are reserved.
- **Owner's accent override**: the seed rule reruns against the overridden
  accent, so a violet brand gets a teal agent automatically. An owner can set
  `agent` on the kit to choose the hue, subject to the same status-hue check
  (refused in machine kits if it collides), or `agent: 'accent'` to reuse the
  accent and rely on glyph, word and shape.
- **Machine kits** lower its chroma: a calm screen is grey, and saturated
  colour means abnormal. The agent in machine is a quiet blue-violet bracket
  plus the word "Proposed", never a fill.
- **Status tones** stay status: a failed apply is danger, a conflict is
  warning, and the agent hue is never used for them.

### 4.2 New tokens

Added in `src/tokens/build.ts` for every kit and scheme, documented in
DESIGN_LANGUAGE.md (colour table, a new "Agent" row):

| Token | What it is | Solved to |
| --- | --- | --- |
| `--able-color-agent` | The agent's fill: marker chip, bracket strokes at rest | 3:1 on every nested surface and on `agent-subtle` |
| `--able-color-on-agent` | Glyph/text on `agent` | 4.5:1 (7:1 high contrast) |
| `--able-color-agent-text` | The agent hue as text ("Suggested", step labels) | 4.5:1 on every surface and on `agent-subtle` (7:1 high) |
| `--able-color-agent-subtle` | Tint behind a suggested target (friendly) and agent chips | Alpha solved so `secondary-label` keeps 4.5:1 on it, as `accent-subtle` |
| `--able-color-agent-edge` | The outline/bracket of a marked target | 3:1 against the surface **and** the tint, in every contrast mode (unlike `selected-edge`, it is never transparent: the edge carries the state) |
| `--able-agent-hatch` | A complete `background-image` value: 45° hairline hatch in `agent` at low alpha, × `--able-structure` (empty image in friendly kits) | decorative; never the only cue |
| `--able-shadow-agent` | Soft glow for suggested targets: a complete shadow value × `--able-depth` and `(1 − --able-structure)`; the empty shadow in technical and machine | decorative |
| `--able-agent-bracket` | Length of each corner bracket arm (`--able-space-sm` in product, `md` in machine) | — |

Under `prefers-contrast: more` the hatch and glow are empty and the edge
thickens to `--able-stroke-strong`. Kit parameter: `agent?: string | 'accent'`
in `src/kit` (web only; Aluminium ignores it for now).

### 4.3 Highlight treatments

The treatment follows `--able-structure` and `--able-depth`, not a kit
branch:

- **Technical** (structure 1): four corner brackets drawn with
  `background-image` linear gradients on a pseudo-element inset by
  `calc(-1 * var(--able-focus-offset) - var(--able-stroke-regular))`, so they
  sit outside the focus ring and never collide with it; hatch fill inside.
  Applied: one inline-start bar.
- **Friendly** (structure 0): a 2 px `outline` in `agent-edge` at
  `outline-offset: var(--able-focus-offset)`, `agent-subtle` fill, glow from
  `--able-shadow-agent`; radius inherits the target's.
- **Focus coexists.** When a marked target has focus, the focus ring is drawn
  inside the agent edge (focus ring at the normal offset, agent mark one step
  further out), so both read; in forced colours the focus ring wins the
  `Highlight` colour and the mark uses `CanvasText` dashed.

### 4.4 Motion

| What moves | Expression 0 (machine, still) | 0.5 (product) | 1 (marketing, expressive) | Reduced motion |
| --- | --- | --- | --- | --- |
| Mark appears (`suggested`) | Immediately | Fades in, `short`, standard | Brackets/outline draw in from the corners, `medium`, emphasis | Immediately |
| `applying` | Spinner in marker | Spinner; glow steady | Spinner; glow breathes once per 2 s | Spinner pulses (system rule) |
| Value change on apply | Immediately | Old value cross-fades to new (TextMorph where the value is a string) | TextMorph slide | Immediately |
| `located` after Show | Thicker edge, no travel; scroll instant | Brackets step out by `xxs` once; smooth scroll | One ping ring outward × `--able-motion-distance`; smooth scroll | Thicker edge only; instant scroll |
| Streaming text | Appears | Word fade | Word fade + rise | Appears |
| Pane open (dock) | Immediately | Size transition `medium` | Spring | Immediately |
| Mark clears (accept/reject) | Immediately | Fade `short`, in | Fade `short`, in | Immediately |

Nothing loops except the busy spinner; nothing moves for more than five
seconds without a stop control (2.2.2): the only long motion, streaming, ends
with the reply and has Stop. Marking never moves layout.

### 4.5 Forced colours and contrast

- Brackets, outlines and bars use `CanvasText` (suggested, dashed), `Highlight`
  (located), `Mark`/`MarkText` are not relied on. Hatch and glow are dropped by
  the browser; shape, glyph and word remain.
- Marker chips use `ButtonText` on `ButtonFace` with a `CanvasText` border.
- `del` keeps its strikethrough (text-decoration survives forced colours) and
  its hidden prefix.
- Every pairing in 4.2 is solved, and added to `contract.test.ts` and the pixel
  contrast gate.

---

## 5. Accessibility

### 5.1 Live regions without flooding

- The streaming message is **not** live. `aria-busy="true"` on its `article`
  while it streams.
- **One** polite status per pane, owned by `AgentStatus`
  (`useLiveRegion`): "Assistant is working" once at start (after 1 s, so a
  quick reply is not preceded by it), then "Assistant replied" at the end.
- **Completed paragraphs** are spoken as they complete, through the same
  region with `delay` 1.5 s coalescing, so a fast stream yields a few
  utterances, not hundreds. A pane setting, "Read replies aloud as they
  arrive" (on by default), switches to end-only.
- Proposal arrival: "3 changes suggested in Orders. Review them in the
  assistant." Apply: "2 changes applied. Undo is available." (the Toast says
  it; the status region does not repeat it). Conflict and failure: polite,
  never assertive, except a failed **physical** confirm, which follows the
  machine screen's existing alert behaviour.
- Step transitions are never announced individually.
- Off-screen counts are not live.

### 5.2 Focus between pane and console

- Opening the pane focuses the composer; Show focuses the target; Back
  (`Mod+.` or F6) returns to the change row; decisions move focus as in 2.7.
- Focus is never moved by the agent on its own: a proposal arriving, a direct
  action applying, a run finishing all leave focus where it is (3.2.1/3.2.2).
- Machine: focus never moves to a confirm control; "Review on screen" focuses
  the review **heading**, and the hold/arm control is reached by Tab.
- Targets have `scroll-margin` so focus is not obscured by sticky headers, the
  bulk bar or the Sheet's peek (2.4.11).

### 5.3 How a target is announced

The target's own name and value come first (it is still a field, a cell, a
row). Its `aria-describedby` adds the provider's description: state, the
suggestion in words with units, and how to review. In grid cells the
description is on the cell. Applied targets: "Changed by the assistant from
12 Jan to 14 Jan. Not yet reviewed." The marker button is named "Review
suggestion for Postcode".

### 5.4 Keyboard shortcuts

| Keys | Where | Does |
| --- | --- | --- |
| `Mod+.` (opt-in via `shortcut`, key configurable) | Anywhere in the app | Toggle focus pane ↔ console; from a marked target, go to its change |
| F6 / Shift+F6 | Anywhere | Landmark cycling (React Aria), pane included; restores last focus in each |
| Enter / Shift+Enter | Composer | Send / new line |
| Escape | Composer while working | Stop |
| Arrows, Space | ChangeList | Move, toggle accept |
| Enter | ChangeList row | Show in console |
| Shift+F10 | Marked grid cell | Context menu with review actions |

Clashes checked: `Mod+K` stays CommandPalette's; F6 is already the landmark
and PaneLayout group key (the pane is a landmark, and inside PaneLayout it is
a group, so both work); Alt+Shift+arrows stay PaneLayout's; no single-character
shortcuts (2.1.4); **machine kits register no chord shortcuts at all**: the
Assist soft key and on-screen buttons are the only way, and soft keys keep
their positions.

### 5.5 WCAG 2.2 AA notes specific to this family

- **2.2.1 Adjustable timing.** Undo has no deadline; the Toast with an action
  persists; ArmedAction/HoldToConfirm keep their documented windows on
  machines (existing assessment). Proposals never expire on a timer; they go
  out of date only when the world changes, and say why.
- **2.2.2 Pause, stop, hide.** Streaming has Stop; nothing else moves for more
  than five seconds.
- **3.3.4 Error prevention (legal, financial, data).** Consequential and
  irreversible changes are always reviewable before they take effect, and
  reversible ones have Undo. **3.3.6** (AAA, met where cheap): every agent
  change, any class, can be reviewed before submit (`draft` fills stay marked
  until reviewed; Submit with unreviewed fills shows a non-error notice "3
  fields filled by the assistant haven't been checked · Check them · Submit
  anyway").
- **4.1.3 Status messages.** As 5.1; every outcome (proposed, applied,
  rejected, conflict, failed, stopped) has a status without moving focus.
- **1.4.1 / 1.4.11.** Shape + glyph + word on every state; `agent-edge` 3:1
  everywhere.
- **2.4.11 / 2.4.7.** Focus and mark coexist (4.3), scroll margins on targets.
- **2.5.8.** Marker ≥ 24 px (48 px machine), via hit slop where the chip is
  smaller.
- **1.4.10 Reflow.** At 320 px the pane is a Sheet with peek; the change list
  stacks diff under label; nothing scrolls in two dimensions except the grid
  itself.
- **1.3.1.** Diffs are `del`/`ins` with text prefixes; proposals are groups;
  messages are articles.

---

## 6. Stories and journeys

All stories use `createScriptedAgent` with a fixed script and a virtual clock
(no network, deterministic for screenshots, `play` can step it). Copy is real.
Titles under a new `Agent` group (after `Machine` in `storySort`).

### 6.1 Component stories (`Agent/…`)

| Story file | Stories |
| --- | --- |
| `target/AgentTarget.stories.tsx` | Every state on a TextField; InlineEdit; PropertyList row; DataGrid cell, row and column; whole Surface section; chart band on Charts and on TrendChart; machine SetpointEditor and EquipmentTile; focus + mark together; forced colours; play: Show from a fake pane, F6 back |
| `target/VirtualGrid.stories.tsx` | 2,000-row DataGrid, suggestion on row 1,640; Show reveals and focuses; filtered-out row ("Hidden by the Status filter · Show anyway"); hidden column; off-screen hints above and below; play asserts focus lands on the cell and the description is read |
| `diff/AgentDiff.stories.tsx` | Number with unit, date, text (word diff), long address, delta and limits; English and German side by side; RTL |
| `pane/AgentPane.stories.tsx` | Docked in SplitPane; in PaneLayout; Sheet with peek at 320 px; concierge; machine region; empty with prompts; offline; no permission; error |
| `thread/AgentThread.stories.tsx` | Every message role; streaming (stepped by play); stopped; failed with Retry; queued message; long conversation with "Jump to latest" |
| `composer/AgentComposer.stories.tsx` | Context chips (remove by keyboard); attachment uploading/failed; Send→Stop; machine prompts-only |
| `proposal/ProposalCard.stories.tsx` | Single change; batch of 3 partly decided; consequential with AlertDialog; stale; failed change; 24-change review Sheet |
| `proposal/MachineProposal.stories.tsx` | Pending; out of date (mode switched to manual); blocked by interlock; German |
| `steps/AgentSteps.stories.tsx` | Running, done, failed with Retry, stopped |
| `status/AgentStatus.stories.tsx` | Each state; label morphs |
| `activity/AgentActivity.stories.tsx` | Applied log, Undo, Undo all, "You changed this after the assistant did" |
| `sources/AgentSources.stories.tsx` | Record, document, chart band and external sources; Show on a console source |

### 6.2 Journeys (`Agent/Journeys/…`, each with a keyboard `play`)

1. **Re-plan late orders** (technical product, DataGrid). "Re-plan the late
   Rotterdam orders." Steps: reading orders, checking stock. Proposal:
   "3 late Rotterdam orders can ship sooner." Changes: MP-58214 warehouse
   Rotterdam → Gdańsk, promised 12 Nov → 14 Nov; MP-58217 promised 12 Nov →
   13 Nov; MP-58231 service Standard → Express (+€18.40). Cells and rows are
   marked. The person Shows MP-58231, rejects it from the cell's marker
   ("Express isn't worth it for this customer"), returns with F6, accepts the
   other two. Toast "2 orders updated · Undo". Play asserts marks, focus at
   each step, the status text and that MP-58231 is unchanged.
2. **Lower a barrel-zone setpoint** (technical machine, dark). Operator asks
   "Why is zone 3 running hot?" Answer cites the trend band (melt temperature
   rising since 08:17) and the event log. Proposal: "Barrel zone 3 · 215 °C →
   205 °C · 10 °C lower · operating 190–230 °C · high alarm 225 °C".
   *Review on screen* opens the zone's SetpointEditor review prefilled; the
   operator holds HoldToConfirm. A variant: mode switched to manual before
   confirm → "Out of date: zone 3 is in manual." German variant: "Zone 3 ·
   215 °C → 205 °C · 10 °C niedriger".
3. **Fill an order from a purchase order** (friendly product). Attach
   `PO-2291.pdf`; the agent fills customer, address, reference and two lines
   into the unsaved form (`draft`, direct). Each filled field is marked
   applied "Filled from PO-2291.pdf"; the postcode it could not read is a
   suggestion with low confidence ("BS1 4D? The scan is unclear"). The person
   corrects the postcode (conflict-free: it was only suggested), tabs through
   (each reviewed field clears its mark), presses Submit with one field
   unreviewed, sees the notice, checks it, submits.
4. **Concierge on a pricing page** (friendly marketing). "Which plan fits a
   team of 12?" The agent switches billing to yearly (`view`, direct, Undo in
   the pane) and marks the Team column; Show scrolls to it.
5. **Kiosk help** (friendly machine). "Which door is mine?" The agent
   highlights locker B12 on the door map; no actions offered.

### 6.3 Demo integrations

**`apps/workspace`** (Quayside):
- Shell: an **Assistant** button in the top bar and `Mod+.`; the pane docks
  as a SplitPane on the main area (≥ 45 rem), Sheet with peek below.
  CommandPalette: "Ask the assistant: …".
- Orders (Collection/Table): journey 1 against seed data; reveal clears a
  filter or changes page through the router.
- Order form: journey 3.
- Order detail: PropertyList suggestion for an address issue ("The carrier
  could not match this address" → suggested postcode), accepted from the
  row's marker.
- A scripted adapter in `apps/workspace/src/app/assistant.ts`; no network.
- e2e: journeys 1 and 3 by keyboard; axe; 320 px.

**`apps/console`** (Line 4):
- **Assist** joins the screen navigation; the pane is a fixed region in the
  detail column at every level, never covering the process view.
- Operator asks about the TIC-204 alarm; the answer highlights the TrendChart
  band and the event-log rows; proposal "Outlet setpoint 72 °C → 66 °C ·
  clears the high alarm at 68 °C". *Review on screen* goes to Device and opens
  the existing "Review setpoint" panel prefilled; the existing ArmedAction
  applies. Interlocks, offline and manual-mode cases make it out of date.
- Kiosk: journey 5 on the "Need a hand?" step.
- e2e: proposal → review → arm → apply; offline invalidation.

---

## 7. Build plan

### 7.1 Coordinator, once, before any section starts

1. **Entry and styles.** `packages/design/package.json` exports `./agent`
   (`dist/agent.js`, `dist/types/agent/index.d.ts`) and
   `./styles/agent.css`; `scripts/build.mjs` adds the `agent` client entry and
   `'agent'` to the family-CSS loop; `src/styles/agent.css` (imports
   `layers.css` + `../agent/styles.css`); `src/styles/index.css` imports
   `../agent/styles.css`.
2. **Skeleton files** with section-marked regions so sections only append in
   their own region: `src/agent/index.ts` (`// — A: core —`, `// — B:
   conversation —`, `// — C: review —`) and `src/agent/styles.css` (same
   regions, `@layer able.components` imports).
3. **Types freeze**: commit `src/agent/core/types.ts` from 3.16
   (`AgentChange`, `AgentValue`, `AgentProposal`, `AgentEvent`,
   `AgentAdapter`, `AgentRun`, `AgentMessage`, `AgentSource`,
   `AgentContextItem`, `RiskClass`, `TargetState`, `RevealResult`,
   `AgentPolicy`). Owned by A afterwards; changes are announced to B, C, D.
4. **Tokens** (4.2) in `src/tokens/build.ts` for every kit, the `agent` kit
   parameter in `src/kit`, the contract test, and the DESIGN_LANGUAGE.md
   colour-table row.
5. **Icons** (targeted additions to `icons.ts`): `stop` (rounded square),
   `send` (arrow up from a line), `attach` (paper clip), `undo` (U-turn arrow),
   `locate` (crosshair). `sparkle` exists.
6. **Messages**: an anchor comment `// Agent family` at the end of
   `catalogue.ts`; each section inserts its own namespaces below it
   (`agentCore`, `agentTarget` → A; `agentPane`, `agentThread`,
   `agentComposer`, `agentStatus`, `agentSources` → B; `agentProposal`,
   `agentActivity`, `agentMachine` → C).
7. **Storybook**: add `'Agent'` to `storySort.order` after `'Machine'`.
7a. **Dependency**: add `react-aria` to `packages/design` dependencies at the
   version `react-aria-components` already resolves (3.54 today) for
   `react-aria/useLandmark`, so the pane joins the same F6 landmark manager the
   Toast region uses. Lockfile change; the coordinator owns it.
8. Wait for Round 11 to land: it is editing `InlineEdit`, `PropertyList`,
   `HoldToConfirm`, `SetpointEditor`, which this family wraps.

### 7.2 Sections

**A · Core, targets and diff** (starts first; everyone depends on it)

Owns `src/agent/core/` (store, provider, policy enforcement, registry,
scopes, reveal, announcements, `Mod+.` bridge, focus memory, scripted agent),
`src/agent/target/` (`AgentTarget`, `useAgentTarget`, `AgentScope`,
`AgentOffscreenHint`, `AgentMarker`, treatment CSS), `src/agent/diff/`
(`AgentDiff`). Also the **generic extension points** in shared components,
none of which mention the agent:
- `src/react/data-grid/DataGrid.tsx`: `rowProps?: (row) => HTMLAttributes`,
  and a ref handle `{ reveal(id): Promise<RevealResult> }` that handles
  filter, page, hidden column and virtual scroll;
- `src/react/property-list/PropertyList.tsx`: `items[].rowProps`;
- `InlineEdit` / `SetpointEditor`: an `initialDraft` prop (open with a value)
  and `onEditingChange` (for `claim`).
Delivers first (day 1): provider + store with unit tests and the scripted
agent, so B and C can build against live state.
Verify: vitest for the lifecycle (every transition, compare-and-set conflicts,
undo after a later edit, policy refusing `act` above its rung, batch
atomicity on Stop), registry (unmount/remount keeps state, reveal of an
unmounted virtual row resolves with focus, `hidden` for filtered), throttled
announcements; typecheck; build; Storybook build; `AgentTarget` and
`VirtualGrid` stories with play; shots of every state in six kits × light and
dark, forced colours, high contrast; `tools/layout-shift` on target stories
(marking must not move anything); `tools/scope-audit`; existing DataGrid,
PropertyList, InlineEdit and SetpointEditor stories still pass.

**B · Conversation** (after the types freeze; in parallel with C)

Owns `src/agent/pane/`, `thread/` (`AgentThread`, `AgentMessage`),
`streaming/` (`StreamingText` + Markdown subset), `composer/`
(`AgentComposer`, context chips), `status/`, `prompts/`, `sources/`, `steps/`.
Verify: typecheck, vitest (Markdown subset is safe: no HTML, links get
`rel`; paragraph-completion announcer coalesces), build, Storybook build, play
journeys (send, stop, queue, Escape, F6 in/out, Sheet peek at 320 px, focus
return), a11y addon, six kits × two schemes, 320 px, 200 % zoom, reduced
motion and forced colours on streaming, RTL thread.

**C · Proposals and review** (after the types freeze; uses A's store, then
B's pane for composition stories, a plain container until then)

Owns `src/agent/proposal/` (`ProposalCard`, `ChangeList`, review Sheet),
`src/agent/activity/` (`AgentActivity`), `src/agent/machine/`
(`MachineProposal`, limits bar).
Verify: typecheck, vitest (decisions map, batch rung, consequential → dialog,
irreversible never applies), build, Storybook build, play (accept two reject
one by keyboard; consequential dialog starts on Cancel; machine Review on
screen focuses the heading, not the confirm), six kits × two schemes, German
machine strings, layout-shift on decided cards.

**D · Journeys and apps** (scaffolds after A's day-1 delivery; finishes last)

Owns `src/agent/journeys/` (6.2), `apps/workspace/src/app/assistant.ts` and
the workspace edits in `Shell.tsx`, `pages/Orders.tsx`,
`pages/OrderForm.tsx`, `pages/OrderDetail.tsx`, `ui/Collection.tsx`;
`apps/console/src/Line.tsx`, `Kiosk.tsx`, `styles.css`, a new
`apps/console/src/assistant.ts`; both apps' `e2e/`.
Verify: both apps build and their e2e suites pass (existing and new
journeys); axe on new routes; keyboard-only walk of every journey; 320 px;
shots of the journeys in their kits; the console's existing guarded flows
(arming, offline, manual) still behave.

### 7.3 Order

```
Coordinator 7.1 ──► A (day 1: provider, store, scripted agent) ──► A (targets, diff, grid reveal)
                         │
                         ├──► B conversation ─────────┐
                         ├──► C proposals ────────────┤
                         └──► D scaffold apps ────────┴──► D journeys + e2e ──► coordinator: CHANGELOG, ADOPTION note, release
```

Shared-file edits after 7.1 are limited to: each section's region in
`src/agent/index.ts` and `src/agent/styles.css`, each section's namespaces in
`catalogue.ts`, and A's three generic extension points in `src/react`.

---

## 8. Open questions for the owner

1. **Agent colour.** A dedicated, solved agent hue (violet, teal when the
   accent is violet), or reuse the accent? *Recommend the dedicated hue*,
   with `agent: 'accent'` available per kit.
2. **Default for reversible product changes.** Propose (accept first) or act
   with Undo? *Recommend Propose by default*, with `policy.reversible =
   'direct'` for apps that want speed on single records.
3. **The agent's name and glyph.** "Assistant" with `sparkle` as defaults, the
   app renames it? *Recommend yes*; no persona or avatar in the system.
4. **Shortcut.** `Mod+.` opt-in like CommandPalette, or on by default?
   *Recommend opt-in*, key configurable; never in machine kits.
5. **Proactive suggestions.** May the agent speak without being asked?
   *Recommend*: product, as a quiet count on the Assistant button, never a
   popup; machine, never (a count on the Assist soft key at most).
6. **Navigation on operator screens.** May the agent change screen level on
   a machine? *Recommend never*; it offers a "Go to" button.
7. **How long applied marks last.** *Recommend* until reviewed (focus-and-
   leave, edit, or "Looks right") or dismissed; the library holds state, the
   app persists it per record if it wants marks to survive reload.
8. **Markdown in replies.** A small built-in safe subset, or bring your own
   renderer? *Recommend the built-in subset* with a `renderText` escape hatch.
9. **Separate entry.** `@able.online/design/agent`, or inside `/react`?
   *Recommend the separate entry*: it keeps the core family lean and lets the
   machine proposal depend on `/machine` without pulling it into `/react`.
10. **Aluminium.** Web only for now, or define agent tokens in Aluminium's
    `DesignKit` too? *Recommend web only* until a native host needs it.
