# Patterns and information architecture

Components make a control. Patterns make a product someone can find their way
around. This document is the contract for anything larger than one component:
sample apps, journey stories and pattern components all follow it. It sits
beside [`DESIGN_LANGUAGE.md`](DESIGN_LANGUAGE.md) (tokens and components) and
[`ACCESSIBILITY.md`](ACCESSIBILITY.md) (conformance).

## The four questions

Every screen answers these without the user reading body copy:

1. **Where am I?** One `h1`, a current item in navigation
   (`aria-current="page"`), a document title of `Page · Section · Product`.
2. **What is here?** The primary object of the page is the largest thing on it.
3. **What can I do?** One primary action per view, in the same place on every
   page of that archetype.
4. **What just happened?** Every action produces visible, announced feedback
   at the place the user is looking (see the feedback ladder).

## Navigation by scale

Pick the model from the size of the product, not from taste.

| Destinations | Depth | Model | Components |
| --- | --- | --- | --- |
| 2–5 | 1 | Tabs or segmented control in the page header | `Tabs`, `SegmentedControl` |
| 5–9 | 1–2 | Sidebar with flat items; top bar on marketing | `AppShell`, `Sidebar`, `SiteHeader` |
| 10–40 | 2–3 | Grouped sidebar + breadcrumbs + in-page tabs | `Sidebar` groups, `Breadcrumbs`, `Tabs` |
| 40+ or user-made hierarchy | any | Sidebar + tree + command palette; search is primary | `Tree`, `CommandPalette`, `SearchField` |
| Machine | ≤ 4 levels | Fixed soft keys; level never changes position | `SoftKeyBar`, `StatusBar` |

Rules that hold at every scale:

- Three levels of visible navigation at most (global, section, page). A fourth
  level is content: a tree, a table, a tab set inside the page.
- Navigation never moves, reorders or hides by itself. Collapsing is the
  user's choice and is remembered.
- Any destination is reachable by keyboard in at most three steps: skip link →
  landmark → item, or the command palette (`⌘K`) → type → Enter.
- Below 720 px the sidebar becomes a sheet behind one menu button; the page
  title stays visible. Below 480 px tables become lists (see Reflow).
- Deep links work: every tab, filter, sort, selected row and open panel that
  changes what the user sees is in the URL.

## Page archetypes

Each archetype has a fixed skeleton. Sample apps and journey stories are built
from these and from nothing else.

| Archetype | Skeleton | Primary action | Use for |
| --- | --- | --- | --- |
| **Overview** | Header · KPI row · 2–3 panels by priority | none, or "New" | Dashboards, fleet, home |
| **Collection** | Header · filter bar · table/grid/list · pagination or count · bulk bar on selection | "New …" top-end | Orders, devices, people |
| **Detail** | Breadcrumbs · title + status + actions · tabs · property list beside content | The object's main verb | One order, one device |
| **Master–detail** | Collection in a resizable pane · detail beside it | In the detail pane | Inbox, alarms, triage |
| **Editor** | Header with save state · canvas · inspector | Save / Publish | Recipes, documents, layouts |
| **Form** | Title · sections · sticky action bar | Submit, bottom-start | Settings, create, checkout |
| **Wizard** | Stepper · one decision per step · Back / Continue | Continue | Onboarding, commissioning |
| **Article** | Measure-limited prose · contents · next/previous | none | Docs, changelog, legal |
| **Marketing page** | Header · hero · proof · story sections · pricing/CTA · footer | One CTA, repeated | Landing, product, pricing |
| **Operator screen** | Status bar · process view · detail region · soft keys | Guarded; never default | HMI levels 1–4 |

### Every archetype ships every state

A view is not designed until all of these exist and have been looked at:
**loading** (skeleton in the final layout, never a centred spinner for a page),
**empty** (first use: says what this is and offers the first action),
**no results** (filters applied: says which, offers to clear them),
**partial** (some data failed: the rest still works, the failed region says so),
**error** (what happened, whether data is safe, what to do),
**offline / stale** (data is shown with its age), **no permission** (what is
hidden and who can grant it), **busy** (the action's own control shows
progress; the page stays usable).

## Density and reach

`purpose` sets the default. A region may step it with `DensityRegion` or
`data-able-density`: `regular` is the kit's own density, and `compact` and
`comfortable` are one step either side. Use `DensityRegion` when the region opens
menus or dialogs, so they follow. The tiers below are where each suits.

| Tier | Row | Where |
| --- | --- | --- |
| Compact | `--able-row-height` in technical-product | Tables with > 50 rows, inspectors, logs |
| Regular | product default | Most product UI |
| Comfortable | marketing default | Reading, onboarding, checkout |
| Reach | machine | Gloves, distance, vibration: 48 px targets and 12 px gaps at least |

Density changes spacing and row height. It never shrinks text below the
`caption` role and never shrinks a pointer target below 24 × 24 CSS px (WCAG
2.5.8); controls keep `--able-hit-target` through padding or a hit slop.

## Disclosure: where detail goes

Choose the lightest container that fits. Never stack two modal layers.

| Need | Container |
| --- | --- |
| Explain a control | `Tooltip` (never essential information) |
| 1–5 quick fields or a choice | `Popover` / `Menu` |
| Inspect or edit one item while keeping the list | Side `Sheet` or the detail pane |
| A decision that must be made now | `Dialog`; `AlertDialog` if destructive |
| A task with more than ~7 fields or its own navigation | Its own page |

## Action ladders

**Feedback**, lightest first: inline state on the control → inline message
beside it → `Toast` (confirmation of something already done; always offers
Undo when there is one; never the only place an error appears) → `Banner`
(a condition that persists across the page) → `Dialog` (the user must decide).

**Risk**: reversible → just do it and offer Undo. Costly but recoverable →
`AlertDialog` naming the object and the consequence; the destructive button is
not the default. Irreversible or physical → type-to-confirm on the web,
`HoldToConfirm` / `ArmedAction` on a machine, and the interlocks that block it
are listed, not hidden.

**Errors**: validate on blur and on submit, never while typing the first
time. A refused submit always shows two things: a message on each invalid
field (`aria-describedby`) and an error summary above the fields that links to
each one. `Form` does both by default. Focus follows the count: with one
problem it goes to that field, which reads its own message; with two or more it
goes to the summary. The summary is never also an alert, so nothing is read
twice. Messages say what is wrong and how to fix it, and never blame.

## Data views

- A table is for comparing rows on the same columns; a list is for scanning
  items; cards are for items whose picture matters. Do not use cards for data.
- Numbers align at the decimal, use tabular figures and carry units in the
  header. Status is always icon + word, never colour alone.
- Sorting, filtering and selection survive pagination and reload. Applied
  filters are visible as removable tokens with a single "Clear all".
- A row the person or the agent just changed stays in place in a filtered view until the view changes.
- Selecting rows replaces the header with a bulk bar that states the count.
- A chart always has a title that states the finding or the question, direct
  labels where they fit, and an equivalent table reachable from the chart.

## Reflow

Content reflows to 320 CSS px wide without two-dimensional scrolling (WCAG
1.4.10), except data tables, trend charts and process mimics, which scroll
inside their own labelled, focusable region. Text scales to 200 % and survives
the WCAG 1.4.12 text-spacing overrides without clipping: no fixed heights on
anything that holds text.

## Marketing narrative

One idea per viewport. Order: promise (hero) → proof (logos, numbers) → how it
works (two to four stories, alternating) → objections (FAQ, comparison) →
price → one last CTA. Motion serves the order of reading: an element animates
once, as it enters, in the direction it is read; nothing loops unless the user
started it; everything is complete and legible with motion off. A pause
control accompanies anything that moves for more than five seconds.

## Operator screens

Four levels, after ISA-101: **1 overview** (is the plant healthy?), **2 unit**
(run this unit), **3 detail** (tune or diagnose one device), **4 support**
(procedures, logs, help). The status bar and soft keys keep their positions at
every level. Colour is reserved: a calm screen is grey; saturated colour means
something is abnormal, and priority is carried by shape and text as well.
Values show their unit, their quality (stale, bad, manual) and their limits.
A control that moves metal is never one tap, never the default focus, and
never under the user's finger after a screen change.

## Use cases the system must hold

The kits are tested against these, each with a sample or a journey story:

| Use case | Kit | Archetypes exercised |
| --- | --- | --- |
| Product landing, pricing, docs | technical/friendly · marketing | Marketing page, Article, Form |
| Consumer app, onboarding, checkout | friendly · product | Wizard, Form, Collection, Detail |
| B2B admin with large data | technical · product | Overview, Collection, Detail, Master–detail, Editor |
| Kiosk / point of sale / tablet | friendly · machine | Wizard, Form at reach density |
| Line-side HMI | technical · machine | Operator screens 1–4, Master–detail (alarms) |
| Native desktop utility | any, via Aluminium | Form, Collection |
