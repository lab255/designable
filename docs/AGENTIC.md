# Agentic components

A component family for an agent that works inside an application: an
assistant in a pane beside the main working surface (the **console**) that
answers, calls the application's tools, and shows what it is about to do, is
doing and has done *on the console itself*. The agent may be the app's own
(for example a loop on the Claude Messages API or a Managed Agents session)
or an outside one that reaches the app through MCP. The person stays in
charge in every case.

This document is the design and the build plan. It sits beside
[`DESIGN_LANGUAGE.md`](DESIGN_LANGUAGE.md) (tokens and components),
[`PATTERNS.md`](PATTERNS.md) (archetypes, ladders) and
[`ACCESSIBILITY.md`](ACCESSIBILITY.md) (conformance), and follows all three.
Where they and this document seem to disagree, they win and this document is
wrong.

The family ships as `@able.online/design/agent` from
`packages/design/src/agent/`. A first build exists at HEAD; this revision
replaces its flows. Section 9 says what changes in the code.

---

## Review of the first build

The first build got the safety model right (the agent proposes, the app
applies, compare-and-set, risk classes, the guarded hand-off on machines) and
the accessibility rules right. The flows built on top of them are not good
enough, and the owner said so. This review is the reason for the rest of the
document.

How it was looked at: the seven `Agent/Journeys` stories in the built
Storybook, shot under all six kits in light and dark and at their end
states in their own kits; the workspace app walked step by step, by
keyboard and pointer, in technical light at 1440 px and friendly dark at
320 px; the console and kiosk walked in dark at 1440 px. Not every
combination was examined frame by frame: the Orders, purchase-order and
barrel journeys and the app walks were, the rest were sampled. Screenshot
paths below are under `.cache/redesign/` (local and gitignored; the story
ids and app routes reproduce them).

### Flow and information architecture

1. **It models "proposals", not an agent at work.** The only thing a person
   can approve is a value diff. There are no tool calls, no parameters, no
   indication of which tool or server is acting, no result, and no way to
   choose how much the agent may do: trust is a static table in code. An
   agent on a real tool-calling API (calls with streamed parameters, parallel
   calls, results, errors, server-side MCP calls) has nowhere to appear.
   Evidence: `AgentEvent` in `core/types.ts` is `text | step | propose | act
   | source | error | done`; a step is a label hidden behind "2 steps"
   (`ws-tech-light/06-proposal.png`). *Why it matters:* people trust an agent
   they can watch and steer. Hiding the work and showing only its output
   reads as a form generator, not a co-pilot, and it cannot be wired to a
   real backend without inventing the missing half.

2. **The agent never appears to work and never speaks.** In every journey the
   result lands in the same frame as the question
   (`ws-tech-light/04-sent-0ms.png` is identical to `06-proposal.png`). The
   Orders journey has no reply text at all; the "finding" is a card title.
   The status line says "Waiting for you" and then "Replied". There is
   nothing to pause or stop because nothing takes time
   (`agent-journeys-orders--replan-late-orders` finishes in under a second).
   *Why it matters:* the moment that builds trust, seeing the agent look at
   the right things before it suggests anything, does not exist.

3. **Review is a form, and it lives in the wrong place.** One proposal of
   three changes renders three checkboxes, three Show, three Reject, three
   "Suggested" labels, "Accept 3 changes" and "Reject all", with the count
   repeated in the pane header, the top-bar button and the primary button
   (`ws-tech-light/06-proposal.png`). It is a card inside a card inside a
   pane, in two colour systems at once (accent selection fill and the agent
   hue). The person reads the change in the pane and cross-references the
   console by eye. On the console the review is a popover reached by
   Shift+F10; in the grid it opens far from the row, over the sidebar
   (`09-marker-menu.png`), and on the detail page it covers the value it
   proposes to change (`20-detail-marker.png`). *Why it matters:* approving
   should be one glance and one press at the place the change lands.

4. **The console does not show the change where it lands, and it moves.**
   On Orders the new warehouse appears as a caption under the order number
   while the Warehouse column still says Rotterdam (`06-proposal.png`).
   Marked rows grow from about 39 px to about 52 px and the rows below jump
   again on reject (`06` against `10-rejected-one.png`). Every field the
   agent fills gains a "Filled from PO-2291.pdf" line and a boxed chip, about
   18 px per field (`24-form-attached.png` against `26-form-filled.png`).
   *Why it matters:* layout stability is a rule of this system. A highlight
   that moves the thing it highlights makes the person lose their place at
   the moment they are asked to decide.

5. **After approval the result is either invisible or left looking dirty.**
   On Orders the two approved rows vanish at once, because they no longer
   match the *Late* filter, and the toast lands on top of the composer and
   Send (`15-pane-menu.png`). On the detail page the record keeps
   "~~BS1 4~~ → BS1 4DJ" and a boxed "BY ASSISTANT" chip until someone
   "reviews" it (`21-detail-accepted.png`). On the form there are seven such
   boxes, and Submit raises "7 unchecked fields filled by the assistant ·
   Check fields · Submit anyway", cleared by tabbing through every field
   (`31-form-submit-notice.png`, `33-form-checking.png`). *Why it matters:*
   the reward for saying yes is a mess to clean up. "Reviewed" is the
   system's bookkeeping pushed onto the person.

6. **The agent cannot ask, and cannot show alternatives.** "Is a day sooner
   worth €18.40?" is a question; it is rendered as a change to reject. "Is
   the last letter a J?" is a question; it is rendered as a one-row proposal
   titled "BS1 4D? The scan is unclear." with a checkbox and "Accept 1
   change" (`26-form-filled.png`). The pricing concierge switches billing to
   yearly and then offers Undo, when what the visitor wants is to see both
   (`end/agent-journeys-guidance--pricing-concierge…png`). *Why it matters:*
   asking and comparing are most of what a good assistant does; without them
   every uncertainty becomes a guess the person has to catch.

7. **On machines the pane re-draws the operator's review.** The proposal
   card repeats the value, the range, the process value and four interlocks
   in a narrow column, scrolled so its own heading is cut off
   (`con-dark/05-barrel-proposal.png`). "Review on screen" then shows the
   same facts in the real review while the copy stays beside it
   (`06-review-on-screen.png`). The explanation says "See the trend on
   Overview" and points at nothing (`03-explain-alarm.png`). *Why it
   matters:* two sources of truth beside a control that moves equipment is
   the wrong kind of redundancy.

8. **The journeys are test fixtures.** The purchase-order story has no pane;
   the "concierge" is a card under the plans with "Show Team" and "Undo";
   every story is over before it can be watched. *Why it matters:* these are
   what the owner, and later every adopter, judges the family by.

### Visuals and motion

9. **Marks stack cues instead of choosing one, and nothing leads the eye.**
   A suggested row carries corner brackets, a hatch, an inline-start bar and
   a sparkle; in friendly kits an outline, a tint, a glow, a bar and a pill
   (`ws-friendly-dark-320/08-show-third.png`). "Located" after Show is a
   bracket one pixel thicker (`08-show-third.png` against `06`). Values swap
   without any motion that ties cause to effect. A stray "Copy" hangs under
   replies, and the whole thread takes a focus ring
   (`film-orders/…02_591ms.png`). *Why it matters:* the highlight is the
   product. It should be one calm shape that says where to look.

### Copy

10. **The words are the system's, not the person's.** "3 changes to
    review", "Waiting for you", "Replied", "Suggested" (three times), "BY
    ASSISTANT", "Accept 3 changes", "7 unchecked fields filled by the
    assistant", "Read replies only when complete", "DISPATCH · MP-58153" as a
    row name, "No questions available." On a phone the peek shows the
    person's own question back to them instead of what the agent needs
    (`ws-friendly-dark-320/08-show-third.png`). *Why it matters:* every one
    of these describes internal state. None says what will happen to the
    person's orders.

What stays: the safety core, target ids and the registry (they survive
virtualisation well), `AgentDiff`, the pane placements, the kiosk flow, the
live-region discipline and the keyboard paths between pane and console.

---

## 0. Principles

1. **A person is in the loop, always.** The agent acts only through tools
   the app defines, and every tool call passes a permission decision before
   it runs: *run*, *ask the person*, *hand off to the person*, or *refuse*.
   The person chooses how often they are asked (section 1.2) and can change
   their mind at any time. Nothing removes Stop, Undo or the ability to
   revoke.
2. **The agent calls; the app runs.** The agent never touches app state. A
   tool is the app's own function: the same path a person's action takes,
   with the same validation, permissions, offline queue and audit. The
   library decides how a call is *shown and approved*; the app decides
   whether it is *allowed* and performs it.
3. **Show the work, where it lands.** A tool call is visible from the moment
   it starts forming. What it would change is drawn on the thing it changes,
   in the console, before anything is written.
4. **The page does not move.** A highlight, a previewed value, a question or
   an approval control never changes the size or position of anything.
   Layout changes only when data changes, and data changes only when a tool
   has run (section 3.5).
5. **The person's hand wins.** Something the person is editing is never
   overwritten. Every change carries the value the agent saw; if that is no
   longer the value, the change becomes a conflict, not a write.
6. **Risk is declared by the app, not inferred by the agent.** Each tool has
   a risk class. Purpose, mode and risk together decide what a call may do.
7. **Confirm where the consequence is visible.** On a machine, a call that
   moves equipment is handed to the operator screen's own guarded control.
   The pane never holds the button that moves metal.
8. **One request at a time, in one place.** Whatever needs the person (an
   approval, a question, a set of options) sits in one dock above the
   composer and on the target it concerns. Never a stack of cards.
9. **Never colour alone, never motion alone.** Every state has a distinct
   shape and word.
10. **Nothing new where something exists.** The family composes Button,
    TextMorph, SegmentedControl, RadioGroup, Popover, Sheet, SplitPane,
    PaneLayout, Spinner, FileUpload, TextArea, Disclosure, Toast and the
    machine controls. New parts exist only where the system has no answer.

---

## 1. Interaction model

### 1.1 The loop

```
person asks ─► agent writes and calls tools ─► each call gets a decision
                    ▲                               │
                    │        ┌──────────┬───────────┼────────────┐
                    │        ▼          ▼           ▼            ▼
                    │       run        ask       hand off      refuse
                    │        │      (approve,   (person does    │
                    │        │      edit, deny)  the last step) │
                    │        ▼          │           │            │
                    │   app runs the tool ◄─────────┘            │
                    │   (compare-and-set)                        │
                    │        │                                   │
                    └── result or error goes back to the agent ◄─┘
```

One turn of the agent is text and zero or more **tool calls**. A call is the
unit the person sees, approves and undoes. What a call would change in the
console is a list of **changes** (target, before, after), computed by the
tool's own dry run; changes are how a call is drawn on the console, and
compare-and-set is checked on each of them.

Three tools are built in, because every agent needs them: **`show_target`**
(point at something in the console), **`ask_user`** (section 1.6) and
**`present_options`** (section 1.7). Everything else is the app's.

### 1.2 Modes

The person chooses how much the agent does without asking. The choice is a
control in the composer, always visible, changeable mid-conversation, and it
takes effect on the next call.

| Mode | The agent may | The person sees |
| --- | --- | --- |
| **Ask** | Read, explain, point at things, ask questions, show previews. Nothing is written unless the person presses Apply on a preview themselves. | Answers, highlights marked *Evidence*, previews marked *Preview* |
| **Assist** (default) | All of Ask. Calls that write pause for approval, drawn on their targets. | Each write *Proposed* on its target and in the dock: Approve, Edit, Deny |
| **Auto** | All of Assist. Reversible calls inside the scopes the app allows run without pausing. Anything above reversible still pauses. | A live trail of what was done, a moving highlight on the console, Pause, Stop, Undo |

Rules:

- **Mode sets the default answer; a grant is a remembered answer.** In
  Assist, approving a call can also grant its tool: "Always allow
  *Reschedule order* in this conversation". Auto is the same mechanism
  applied to every reversible tool at once, inside the scopes the app
  declares. There is one permission engine, not two.
- Grants are scoped by **tool**, optionally by **scope** (a region of the
  console: "orders"), by **who is calling** (the assistant, or a named
  external agent) and by **duration** (this call, this conversation, or
  always, when the app stores it). They are listed in the pane's
  *Permissions* popover and each has Revoke. Revoking applies to the next
  call; a call already running finishes or is stopped with Stop.
- The app sets which modes exist (`modes`) and the default. A mode the app
  does not offer is not shown. A person can always choose a *lower* mode
  than the app's default.
- **Machine kits offer Ask and Assist only.** There is no Auto, nothing
  physical is grantable, and during an active high-priority alarm the app
  sets `policy.blocked`, which forces Ask with the reason shown ("Explain
  only while an alarm is active").
- **Marketing kits offer Ask and Assist.** Anything consequential is handed
  to the page's own call to action.

### 1.3 Risk classes and what each mode may do

The app declares one risk class per tool:

| Class | Meaning | Examples |
| --- | --- | --- |
| `view` | Changes what is shown, not data | Navigate, filter, sort, scroll, highlight, open a tab |
| `draft` | Writes into an unsaved draft the person will submit | Fill a form, prepare a reply, stage a filter set |
| `reversible` | Persists, and can be undone | Change a promised date, reassign, retag, rename |
| `consequential` | Persists; costly but recoverable, or reaches someone else | Cancel an order, send to a customer, bulk-close |
| `irreversible` | Cannot be undone | Delete permanently, pay, publish to a carrier |
| `physical` | Moves equipment or process | Setpoint, mode, start, stop, open a door |

A tool also declares its **effect**: `read` (returns information), `preview`
(a dry run: computes and shows, never writes) or `write`. Read and preview
tools run in every mode without asking.

The decision for a write call, in product kits:

| Class | Ask | Assist | Auto |
| --- | --- | --- | --- |
| `view` | Runs | Runs | Runs |
| `draft` | Shown as a preview | Runs. The draft is unsaved; the person's own Submit commits it | Runs |
| `reversible` | Shown as a preview | **Asks.** Grantable | **Runs** with Undo inside the app's auto scopes or under an explicit grant. Otherwise asks |
| `consequential` | Shown as a preview | Asks, naming the object and the consequence. Never grantable | Asks, the same. Auto never skips this |
| `irreversible` | Explains only | **Hand-off:** the person performs the final step in the app's own flow | Hand-off |

"Shown as a preview" means the store runs the tool's dry run, draws the
result on the console as *Preview*, and returns "Previewed, not applied" to
the agent. The person can press Apply on it: that press is the approval.

By purpose:

- **Marketing** offers Ask and Assist. A consequential call hands off to
  the page’s own action. Only the person can complete it. Irreversible
  calls are refused.
- **Machine:** `view` is *offer only* (the agent shows a "Go to TIC-204"
  button and never changes screen, level or soft-key page by itself);
  `draft` asks; `consequential` asks; `irreversible` is refused;
  `physical` is always a **hand-off to the operator screen's guarded
  control** (HoldToConfirm or ArmedAction as the screen already requires),
  never the default focus, never automatic.

Rules that hold everywhere:

- Parallel calls are decided one by one; a group shows the decision of its
  riskiest member first.
- Policy can only make things stricter. `policy.restrict(call)` can turn
  *run* into *ask* or *refuse*; nothing can raise `physical`,
  `irreversible` or `consequential` above their row. The store enforces
  this, not the stories.
- An unknown tool, or input that fails the tool's schema, is refused and the
  reason goes back to the agent as an error result.
- The agent never acknowledges or shelves an alarm and never changes mode on
  a machine. The app does not expose tools for these.
- A hand-off is checked again at the moment the person acts (the value the
  agent saw, interlocks, mode, quality). If anything moved, the review says
  what and the call goes out of date.

### 1.4 A tool call from start to finish

One component, `AgentCall`, shows a call in the pane in every state. The
console shows the same call on its targets. Nothing in this table moves
layout (section 3.5).

| State | When | In the pane | On the console | Announced |
| --- | --- | --- | --- | --- |
| **Forming** | The agent has started the call; its input is still streaming | A line with a spinner and the tool's title: "Reschedule order…". Parameters fill in as they arrive (Disclosure, closed by default) | As soon as the partial input names a target, that target is marked **Looking** (a thin dotted edge, no controls) | Nothing |
| **Awaiting approval** | Input complete and valid; the decision is *ask* | The call moves to the **dock** above the composer: what it will do in words, the diff, who is asking and through what, Approve · Edit · Deny | Targets marked **Proposed**; the new value drawn in place as a ghost; the tether (3.7) offers Approve and Skip beside the target | Once per group: "Assistant wants to reschedule 3 orders. Review in the assistant." |
| **Hand-off** | The decision is *hand off* | The dock shows the call and one button to the app's own flow: "Open *Delete order*", "Review on screen" | Target marked **Proposed**; no approve control | "Assistant suggests a setpoint change. Review on screen." |
| **Running** | Approved, or the decision is *run* | The line shows a spinner and present tense: "Rescheduling MP-58153…" | Target marked **Applying** (spinner in the badge) | Nothing (the run's status speaks) |
| **Done** | The tool returned | A check, past tense, and the result in a few words: "Moved MP-58153 to Gdańsk · 14 Nov". Undo when the tool has one. Raw input and output behind the Disclosure | The value changes in place (TextMorph); the mark settles to **Changed**, a small badge that stays for the session and opens "Changed by Assistant, 10:24 · was Rotterdam · Undo" | Per group: "2 orders updated. Undo is available." |
| **Failed** | The tool threw, or compare-and-set found a newer value | Danger glyph, the app's message, Retry. A conflict says what moved (1.10) | **Not applied** or **Changed since**; the old value stays | Polite: "MP-58153 was not updated: it changed since." |
| **Denied** | The person, a policy or a remote evaluator said no | A dash and "Skipped" or "Denied: *reason*". The reason was sent to the agent | Mark removed at once | Nothing for the person's own denial |
| **Cancelled** | Stop, or the turn ended before the input was complete | "Not run" | Mark removed | With the Stop announcement |
| **Done elsewhere** | The call ran on a server the app does not control (2.3a, 2.4) | Shown as done from the start, with its source: "Carrier rates (MCP) · Looked up 3 sailings". No Approve, no Undo | *Evidence* if it cites a target; otherwise nothing | Nothing |

Every call names its **source** in a quiet label after the title: the app
itself (no label), an MCP server by name ("Carrier rates · MCP"), or a
backend's built-in tool ("Web search"). A call made by an external agent
also names the **caller** (1.11).

**Read calls are quiet.** A read or preview call is one line; consecutive
ones fold into "Looked at 3 things" when the turn ends, expandable. They
replace the first build's separate "steps" list: the calls *are* the steps.
Progress notes the model writes between calls ("Checking stock in Gdańsk
next") are shown as secondary text in sequence with the calls.

### 1.5 Approving

**One call.** The dock reads as a sentence, then the evidence:

```
Assistant wants to
Move MP-58153 to Gdańsk · promise 14 Nov
Rotterdam · 12 Nov → Gdańsk · 14 Nov            Gdańsk has stock for the next sailing.
[ Approve ▾ ]  [ Edit ]  [ Deny ]
```

- **Approve** runs the call. Its menu (a split button) holds "Approve
  once" and, for grantable tools, "Always allow *Reschedule order* in this
  conversation". Approve is the dock's one primary button. It is never
  focused by the agent; the person reaches it.
- **Edit** opens the call's parameters as a form built from the tool's
  schema (or the app's own editor when the tool supplies one), prefilled.
  The dry run is recomputed as the person edits, so the console preview
  follows. Saving approves the edited call; the agent is told the final
  input.
- **Deny** removes the marks at once and tells the agent the call was
  denied. Deny asks nothing first. Afterwards the composer's placeholder
  becomes "Tell Assistant why (optional)". Equally, **typing in the
  composer while a call is awaiting and sending it** denies the pending
  calls with that message as the reason: "No, keep it in Rotterdam and ask
  the customer first." This is the fastest way to steer.
- **Consequential** calls put the consequence in the dock in plain words
  ("3 customers will get an email from Quayside with the new dates.") and
  Approve opens an `AlertDialog` naming the objects, with Cancel focused
  (3.3.4).

**Parallel calls** arrive as one group and are approved as a batch:

```
Assistant wants to reschedule 3 orders
  MP-58153   Rotterdam · 12 Nov → Gdańsk · 14 Nov                 Skip
  MP-58130   12 Nov → 13 Nov                                      Skip
  MP-58121   Standard → Express · adds €18.40                     Skip
[ Approve 3 ▾ ]  [ Deny all ]
```

- One row per call: what, the diff, **Skip**. No checkboxes, no per-row
  state words, no per-row Show (the row itself is the Show: pressing it, or
  resting on it, takes the console to the target).
- Skip denies that call and the button becomes "Approve 2". Skipped rows
  stay in the list, struck, with **Restore**, until the group is decided.
- The group resolves when every call has an answer; only then does the
  agent continue. Until then Approved calls have already run and show their
  results in place. (This matches how tool results are returned to a model:
  together, one per call.)
- Each call is its own transaction. One failing does not undo the others;
  the group's outcome line says so: "2 updated · 1 not applied · Undo".
- More than eight calls of the same tool fold to a count with the first
  three shown and "Show all 24"; the list scrolls inside the dock and is
  virtualised. There is no separate review sheet.

**From the console.** The tether on a proposed target (3.7) has Approve and
Skip for that call. Both surfaces drive the same store; the dock's count
follows.

**Offline.** Approve is disabled with the reason, because the tool would
fail. Deny still works.

### 1.6 Questions

`ask_user` is a tool the agent calls when it needs the person. It is the
only way the agent asks for something that blocks its work; a question in
plain text does not block and gets no special treatment.

| Kind | Rendered as | Answer returned |
| --- | --- | --- |
| `choice` | Two to four buttons, each a whole answer, optionally with a line of detail | The option id |
| `multi` | A CheckboxGroup and Continue | The option ids |
| `text` | The composer itself, relabelled with the question | The text |
| `form` | Up to five fields built from a small schema (text, number, date, select, switch), and Continue | The values |

- The question sits in the **dock**, replacing the composer's top line; the
  agent's status reads "Needs your answer".
- `choice` and `multi` accept **Other**: typing in the composer and sending
  answers the question in the person's own words.
- A question can name a **target**. The target is then marked **Question**
  and its tether offers the same choices in place: on the postcode field,
  "Is the last letter J? · BS1 4DJ · BS1 4DU". Choosing there answers the
  question; for a field, the person simply typing a value into the field
  also answers it.
- **Skip** is always available and returns "The person skipped this
  question" so the agent can carry on or stop. A question never expires.
- Options can carry a preview (a tool name and input). Resting on or
  focusing such an option draws its preview on the console (1.7).
- Machine kits allow `choice` only, with 48 px buttons.

### 1.7 Previews and dry runs

**Every write tool has a dry run.** `preview(input)` returns the changes the
call would make, with the values it read, and writes nothing. The store uses
it for three things: the diff and ghost values of a call awaiting approval;
Ask mode, where a write call is only ever shown; and explicit comparisons.
A tool whose effect is `preview` is a dry run and nothing else (a what-if
calculation, a price simulation) and is safe in every mode.

**`present_options`** lets the agent lay out alternatives without applying
any of them:

```
Three ways to ship MP-58121
( Current )  ( Gdańsk · Fri )  ( Express · Thu )
                                             Current      Gdańsk · Fri   Express · Thu
Warehouse                                    Rotterdam    Gdańsk         Rotterdam
Promised                                     12 Nov       14 Nov         13 Nov
Carriage                                     €42.00       €42.00         €60.40
[ Apply Gdańsk · Fri ]  [ Adjust… ]  [ Dismiss ]
```

- The segmented control is a radio group: **Current** first, then each
  option by its label. Choosing one draws that option's changes on the
  console as **Preview** ghosts; choosing Current removes them. Flipping
  between two segments is the A/B comparison, and it works from the
  keyboard with the arrow keys.
- The table is the side-by-side view. It lives in the pane, where it can
  take the room it needs; the console shows one option at a time, in place,
  because two would not fit without moving things. Rows are the targets
  that differ; cells that differ from Current are in the stronger weight.
- **Apply *option*** is the person's own action and counts as the approval
  for that option's calls (a consequential option still confirms).
  **Adjust…** opens the option's parameters for editing, with the preview
  following, then applies. **Dismiss** removes every ghost. Nothing is
  written until Apply.
- The agent receives which option was applied (and its final input), or
  that the person dismissed them all.
- While a preview is showing, the console is fully usable. If the person
  edits a previewed target, that target leaves the preview (1.10).
- Previews do not persist: leaving the conversation or pressing Stop
  removes them.

### 1.8 Autonomous runs

In Auto the dock stays empty unless something needs the person. The pane
shows the **trail** and the console shows **presence**.

- **Trail.** Each call is a line in the thread as it happens: spinner and
  present tense while running, a check and past tense when done, each with
  Undo. While the run is going the status line counts: "Re-planning ·
  5 of 12". When the run ends the lines fold into one summary: "Re-planned
  11 orders · 1 skipped · **Undo all**", expandable.
- **Presence.** At most one target carries the bright *Applying* ring at a
  time: where the agent is working now. Targets it has finished keep the
  quiet *Changed* badge. The ring moving from row to row is the only
  continuous motion, and it stops with the run.
- **Pause** holds the run before its next call; the call in flight
  finishes. The status reads "Paused · 5 of 12 done" with **Resume**. While
  paused the person can undo, edit the console, or send a message that
  redirects the rest.
- **Stop** ends the run. The call in flight finishes or rolls back; never
  half a call. Calls not yet started are marked "Not run".
- **Undo** is per call and per run. It is compare-and-set like everything
  else (1.10).
- **Still asks** for anything above `reversible`, for any tool outside the
  app's auto scopes, for conflicts, and for questions. When it asks, the
  run waits in the dock exactly as in Assist, and the status says "Needs
  your OK · 5 of 12 done".
- **When the pane is closed** the launcher (4.12) carries the run: a
  spinner, the count, and Pause in its menu. A run that needs the person
  shows a count on the launcher and raises one persistent Toast with
  *Review*, which opens the pane at the dock. Focus is not moved.
- **Limits.** The app can cap a run (`policy.auto.maxCalls`, default 50).
  At the cap the run pauses with "Done 50. Continue?".

### 1.9 Working, interruption, endings

The run's status is one line at the top of the dock, with the kit spinner
and a word that morphs in a reserved width: "Thinking…" → "Reading orders…"
→ "Needs your OK" → "Done". There is no second status in the pane header.

- **Stop** is always visible while the agent works: the composer's Send
  becomes Stop in the same slot, and Escape in the composer stops the run.
  A second Escape follows the container (closes the Sheet).
- **What Stop leaves.** Text so far stays, ending in "Stopped". Finished
  calls keep their results and their Undo. Calls that were forming or
  awaiting are cancelled and their marks removed.
- **Typing while the agent works** is allowed. With nothing awaiting, Enter
  queues the message ("Sends when Assistant finishes · Cancel"); Stop sends
  it at once. With a call awaiting, Enter denies and redirects (1.5).
- **Offline.** The composer stays usable; sending queues with "Sends when
  you're back online". Awaiting calls stay visible with Approve disabled.
- **Endings the backend reports** (section 2 maps them):

  | Ending | What the person sees |
  | --- | --- |
  | Complete | Nothing extra. Status "Done", then idle |
  | Cut off (the reply hit its length limit) | "The reply was cut off." with **Continue**. A call whose input was cut off is never run: "Not run: incomplete" |
  | Declined (the model refused) | "Assistant can't help with that." in the thread. Calls from that turn are never run. No Retry of the same message; the composer is ready for a different one |
  | Paused by the backend (a long server-side turn) | Nothing: the adapter resumes and the status keeps saying what it is doing. After three resumes in a row the status adds "Still working…" |
  | Failed | What happened, whether anything was changed, **Retry** |

### 1.10 When the person edits what the agent is changing

Every change carries `before`, the value the agent saw. Running a call is
compare-and-set through the app's `read(target)`, checked by the store
before the tool runs and again by the app inside its own write.

| Situation | Behaviour |
| --- | --- |
| Person starts editing a target that is **Proposed** or **Preview** | The ghost steps aside: the control shows the real value for editing and the proposed value moves to the tether. When the person commits a different value, the call becomes a **conflict**: "You changed this to 14 Jan. The suggestion was based on 12 Jan." Actions: *Keep mine* (denies), *Use suggestion*, *Ask to revise*. A previewed option simply drops that target |
| Agent wants to write a `draft` value to a field that **has focus or unsaved typing** | It does not. The value waits as *Proposed* on that field; other fields fill. The person's typing is never replaced |
| Value changed underneath (another user, the process, a sync) before approval | Conflict, as above. On a machine: "Process value moved from 72 °C to 70 °C since this was suggested", and the hand-off must be reviewed again |
| In Auto, a call meets a conflict | That call fails as a conflict and the run **continues** with the rest; the summary counts it as skipped and the dock offers it for a decision at the end |
| Person changes a value **after** the agent changed it | The *Changed* badge clears. Undo for that change is withdrawn with the reason: "You changed this after Assistant did" |
| Person undoes the agent's change by hand | Treated as a denial after the fact; the trail records it |

The store exposes `claim(target)` for app editors that want to say "I'm
editing this" explicitly; InlineEdit and SetpointEditor call it when they
open.

### 1.11 External agents

The app can expose the same tools to an agent it does not host, through an
MCP server (2.5): Claude Desktop, Claude Code, another product. When that
agent calls a tool, **the same decision, the same highlight, the same dock
and the same questions and previews appear in the app**, with one addition:
attribution.

- A connected external agent is a **session** with a name and an origin:
  "Claude Desktop · via MCP". The pane's header shows a session bar while
  one is connected: its name, a connected dot with the word "Connected",
  **Pause** and **Disconnect**. With both the app's assistant and an
  external session there is a switch between their threads.
- Every call, mark and tether from that session says who is asking:
  "Claude Desktop wants to reschedule MP-58153". The agent glyph is paired
  with the caller's name everywhere it appears; the app's own assistant
  uses its name alone.
- External sessions start in **Assist** and cannot go higher unless the app
  allows it. Grants are per caller: "Always allow *Reschedule order* for
  Claude Desktop in this session" never applies to anyone else.
- There is no composer for an external session (the conversation is
  happening elsewhere). In its place: "Driven from Claude Desktop". Denying
  with a reason still works, through the dock's reason field; `ask_user`
  and `present_options` work in full, so the outside agent can ask and
  preview inside the app.
- When the pane is closed, an external request raises the launcher's count
  and one persistent Toast: "Claude Desktop wants to reschedule 3 orders ·
  Review". It never opens the pane and never takes focus.
- The outside agent is waiting. If it gives up before the person answers,
  the request stays in the thread as "Expired: Claude Desktop stopped
  waiting" and its marks are removed. The time limit is the caller's, not
  the library's; nothing in the app times the person out (2.2.1).
- **Disconnect** ends the session at once: awaiting calls are denied with
  "The person disconnected", marks are removed, grants for that caller are
  dropped. Changes already made keep their Undo.

---

## 2. Backends

The package contains no network code. An **adapter**, written in the app,
connects the store to whatever runs the model. The contract is neutral; this
section shows that it can carry each real backend honestly, including the
cases where the app cannot approve a call before it runs.

### 2.1 The adapter contract

The adapter turns a backend's stream into these events:

| Event | Carries | Meaning |
| --- | --- | --- |
| `text` | a delta | Reply text arriving |
| `note` | text | A progress note between calls, shown as secondary text |
| `call.start` | call id, tool name, where it executes (`app` or `remote`), source, optional caller, remote hold, risk and effect | A call has begun forming |
| `call.input` | call id, a fragment of the input as text | Input arriving. The store parses what it has so far to find targets |
| `call.ready` | call id and either parsed input or a JSON error | The store validates app input against its schema. Parse errors return an error result |
| `call.decision` | call id, `allow` · `ask` · `deny`, optional reason | A decision made by the backend, for backends that evaluate permissions themselves |
| `call.result` | call id, output or error | The result of a call that executed remotely |
| `source` | a citation | Evidence for the reply |
| `turn.end` | `complete` · `tool_use` · `cut_off` · `declined` · `paused` · `failed`, optional detail | Why the turn stopped |

and accepts these from the store:

| Method | When the store calls it |
| --- | --- |
| `send(message, context)` | The person sent a message. `context` includes the tools currently registered (name, description, schema), so the app has one definition of each tool |
| `respond(results)` | Every app-executed call of the last turn has a result: an output, an error, or a denial with its reason. Always all of them together |
| `confirm(callId, allow or deny, message)` | The person answered a call the backend is holding (remote execution with ask-first) |
| `resume()` | The turn ended `paused`; continue it unchanged |
| `continue(context)` | Optional. The person chose Continue after a cut-off response. Defaults to `resume(context)` |
| `stop()` | The person pressed Stop |

The **store drives the loop**: after `turn.end: tool_use` it decides each
call, runs the ones it may, collects every result and calls `respond`. That
pause between the model's turn and the results is where approval lives.

`createScriptedAgent` implements the same contract from a timeline with
waits, for stories, demos and tests.

### 2.2 The Claude Messages API, with the app running the loop

The app sends a request with its tools; the response streams; the app
executes tools and sends the results. Mapping:

- A `tool_use` content block starting is `call.start` (executes: `app`).
  With streaming, its input arrives as JSON fragments; these are
  `call.input`. With eager input streaming turned on for a tool, fragments
  arrive as they are generated rather than after the server has buffered
  and checked them, so a target can be marked *Looking* while the agent is
  still writing the call. The block ending is `call.ready`.
- Eager input is unvalidated, and a tolerant parser can make a truncated
  input look complete. So: **nothing parsed from partial input is ever
  executed or offered for approval.** Partial input only ever produces the
  *Looking* mark. At `call.ready` the store validates against the schema;
  a failure is returned to the model as an error result and shown as "Not
  run: couldn't read the request".
- `stop_reason: "tool_use"` is `turn.end: tool_use`. The store now holds
  the turn for as long as the person needs. Results go back as
  `tool_result` blocks, **all in one user message**, one per `tool_use`. A
  denial is a `tool_result` with `is_error` set and the person's reason (or
  "The person denied this action") as its content; a failed tool is the
  same with the app's message. The model reads these and adapts.
- Several `tool_use` blocks in one response are parallel calls: the group
  of 1.5.
- Progress notes: on models that return between-call updates as short
  thinking summaries (thinking display set to updates), those are `note`.
  Ordinary text between calls is `text`.
- `max_tokens` is `cut_off`: a call still forming is discarded and never
  run. `refusal` is `declined`: no call from that turn runs, even one that
  looked complete. `pause_turn` is `paused`: the adapter resends the
  conversation unchanged and the turn continues; the person sees one
  uninterrupted run. `end_turn` is `complete`.

### 2.3 MCP, in its two shapes

**(a) The API's MCP connector.** The request names remote MCP servers and
the API calls their tools itself, inside the same request. The app sees
`mcp_tool_use` and `mcp_tool_result` blocks arrive together, after the
fact. It cannot approve them one by one.

The design does not pretend otherwise. These arrive as `call.start`
(executes: `remote`, source: the server's name) followed by `call.result`,
and render as **Done elsewhere**: no Approve, no Undo, the server named.
Consequently:

- Only read-only tools, or tools the organisation has approved in advance,
  should be enabled through the connector. The connector's own per-tool
  allow-list is where that is set. This is guidance the docs page for the
  family repeats in a warning.
- If the person is in Ask mode, the adapter should leave write-capable
  connector tools out of the request altogether. The store exposes the
  current mode to the adapter for this.
- The Permissions popover lists these servers under "Runs without asking",
  so what the agent can do unasked is visible in one place.

**(b) The app as MCP client.** The app (or its backend) connects to the MCP
server, lists its tools, and registers each as an ordinary tool with
`source: { kind: 'mcp', server }` and a risk class the app assigns. To the
model they are client tools; a call stops the turn with `tool_use` and goes
through the normal decision. Everything in section 1 applies. This is the
shape to use for any MCP tool that writes.

### 2.4 Managed Agents

The loop and the tool sandbox run on the backend; the app watches an event
stream and sends events back.

- Tool-use events for built-in, MCP and custom tools are `call.start` and
  `call.ready`. Each carries the backend's evaluated permission, which is
  `call.decision`.
- A tool whose policy is **always allow** runs on the backend: *Done
  elsewhere*, as in 2.3a.
- A tool whose policy is **always ask** pauses the session (it goes idle
  with "requires action"). The store shows the call in the dock; the
  person's answer is `confirm(callId, allow or deny, message)`, sent as a
  tool-confirmation event. The deny message reaches the agent as the
  rejected result. Here the backend holds the call and the app approves it,
  so remote MCP tools *can* be approved one by one on this backend; they
  default to ask.
- Where the backend evaluates each call itself and denies one, the app
  cannot override it: the call shows as "Denied by policy" with the
  reason, and has no controls.
- Custom tools are the app's own: they execute in the app, go through the
  store's decision like any other, and their results go back with
  `respond`.
- For app execution the stricter decision wins. For remote execution the
  store can gate only a call the backend is holding. Set `hold: 'held'`
  on `call.start` for that case. Set `hold: 'done-elsewhere'` for every
  other remote call. A legacy adapter without this field implies a hold
  only through an explicit backend `ask`. An unheld call never offers
  approval or Undo. Its result is recorded even in Ask mode.
- Supply the remote tool’s source, risk and effect on `call.start`. An
  unknown remote risk defaults to irreversible. Local tools with the
  same name never supply metadata, previews or execution for remote calls.

### 2.5 The app as an MCP server

The inverse direction: an outside agent drives the app.

- The app's backend hosts an MCP server whose tools are the app's
  registered tools (same names, descriptions and schemas) plus `ask_user`,
  `present_options` and `show_target`.
- When a tool call arrives for a signed-in person, the backend relays it to
  that person's open app over the app's own channel. In the app it enters
  the store as a call on an **external session**: `session.call(tool,
  input)` returns a promise of the result. The decision, marks, dock and
  results are the ones in section 1, attributed to the caller (1.11).
- The promise resolves with the tool's output, or rejects with the denial
  or failure, which the server returns to the caller as a tool error with
  the reason as text.
- When no app is open for the person, the relay opens the session with
  `openSession({ caller, unattended: true })`. By default nothing runs.
  Setting `policy.external.unattended` to `'read'` permits only plain reads
  with `effect: 'read'` and `risk: 'view'` that require no decision.
  Consequential reads, previews, writes and the built-in tools remain
  unavailable. The relay returns “The person is not available to approve
  this” for requests that cannot run unattended.
- Transport, authentication and the relay are the app's. The package
  defines the session contract and the UI.

### 2.6 What the UI promises, by backend

| | App can approve before it runs | Target highlights while forming | Undo |
| --- | --- | --- | --- |
| Messages API, app tools | Yes | Yes, with eager input streaming | When the tool has one |
| App as MCP client (2.3b) | Yes | Yes | When the app wraps one |
| API MCP connector (2.3a) | **No.** Shown as done | No | No |
| Managed Agents, ask-first tool | Yes | When the stream carries partial input | No (ran remotely) |
| Managed Agents, allowed tool | **No.** Shown as done | No | No |
| External agent through the app's MCP server | Yes | No (input arrives whole) | When the tool has one |

The pane never shows an Approve it cannot honour and never hides a call
that ran.

---

## 3. The pane → console link

### 3.1 Targets

A **target** is anything in the console that a call can point at. It has a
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

Ids are data, not DOM ids. State is stored against the id whether or not
anything with that id is mounted.

**One target per value.** A change points at the cell or field that shows
the value. A call that changes three values of a record has three changes
on three targets (and marks the row as their container). The first build's
single composite target per row is what put the new warehouse under the
order number.

### 3.2 The coordination API

1. **`AgentProvider`** holds the store (sessions, messages, calls, changes,
   grants, mode), the **registry** of mounted targets and **scopes**, the
   policy and the adapter. One per app, around both pane and console.

2. **Tools.** The app registers tools on the provider (`tools`) and from
   mounted pages with **`useAgentTools(tools)`**, so a form's fill tool
   exists only while the form does:

   ```ts
   interface AgentTool<Input = unknown, Output = unknown> {
     name: string;                         // 'reschedule_order'
     title: string;                        // 'Reschedule order', shown to the person
     description: string;                  // for the model
     input: JsonSchema;                    // validated by the store at call.ready
     risk: RiskClass;
     effect: 'read' | 'preview' | 'write';
     source?: { kind: 'app' } | { kind: 'mcp'; server: string };
     /** Targets named by input that may still be incomplete. Drives the Looking mark. */
     targets?(input: Partial<Input>): string[];
     /** One line in the person's words: "Move MP-58153 to Gdańsk · promise 14 Nov". */
     describe?(input: Input): string;
     /** The dry run. What would change, with the values read now. Writes nothing. */
     preview?(input: Input): AgentChange[] | Promise<AgentChange[]>;
     /** The app's own write path. Rejects with an Error whose message is shown. */
     run?(input: Input, ctx: { changes: readonly AgentChange[]; signal: AbortSignal }): Promise<Output>;
     undo?(input: Input, ctx: { changes: readonly AgentChange[] }): Promise<void>;
     /** Consequential tools: what happens, in a sentence. */
     consequence?(input: Input): string;
     /** Irreversible and physical tools: open the app's own flow. Never performs it. */
     handoff?(input: Input, ctx: { callId: string }): void;
     /** The app's own editor for Edit, instead of the generated form. */
     edit?(input: Input): Promise<Input | undefined>;
   }
   ```

   A `write` tool on console data must have `preview`. A write tool with an
   outside effect only (send an email) has no changes; its approval shows
   its parameters and its consequence. A tool with `handoff` has no `run`:
   the guarded control or the app's own flow reports the outcome with
   `store.completeHandoff(callId, 'done' | 'dismissed' | { outOfDate })`.

3. **`<AgentTarget id label>`** wraps anything. It renders one element
   (`div` by default, `as` to change it, or `render` for a component that
   must own its root), registers the node, and draws the mark, the ghost
   and the badge. **`useAgentTarget(id, { label })`** is the hook form for a
   component that spreads props onto its own element:

   ```tsx
   const target = useAgentTarget(`orders/${order.id}`, { label: `Order ${order.id}` });
   <Row {...target.props} />   // ref, data-agent-target, data-agent-state, aria-describedby
   target.state                // 'idle' | 'looking' | 'proposed' | 'preview' | 'applying' | 'changed'
                               //   | 'conflict' | 'failed' | 'question' | 'evidence'
   target.change               // the AgentChange, for a ghost value the component draws itself
   target.ghost                // the value to draw in place, when there is one
   ```

4. **`data-agent-target` / `data-agent-state`** attributes are the lowest
   layer. The family stylesheet styles `[data-agent-state]` anywhere, so
   plain HTML, Tailwind or a third-party grid can be marked by setting two
   attributes; registration then happens with `registerAgentTarget(id,
   node)`.

**`AgentScope`** (`<AgentScope id="orders" read reveal>` or
`useAgentScope('orders', { read, reveal })`) owns a region that can contain
targets that are not mounted: a virtualised list, a paginated table, a
collapsed section, another tab, another route. `read(id)` returns the
current value for compare-and-set and for the diff. `reveal(targetId)`
makes the target mountable and returns the outcome:

```ts
type RevealResult =
  | { status: 'shown'; node: HTMLElement }
  | { status: 'hidden'; reason: string; unhide: () => void } // "Hidden by the Status filter" · Show anyway
  | { status: 'gone'; reason: string };                         // "MP-58214 was deleted"
```

### 3.3 Under a virtualised DataGrid

`DataGrid` virtualises any page over 200 rows, and also paginates, sorts and
filters. The registry treats mounting as a cache, never as truth:

- **State lives in the store, keyed by id.** A row that scrolls out unmounts
  and unregisters its node; the call, the change and its state stay. When
  the row remounts, `useAgentTarget` reads the state and the mark is back
  on the first paint.
- **Counting what is out of view.** The scope renders an edge hint at the
  top and bottom of its scroll region, as an overlay on the scrollport:
  "2 proposed above ↑" / "1 below ↓", from the ids in the store whose nodes
  are absent or outside the scrollport. Pressing it reveals the nearest.
- **Reveal.** Pressing a call's row in the pane calls the scope's `reveal`.
  For DataGrid: find the row's index in the sorted-and-filtered rows; if
  absent, return `hidden` with the filter that hides it; if on another
  page, change page; then scroll the virtualiser to the index (`block:
  'center'`), wait for the row to register, then focus.
- **Sorting** may move a target; ids are stable.
- **Hidden columns** reveal as `hidden` ("The Promised column is hidden ·
  Show column").
- **Narrow layout.** Below the grid's narrow breakpoint rows become a list;
  row and cell targets resolve to the list item and the labelled value
  inside it. The same ids work.
- **Rows that stop matching.** A row the agent has just changed may no
  longer match the view's filter or sort. The scope **keeps it where it
  is**, marked *Changed*, with "No longer matches *Late*" in its badge,
  until the person changes the view or leaves it. A change the person just
  approved must not vanish as its reward. `AgentScope` provides the list of
  ids to retain (`scope.retained`); the collection honours it the same way
  it would honour a row the person had just edited.

### 3.4 Target states and how each is marked

One edge, one badge. The edge says *something here concerns the agent*; the
badge says what, with a glyph and a word. Nothing else is added: no hatch,
no second bar, no tint over text.

| State | Meaning | Edge | Badge (glyph + word) |
| --- | --- | --- | --- |
| `looking` | A call naming this target is forming | Hairline, dotted | none |
| `proposed` | A call awaits the person; nothing changed yet | Regular stroke, solid. Ghost value in place | ✦ "Proposed" |
| `preview` | A dry run is being shown; nothing will change unless applied | Regular stroke, dashed. Ghost value in place | `eye` "Preview" |
| `question` | The agent is asking about this | Regular stroke, solid | ? "Question" |
| `applying` | The tool is running | Regular stroke, solid | spinner "Applying" |
| `changed` | Changed by the agent this session | **No edge** after it settles | ✦ "Changed" (badge only; machine: "Changed by Assist") |
| `conflict` | The value moved since the agent read it | Regular stroke, dashed, `warning-text` | ⚠ "Changed since" |
| `failed` | The tool failed | Regular stroke, solid, `danger-text` | ⚠ "Not applied" |
| `evidence` | Cited by a reply | Hairline, solid | numbered chip matching the citation |
| `located` | Transient: pointed at from the pane, or just reached | Strong stroke; steps out by `--able-space-xxs` | unchanged |

- **Technical kits** draw the edge as four corner brackets; **friendly
  kits** as an outline following the target's radius. This follows
  `--able-structure`, not a kit branch. Machine kits always use brackets
  and never a fill: fills are reserved for live state.
- The edge is `outline` or an absolutely positioned pseudo-element outside
  the focus ring's offset. The badge is absolutely positioned in the
  outline gap at the inline-end block-start corner. Neither is in flow.
- A **container** (a row whose cells are targets, a section whose fields
  are) takes the hairline edge only and no badge; its children carry the
  state. This replaces the first build's row brackets around cell bars.
- `located` lasts while the pointer rests on the matching row in the pane,
  or focus is on it, or for the target's own focus after a reveal. It is
  never timed.
- Every state differs in **line style, glyph and word**, not only colour.

### 3.5 Zero layout shift

**The rule.** This is the system's
[layout stability rule](DESIGN_LANGUAGE.md#layout-stability) applied to
everything the agent draws. Between any two of these states, on any component, no
element's border box changes size or position: idle, looking, proposed,
preview (any option), question, applying, changed, conflict, failed,
located, and back to idle. The mechanisms allowed are: `outline`,
`box-shadow`, `background`, pseudo-elements and overlays that are
absolutely positioned or in the top layer, space the component already
reserves in its idle state, and `transform`/`opacity` for motion. Inserting
an element in flow, changing a font metric, a border width, padding or a
line count is not allowed.

Layout may change when a tool **runs**, because data changed; that goes
through the component's normal update path, exactly as if the person had
made the edit.

**The ghost value.** A proposed or previewed value is drawn *in the box of
the current value*. The current value keeps its box (it becomes invisible,
not removed), and the ghost is laid over that box, clipped to it with an
ellipsis, in `agent-text`. The old value is one hover or focus away in the
tether and is always in the pane. For screen readers the control's own
value is unchanged and its description carries the proposal (6.3).

How each component type does it:

| Target | Mark | Ghost value | Controls |
| --- | --- | --- | --- |
| **TextField, NumberField, TextArea** | Edge around the whole field (label, control, help). Badge at the label line's end, in the outline gap | The control's `ghostValue` prop (9.1): drawn inside the input's text box over the real value, which is unchanged. An empty field shows the ghost like a filled value in `agent-text`, not like a placeholder. TextArea ghosts are clipped to the current rows | Tether below the field's block-end edge |
| **Select, ComboBox, DateField** | As above | `ghostValue` on the value display; the listbox is untouched | Tether |
| **Switch, Checkbox, Radio, SegmentedControl, Slider** | Edge around the control and its label | The proposed position drawn as a dashed thumb, tick or segment outline by a pseudo-element; the real one stays | Tether |
| **InlineEdit** | Edge around the value's box | `ghostValue` previews the suggestion at rest and can hint in an empty editor. Editing starts from the committed value. Leaving the draft untouched never saves the suggestion. Accept the proposal through the tether, or type a manual edit | Tether |
| **PropertyList row** | Hairline edge on the row; the `dd` value is the target | Stacked in the `dd`'s box: the real value invisible, the ghost over it, one line, ellipsis. A multi-line value (an address) ghosts only the line that differs, by span | Badge in the row's existing action slot when the list has one; otherwise in the outline gap |
| **DataGrid / Table cell** | Hairline edge inside the cell's padding box | Same stacking, in the cell's content box. The row's height and the column's width never change; a longer value elides | Badge is not a tab stop; Shift+F10, the context menu or a click on the badge opens the tether (3.7) |
| **DataGrid row** | Hairline edge inset in the row, covering the sticky first column | Per cell | The first proposed cell's tether |
| **Row added** | An insertion line: a 2 px rule in `agent-edge` between two rows with a "+1" badge, as an overlay on the grid's scrollport | None in the grid. The new row's values are in the pane and the tether | Tether on the badge. The row appears when the call runs |
| **Row removed** | Edge on the row; a line through its content drawn by a pseudo-element; text dims to `secondary-label` | n/a | Tether. The row leaves when the call runs |
| **DataGrid column** (hide, sort, reorder) | Edge on the header | The header shows its proposed sort glyph as a ghost in the glyph's reserved slot | Tether on the header |
| **Machine Readout, SetpointEditor** | Brackets. Never a fill | The proposed setpoint is drawn in the editor's existing *draft* slot, in readout type with its unit; readouts reserve width for their range already. The live process value is never ghosted | No tether. The dock's "Review on screen" is the only way forward |
| **Machine tag** (EquipmentTile, AlarmList row) | Brackets only | None: tags are explained, not changed | None |
| **Chart** (Charts, TrendChart) | A band over a time range, a marker on a point, or a horizontal line at a value, as SVG inside the plot area | A proposed limit or setpoint is a dashed line with its value at the axis; a previewed series is dashed. The plot's scales do not change for a preview; a value outside them is shown pinned to the edge with its number | Tether anchored to the band's label |
| **Whole section** (Surface, FormSection, marketing Section) | Edge at the section's edge; badge beside its heading in the outline gap | None; contents carry their own | Tether at the heading |
| **Toggle of a whole view** (billing period, a tab) | Edge on the control | The control's ghost (dashed segment). Dependent values (prices) are separate targets with their own ghosts | Tether |
| **Locker / map item (kiosk)** | Friendly outline; static at expression 0 | None | None |

Other rules:

- **Reserved slots only.** Help text may be used for an agent line only if
  the field already shows help text of at least that many lines in its
  idle state. Otherwise the line goes in the tether.
- **Widths.** A ghost is clipped to the current value's box. The component
  does not grow to fit it. Tabular figures are used wherever the real value
  uses them.
- **The tether and the dock's request are overlays.** A request is laid
  over the foot of the thread (4.6); it does not resize the thread, the
  composer or the pane. The thread keeps `scrollbar-gutter: stable`.
- **The pane itself.** Opening the docked pane resizes the console once,
  by the person's action, like any SplitPane. Nothing the *agent* does
  opens, closes or resizes it.
- **The gate.** `tools/layout-shift` runs every `AgentTarget` story and
  every journey through each state and fails on any moved or resized box
  outside the element whose data actually changed. It is part of "done"
  for sections B and D (9.2).

### 3.6 Inline diff

`AgentDiff` renders a change's `before` and `after` wherever there is room
for both: the dock, the tether, the options table.

- `<del>` holds the old value (strikethrough in `tertiary-label`, which
  still meets 4.5:1), `<ins>` the new (`label`, weight +1 step, no
  underline). Between them a direction arrow that flips in RTL.
- Screen readers do not announce `del`/`ins` reliably, so each half carries
  a visually hidden prefix from the catalogue: en "Current 72 °C, proposed
  66 °C"; de "Aktuell 72 °C, vorgeschlagen 66 °C". For a change already
  made: "Was 72 °C, now 66 °C" / "Vorher 72 °C, jetzt 66 °C".
- Values are formatted by the caller (`display`) or by `Intl.NumberFormat`
  / `machineNumbers(locale)` from `value`, `unit` and `precision`, so
  German gets "64,5 °C". Units are secondary type, never dropped.
- Optional `delta` ("6 °C lower" / "6 °C niedriger").
- **Only what differs.** A record-level change lists one diff per value
  that changes; unchanged values are not repeated. Long text diffs by word,
  capped at three lines with "Show full change".
- Strikethrough is never the only cue: order, the hidden prefix and the
  arrow carry it in forced colours and to readers.

### 3.7 The tether

The tether is the agent's control beside a target: a small non-modal
popover anchored to the target's block-end inline-start corner, in the top
layer. It replaces the first build's marker popover.

- **Placement.** Below the target, start-aligned, offset by the outline
  gap; it flips above when there is no room. It never overlaps the target's
  own value. It is one line where it can be:

  ```
  ✦ Gdańsk · 14 Nov   was Rotterdam · 12 Nov     [ Approve ]  [ Skip ]  [ ⋯ ]
  ```

  The menu holds Edit, Why (the agent's reason), "Always allow…" and "Open
  in Assistant". For an external caller the line starts with its name.
- **Only one is open.** The open tether belongs to the target that is
  located, focused or hovered, or, when a group first arrives and the pane
  is closed, to its first target. Every other target shows its badge only.
- **Reaching it.** The badge is a real button (24 px hit target minimum,
  48 px in machine kits) placed after the target in DOM order; Enter opens
  the tether and moves focus into it; Escape closes it and returns to the
  target. In grid cells the badge is not a tab stop: Shift+F10 or the
  context menu on the cell opens the tether, and the cell's description
  says so. A pointer click on the badge works everywhere.
- **By state.** Proposed: Approve · Skip · menu. Preview: "Preview ·
  *option*" and Apply · Dismiss. Question: the question and its choices.
  Changed: "Changed by Assistant, 10:24 · was Rotterdam" and Undo.
  Conflict: Keep mine · Use suggestion. Failed: the message and Retry.
- **Machine kits have no tether.** The badge is a label, not a button; the
  dock and the operator screen's own review are the controls.

### 3.8 Moving between the two

**Pane → console.**

- Pressing a call's row (or Enter on it) reveals its target through its
  scope, scrolls it into view (`block: 'center'`, instant at expression 0
  and under reduced motion), focuses it and marks it `located`. If the
  pane is a modal Sheet, it first collapses to its peek, so the console is
  not inert.
- **Pointing:** while the pointer rests on a row or focus is on it, its
  target (if visible) is `located`, without moving anything. Off-screen
  targets light the scope's edge hint instead.
- Reveal outcomes other than `shown` are shown in the row: "Hidden by the
  *Status* filter · Show anyway", "On page 3", "MP-58214 was deleted".

**Console → pane.**

- "Open in Assistant" in the tether's menu focuses the call in the dock.
- **Back:** `Mod+.` from a focused target goes to its call; from anywhere
  else in the console it goes to the dock when something is awaiting, and
  otherwise to the composer; from the pane it returns to the last focused
  console element. The pane is a `complementary` landmark, so **F6 /
  Shift+F6** cycles to and from it and restores the last focused element
  inside it.
- After Approve or Skip in the tether, focus returns to the target. After
  a decision in the dock, focus moves to the next undecided row, or to the
  group's outcome line when none is left. Never to `body`.

---

## 4. Component inventory

All components follow the anatomy rules: root `able-Agent<Name>`, parts
`able-Agent<Name>-<part>`, data attributes for variants and states,
`@layer able.components`, logical properties, a forced-colours block, motion
tokens, `strings` for every word via `defineMessages`. Interactive parts are
React Aria. "Kits" below names only what changes; everything else follows
the tokens.

### 4.0 What changes from the first build

| First build | Now | Why |
| --- | --- | --- |
| `ProposalCard`, `ChangeList`, the 24-change review Sheet | **Cut.** Replaced by `AgentCall` and `AgentCallGroup` in the dock | The unit is the tool call. One row per call, one primary button, no checkboxes |
| `AgentSteps`, the `step` message role | **Cut.** Read calls and notes in the thread are the steps | One account of the work, not two |
| `AgentStatus` in the pane header | **Merged** into `AgentDock` (the status line) and `AgentLauncher` | One status, next to where the person acts |
| `AgentActivity` (a Timeline in the menu) | **Merged** into the thread as the trail and the run summary | Undo sits where the work is shown |
| `AgentMarker` and its review popover | **Reshaped** into the badge and `AgentTether` | One line beside the target, never over it |
| `AgentOffscreenHint` | **Merged** into `AgentScope` (its edge hints) | Not a component an adopter places |
| `MachineProposal` | **Reshaped** into `MachineHandoff`: a tenth of the content | The operator screen is the one place the facts live |
| Target states `suggested`, `applied`, `rejected`, `stale`; `review()` and "reviewed" | **Reshaped** to `looking`, `proposed`, `preview`, `question`, `applying`, `changed`, `conflict`, `failed`, `evidence`. No "reviewed" | States follow the call's life; nothing asks to be ticked off |
| — | **New:** `AgentDock`, `AgentCall`, `AgentCallGroup`, `AgentQuestion`, `AgentPreview`, `AgentModeSwitch`, `AgentPermissions`, `AgentLauncher`, `AgentSessionBar` | Modes, tool calls, questions, previews, external agents |
| `AgentPane`, `AgentThread`, `AgentMessage`, `AgentComposer`, `AgentTarget`, `AgentScope`, `AgentDiff` | **Reshaped** (below) | |
| `StreamingText`, `SuggestedPrompts`, `AgentSources` | **Kept** | |

### 4.1 `AgentPane`

**Purpose.** The assistant's home beside the console.
**Anatomy.** Header (agent name; `AgentSessionBar` when an external agent
is connected; menu: New conversation, Permissions, Close) · `AgentThread` ·
`AgentDock` · `AgentComposer`. A `complementary` landmark named by the
agent's name.
**Placement** (`placement` prop), unchanged in kind:

- `dock` (default ≥ 45 rem): the secondary side of a `SplitPane`, or a pane
  in `PaneLayout`. The pane does not own layout; it fills what it is given.
- `sheet` (< 45 rem, or chosen): a `Sheet edge="end"` (`bottom` on phones).
  Because a modal Sheet makes the console inert, the sheet has a **peek**:
  non-modal, at the block-end edge, showing the status line and **what the
  agent needs now**: "Reschedule 3 orders?" with Approve 3 and Review. The
  peek never shows the person's own message back to them.
- `concierge` (marketing): a launcher at the block-end, inline-end corner
  opening a non-modal panel.
- `region` (machine): a fixed region in the operator screen's detail area,
  opened by an **Assist** soft key; never overlays the process view or the
  status bar; never opens by itself.

**States.** Empty (what it can do here, suggested prompts, the current
mode) · conversation · working · needs you · paused · offline · error · no
permission ("Assistant can't see Billing. Ask an admin to turn on access.")
· limited by policy (machine: "Explain only while an alarm is active").
**Props.**
```ts
interface AgentPaneProps {
  label?: string;                      // "Assistant"
  placement?: 'dock' | 'sheet' | 'concierge' | 'region';
  isOpen?: boolean; defaultOpen?: boolean; onOpenChange?(open: boolean): void;
  prompts?: readonly SuggestedPrompt[];
  emptyState?: ReactNode;
  unavailable?: string;                // a reason replaces the composer
  shortcut?: boolean | { key?: string }; // Mod+. ; ignored in machine kits
  strings?: Strings<'agentPane'>;
}
```
Removed: `launcher` (use `AgentLauncher`). The "Read replies only when
complete" item leaves the menu; it is a prop on the provider
(`announce: 'paragraphs' | 'end'`), an app setting, not a per-conversation
one.
**Keyboard.** F6 in and out; `Mod+.` when `shortcut` is on; Escape in a
Sheet closes it (after Stop). Opening moves focus to the composer, or to the
dock's first control when something is awaiting; closing returns it to the
launcher.
**Kits.** Technical: hairline separator, square. Friendly: rounded inner
surface, `--able-surface-raised`. Marketing: concierge with spring enter at
expression 1. Machine: region, 48 px targets, no shortcuts, no motion
beyond the spinner.

### 4.2 `AgentThread`

**Purpose.** The conversation and the work, oldest first, scrolled to the
end.
**Anatomy.** A labelled `section` ("Conversation") containing, in order of
occurrence: one `article` per message; `AgentCall` lines for calls that ran
or were decided; a run summary per finished Auto run. A "Jump to latest"
button appears in a reserved slot when the person has scrolled up while new
content arrives; the thread never moves the scroll position while the
person is reading. The scroll container is not a tab stop when its content
has focusable parts.
**Screen reader.** Not a live region (6.1). Each `article` is labelled
"Assistant, 10:24" / "You, 10:23" / "Claude Desktop, 10:25" and has
`aria-busy` while streaming.
**Kits.** Density follows purpose; machine shows the last exchange and any
call, with history behind "Earlier".

### 4.3 `AgentMessage`

**Roles.** `user` (inline-end bubble in friendly kits, plain block with a
"You" overline in technical) · `agent` (full-width prose with the author's
name at headline weight) · `notice` (a quiet line with a timestamp). The byline
sits outside the user bubble. The pane title carries the agent mark.
**Anatomy.** Overline (who, time) · body (`StreamingText`) · attachments ·
sources (4.14). Copy and Retry appear on hover or focus of the message, in
its overline row's reserved end slot; they are not a row of their own.
**States.** streaming · complete · stopped ("Stopped") · cut off (with
Continue) · declined · failed (what happened, whether anything changed,
Retry) · queued ("Sends when Assistant finishes · Cancel").
**Props.** `{ role, author?, time, dateTime, status?, children | text, sources? }`.
Removed: the `step` and `error` roles and the `actions` prop.

### 4.4 `StreamingText`

Unchanged. Text arriving in pieces; a safe Markdown subset (paragraphs,
lists, emphasis, inline code, code blocks, links; no raw HTML, no images);
a caret at the end while streaming that does not blink (2.2.2). Expression
0: text appears as it arrives. 0.5: each new word fades in over
`--able-duration-short`. 1: words fade and rise by
`calc(var(--able-motion-distance) * 0.15)`. Reduced motion: as 0.
`{ text: string; isStreaming: boolean; onComplete?(): void }`.

### 4.5 `AgentComposer`

**Purpose.** Ask, attach, choose the mode, and see what the agent can see.
**Anatomy.** Context chips (a `TagGroup` labelled "Assistant can see", each
removable) · `TextArea` (auto-grows to 6 lines, then scrolls inside a
reserved maximum) · a foot row: attach (`FileUpload` trigger) ·
`AgentModeSwitch` · Send/Stop (one slot, TextMorph `reserve`).
**States.** Empty · typing · working (Stop) · queued · answering (a `text`
question: the label is the question) · redirecting (a call is awaiting:
placeholder "Or tell Assistant what to do instead") · uploading · upload
failed · offline · external ("Driven from Claude Desktop": no field) ·
unavailable.
**Keyboard.** Enter sends, Shift+Enter new line; Escape stops while
working; Backspace at the start of an empty field focuses the last chip; Up
in an empty field recalls the last message.
**Screen reader.** The field is labelled "Message Assistant" (or the
question); the chips group is its description ("Can see: Orders filtered
by Late and Rotterdam, 3 selected rows"); the mode is part of it ("Mode:
Assist").
**Props.** `{ context?; onContextChange?; accept?: string; placeholder?; input?: 'text' | 'prompts'; strings? }`.
**Kits.** Machine: `input="prompts"` by default (operators choose from
suggested questions; a text field is offered only when a keyboard is
present), no attachments, the mode shown as a label when there is only one.

### 4.6 `AgentDock`

**Purpose.** The one place where the agent needs the person, and the one
status line.
**Anatomy.** Status line (spinner or state glyph · word, TextMorph in a
reserved width · count in Auto · Pause/Resume in Auto, in a reserved slot)
· **one request**:
an `AgentCallGroup`, an `AgentQuestion`, an `AgentPreview` or a
`MachineHandoff`. When several requests are waiting (an approval and then a
question from a second session), the dock shows the oldest with "1 more
after this" beside the heading.
**Behaviour.** The status line is a row of fixed height above the composer
that is always there. A request is laid **over the foot of the thread**,
anchored to that row, with a maximum block size of half the pane; taller
content scrolls between the heading and the pinned decision row. In a
short pane the heading scrolls too, leaving room to edit the fields. The
thread's box and the composer's box stay fixed when a request arrives or
leaves. The thread adds end padding equal
to the request's height, so its last lines can scroll clear, and what a
person is reading further up does not move. When a request is resolved it
leaves the dock and its record appears in the thread at the point it
happened.
**Screen reader.** A `region` named "Assistant needs you" while it holds a
request. The status line is the pane's one polite live region (6.1).
**Props.** None in normal use (it reads the store). `status?: ReactNode`
replaces the line for hosts that supply their own run state.

### 4.7 `AgentCall`, `AgentCallGroup`

**Purpose.** A tool call in any state (1.4), and a set of parallel calls
decided together (1.5).
**Anatomy of a call.** State glyph · title (`tool.describe(input)`, or the
tool's title while forming) · source label · `AgentDiff` per change (only
what differs) · reason (one line) · outcome or error · Disclosure
"Details": parameters as a key–value list (streaming while forming) and the
raw result. In the thread a finished call is one line; the diff is behind
the Disclosure.
**Anatomy of a group.** Heading in words ("Assistant wants to reschedule 3
orders") · caller, when external · rows · consequence, when consequential ·
footer: **Approve *n*** (split button with the grant) · **Deny all** · the
outcome line once decided ("2 updated · 1 skipped · Undo").
**Row interaction.** A row is one focusable item in a `GridList`: Enter or
a press reveals its target; its one action is **Skip** (or **Restore**),
reached with Tab. Arrow keys move between rows and point at each target in
turn.
**States.** forming · awaiting · hand-off · running · done · failed ·
conflict · denied · cancelled · done elsewhere · expired (external caller
stopped waiting) · out of date (machine).
**Props.**
```ts
interface AgentCallProps {
  call: AgentCallRecord;            // from the store
  density?: 'line' | 'full';        // line in the thread, full in the dock
  strings?: Strings<'agentCall'>;
}
interface AgentCallGroupProps {
  calls: readonly AgentCallRecord[];
  heading?: string;                 // default: built from tool titles and counts
  onDecide?(decisions: Record<string, CallDecision>): void;   // default: the store
  strings?: Strings<'agentCall'>;
}
type CallDecision =
  | { decision: 'approve'; input?: unknown; grant?: GrantRequest }
  | { decision: 'deny'; reason?: string };
```
**Kits.** Technical: dense rows, mono for ids and tool names in Details.
Friendly: roomier, diff on its own line. Machine: never more than one call
at a time; uses `MachineHandoff` for physical tools.

### 4.8 `AgentQuestion`

**Purpose.** `ask_user` (1.6).
**Anatomy.** Question (a heading) · optional context line · the answer
control by kind (buttons, CheckboxGroup, the composer, a short form) ·
**Skip**. With a target, the same choices in that target's tether.
**Keyboard.** Choices are buttons in reading order; nothing is preselected
or focused by the agent. In a form, Enter in the last field continues.
**Props.**
```ts
interface AgentQuestionProps {
  call: AgentCallRecord;            // an ask_user call
  onAnswer?(answer: AgentAnswer): void;   // default: the store
}
type AskUserInput = {
  question: string;
  context?: string;
  kind: 'choice' | 'multi' | 'text' | 'form';
  options?: { id: string; label: string; detail?: string; preview?: { tool: string; input: unknown } }[];
  fields?: { id: string; label: string; type: 'text' | 'number' | 'date' | 'select' | 'switch'; options?: string[]; required?: boolean }[];
  allowOther?: boolean;             // default true for choice and multi
  target?: string;
};
```

### 4.9 `AgentPreview`

**Purpose.** `present_options` (1.7): compare parameter sets on the console
without applying any.
**Anatomy.** Title · `SegmentedControl` as a radio group (Current, then each
option; more than four options become a `Select`) · comparison table (rows:
the values that differ; columns: Current and each option). The chosen
option has a tint in friendly kits and a frame in technical kits. When
the table is present, summaries and recommendations appear in the picker.
The footer contains **Apply
*option*** · **Adjust…** · **Dismiss**.
**States.** showing an option · showing Current · adjusting (the option's
parameter form, preview following) · applying · applied ("Applied Gdańsk ·
Fri · Undo") · dismissed · partly out of date (a previewed target was
edited: "1 value changed since; preview updated").
**Props.**
```ts
interface AgentPreviewProps {
  call: AgentCallRecord;            // a present_options call
  defaultOption?: string;           // default: the agent's recommended option, else Current
}
type PresentOptionsInput = {
  title: string;
  options: { id: string; label: string; summary?: string; calls: { tool: string; input: unknown }[] }[];
  recommended?: string;
};
```
**Kits.** Machine: Apply reads "Review *value* on screen" and is the
hand-off. Marketing: the table is replaced by the summary lines.

### 4.10 `AgentModeSwitch`, `AgentPermissions`

**`AgentModeSwitch`.** A menu button in the composer's foot showing the
current mode by name ("Assist ▾"); the menu lists each available mode with
one line saying what it means here ("Auto · Reschedules and reassigns
orders without asking. Still asks before emailing customers."). The lines
are built from the tools the app registered, so they are true. Choosing
Auto for the first time in a conversation opens a short `AlertDialog`
naming what will run without asking, with Cancel focused. The switch is a
`SegmentedControl` instead when the composer is wide enough for it.
`{ modes?: readonly AgentMode[]; strings? }` (defaults from the provider).

**`AgentPermissions`.** A popover from the pane menu: the mode; "Runs
without asking" (grants, each with its tool, scope, caller and duration,
and **Revoke**; then remote servers that execute by themselves, 2.3a);
"Always asks" (consequential tools); "Hands back to you" (irreversible and
physical tools). **Revoke all** at the foot. Read-only when there is
nothing to revoke.

### 4.11 `AgentTarget`, `useAgentTarget`, `AgentScope`, `AgentTether`

Specified in section 3. Props sketch:
```ts
interface AgentTargetProps extends HTMLAttributes<HTMLElement> {
  id: string; label: string;          // label: "Postcode", used in the pane and announcements
  as?: 'div' | 'span' | 'section' | 'li' | 'td';
  badge?: 'auto' | 'none';            // none: the host places <AgentBadge id> in a slot it already has
  container?: boolean;                // hairline only; children carry the state
  region?: { from: number; to: number }; // chart band
  focusTarget?: () => HTMLElement | null; // what a reveal focuses; defaults to first focusable, else self
  ghost?: 'auto' | 'none';            // auto: stack the ghost over the children's box; none: the child draws it (ghostValue)
}
```
`AgentTether` is rendered by the target; adopters do not place it. The
hidden description node (`aria-describedby`) is rendered by the provider in
a portal, one per target with a state.

Removed: `marker` (`pin | bar`), `AgentMarker`, `dense` (derived from `as`).

### 4.12 `AgentLauncher`

**Purpose.** The button that opens the pane, and the agent's presence when
the pane is closed.
**Anatomy.** Agent glyph · name · one of: nothing; a spinner and a short
status while working ("5 of 12"); a count Badge when something awaits the
person. A menu when a run is active: Pause/Resume, Stop, Open.
**Behaviour.** Width is reserved for its widest state so the top bar never
moves. The count is announced through the pane's live region, not by the
button changing name mid-focus.
**Props.** `{ label?; iconOnly?: boolean; strings? }`.

### 4.13 `AgentSessionBar`

**Purpose.** Who else is driving (1.11).
**Anatomy.** Caller name · "via MCP" · a status dot with the word
("Connected", "Paused", "Waiting for you") · Pause · Disconnect. With more
than one session, a `SegmentedControl` of sessions above the thread.
**Props.** `{ session: AgentSession; strings? }`.

### 4.14 `AgentSources`

Kept. Inline numbered references in the text (a small chip "1" with the
name "Source 1: Event log 08:17") and a list under the message: icon by
kind, title, detail, and for console sources the row itself reveals the
target, which is marked `evidence` with the same number. External sources
are links (`external` icon, new tab with the usual announcement).

### 4.15 `SuggestedPrompts`

Kept. A labelled group of two to four soft buttons, each a whole request,
contextual to the page. Pressing sends it. On machines these are the main
input.

### 4.16 `MachineHandoff`

**Purpose.** A physical call on an operator screen: propose here, confirm
there.
**Anatomy.** Tag and label ("Barrel zone 3 · Setpoint") · `215 °C → 205 °C`
in readout type with unit and delta ("10 °C lower") · one line of reason ·
one line of readiness · **Review on screen** · **Dismiss**. Nothing else.
Limits, the live process value and interlocks are on the operator screen's
review and are not repeated here.
**Readiness line.** "Ready to review" · "Blocked: Automatic mode is off" ·
"Out of date: zone 3 is in manual" · "Out of date: connection lost". It
comes from the tool's `check`, re-run whenever the plant state changes.
**Confirm.** On the operator screen, in the existing review, with the
screen's HoldToConfirm or ArmedAction, labelled with the value ("Hold to
apply 205 °C"). "Review on screen" navigates only when pressed, opens the
review with the value in the editor's draft, and focuses the review's
heading.
**States.** ready · blocked · out of date · in review · applied by operator
· dismissed.
**Props.** `{ call: AgentCallRecord; strings? }`.
**Kits.** Technical machine: brackets, mono tag, no tint. Friendly machine
(kiosk): not used; the kiosk agent explains and points only.

### 4.17 `AgentDiff`

Kept (3.6). `limits` leaves its props (it was the machine range bar, now
gone from the pane).

### 4.18 Headless core

`AgentProvider`, the store, `useAgent()`, `useAgentTools`, `useAgentScope`,
`useAgentTarget`, `registerAgentTarget`, `createScriptedAgent`, and the
types.

```ts
type AgentMode = 'ask' | 'assist' | 'auto';
type CallStatus =
  | 'forming' | 'awaiting' | 'handoff' | 'running' | 'done'
  | 'failed' | 'conflict' | 'denied' | 'cancelled' | 'expired';

interface AgentCallRecord {
  id: string;
  sessionId: string;
  turnId: string;                       // calls of one turn form a group
  tool: string;
  source: { kind: 'app' } | { kind: 'mcp'; server: string } | { kind: 'backend'; name: string };
  executes: 'app' | 'remote';
  hold?: 'held' | 'done-elsewhere';
  caller?: { name: string; via: 'mcp' };// external sessions
  input?: unknown;                      // complete and valid, or undefined while forming
  partial?: unknown;                    // best-effort parse of the input so far; never executed
  status: CallStatus;
  decision?: 'run' | 'ask' | 'handoff' | 'refuse';
  decidedBy?: 'mode' | 'grant' | 'person' | 'policy' | 'backend';
  risk: RiskClass;
  changes: readonly AgentChange[];      // from the tool's preview
  output?: unknown; error?: string; denial?: string;
  runId?: string;
  effect?: 'read' | 'preview' | 'write';
  targets?: readonly string[];
  previewOnly?: boolean;          // dry run awaiting a possible Apply
  current?: Readonly<Record<string, AgentValue>>; // changed targets at review
  outOfDate?: string;             // why the guarded review was invalidated
  inReview?: boolean;             // host control is reviewing the hand-off
  confirmed?: boolean;            // backend accepted the hold decision
  undone?: boolean;
  undoUnavailable?: string;
  skipped?: boolean;              // restorable while the group is open
  parentId?: string;              // originating comparison or split draft
  optionId?: string;
  options?: readonly AgentOption[]; // dry runs keyed by option id
  startedAt: number; endedAt?: number;
}

interface AgentChange {
  id: string;
  target: string;                 // 'orders/MP-58214/promised'
  label: string;                  // 'Promised'
  before: AgentValue; after: AgentValue;   // { value, display?, unit?, precision? }
  kind?: 'set' | 'add' | 'remove';
}

interface AgentGrant {
  id: string; tool: string; scope?: string;
  caller?: string;                // display name
  sessionId?: string;             // external connection identity
  duration: 'conversation' | 'always';
}

interface AgentPolicy {
  /** Can only restrict. */
  restrict?(call: AgentCallRecord): 'ask' | { refuse: string } | undefined;
  /** Explain-only, with the reason shown (machine alarm, no editing access). */
  blocked?: string;
  auto?: { scopes?: readonly string[]; maxCalls?: number };
  external?: { maxMode?: 'ask' | 'assist' | 'auto'; unattended?: 'none' | 'read' };
  /** May this tool be granted beyond one call? Default: reversible and below. */
  grantable?(tool: AgentTool): boolean;
}
```

#### Using the core

Import from `@able.online/design/agent`. Load `styles.css` or add
`styles/agent.css` after core and React. Put both surfaces inside one
provider:

```tsx
<AgentProvider
  adapter={adapter}
  tools={[rescheduleOrder, notifyCustomer, findLateOrders]}
  modes={['ask', 'assist', 'auto']} defaultMode="assist"
  policy={{ auto: { scopes: ['orders'] } }}
  grants={saved} onGrantsChange={save}>
  {children}
</AgentProvider>
```

The nearest kit sets the purpose. Unknown tools are refused. The app must
not register tools for alarm acknowledgement, shelving or mode changes on a
machine.

The [core types](../packages/design/src/agent/core/types.ts) define the
wire contract. `send({ text }, context)`, `respond(results, context)` and
`resume(context)` each return an async iterable of `AgentEvent`. The
context carries `signal`, `mode`, `context` (the attached items) and
`tools` (name, description and input schema). Use the backend's call id
in every event. Send partial JSON in `call.input.fragment`, the complete
parsed value in `call.ready.input`, then `turn.end.reason`. A result has
`id`, final `input` and `output` or `error`. A denial also carries
`denial`. A held remote call uses `confirm(id, 'allow' | 'deny', message?)`.
After confirmation, resume the stream and emit its `call.result`. For
malformed JSON emit `{ type: 'call.ready', id, error: 'Invalid JSON' }`.
The store rejects unsupported schema keywords, even in unused branches.
The supported subset includes type arrays, scalar `const` and `enum`,
`pattern`, `anyOf` and `oneOf`.

Use `context.conversationId` to distinguish conversations. On `reset`,
start fresh. Before sending the next user message, append
`context.pendingResults` as one group of tool results for interrupted
app calls. Each call receives exactly one result. Append `context.notices`
as updates to the conversation when a preview was later applied, a failure
retried or a write completed after its interrupted result was sent. Never
send those updates as additional tool results. Use `store.continue()`
after a cut-off to resume without adding a duplicate user message.

For example, a single scripted approval can drive both surfaces.

```ts
const adapter = createScriptedAgent([
  { type: 'call.start', id: 'move', tool: 'reschedule_order', executes: 'app' },
  { type: 'call.input', id: 'move', fragment: '{"order":"MP-58214",' },
  { wait: 500 },
  { type: 'call.ready', id: 'move', input: { order: 'MP-58214', days: 2 } },
  { type: 'turn.end', reason: 'tool_use' },
], {
  realtime: true,
  onRespond: ([result]) => [
    { type: 'text', delta: result?.error ?? 'The order will ship two days later.' },
    { type: 'turn.end', reason: 'complete' },
  ],
});
```

In a test, omit `realtime`, start `const task = store.send('Move the order')`
and call `adapter.advance(500)`. Wait for `store.getSnapshot().status` to
be `waiting`, then `await store.approve('move')` and `await task`. The
active send stays pending across the approval. A send while busy queues
the message. Use a separate adapter instance for each store.

- **Headless use** starts with `createAgentStore({ purpose, adapter, tools })`.
  Read `getSnapshot()` and subscribe with `store.subscribe(listener)`.
  `calls` is an array in stream order. Group by `turnId`, use `runId`
  across turns, and interleave with prose using `message.callIds`.
  `store.call(id)` reads a call. Use its local id for every UI action.
  If a script repeats an id the store makes a new local id and preserves
  the wire id in results. A remote `done` call ran elsewhere.
- **Modes and grants** start at Assist, or Ask if requested or forced.
  Set Auto explicitly after confirmation. List allowed scopes in
  `policy.auto.scopes`. Outside them an explicit grant is required. A reversible
  tool needs `undo` for automatic execution. The default cap is 50.
  `grant({ tool, scope?, caller?, sessionId?, duration? })` defaults to this
  conversation. `newConversation()` drops local conversation grants. Save only
  `duration: 'always'` entries across conversations, per signed-in person.
- **Reviews** use `skip(id)` and `restore(id)` while another call in the
  group is pending. `previewInput(id, input)` updates a pending dry run.
  `claim(target)` returns a release function for an editor. Call
  `refresh(target?)` after data changes. On a conflict, pass
  `{ useSuggestion: true }` only after showing the latest value.
  `handoff(id)` opens the host review. Its guarded action must check
  the interlocks and expected values again before committing.
- **Questions and comparisons** use `selectOption(id, optionId?)` for a
  live preview. Omit the option id to clear it. Custom fields can call
  `answerTarget(target, value)` on commit. For a single-call option use
  `previewOption(id, optionId, input)` while adjusting its parameters.
  Apply can open the guarded hand-off for a single physical action.
  Write and Undo handlers must use only `ctx.changes`. A draft can split
  around a claimed field and console edits remove targets from previews.
- **Marks** are available through `store.target(targetId)` or the
  `marks` map, with `state`, optional `call`, `change`, `source` and
  citation `number`. `useAgentScope` returns `{ show, retained, release }`.
  Pass the retained row ids to the collection and release them when the
  view changes.
- **Questions and previews** use `answer(id, answer)`, `selectOption(id,
  optionId?)` (omit the option for Current) and `dismiss(id)`. An Ask
  write has `previewOnly` and returns its preview result immediately.
  The person's Apply uses `approve(id)`. For `present_options`, use
  `applyOption(id, optionId, input?, { confirmed? })`.

- **In the console**, call `useAgentScope('orders', { read, reveal })` and
  register page tools with `useAgentTools`. `read(target)` returns an
  `AgentValue`. A tool's `run` must still compare the expected values
  atomically in the app's own write and commit all of the call's changes or
  none.
- **`useAgent()`** returns `mode`, `setMode`, `status`, `session`,
  `sessions`, `messages`, `calls`, `grants`, `offline`, and the actions:
  `send(text, context)`, `stop()`, `pause()`, `resume()`,
  `cancel(queuedId)`, `approve(callIdOrIds, { input?, grant? })`,
  `deny(callIdOrIds, reason?)`, `answer(callId, answer)`,
  `applyOption(callId, optionId, input?)`, `dismiss(callId)`,
  `undo(callIdOrIds)`, `grant(request)`, `revoke(grantId)`,
  `show(targetId)`, `locate(targetId?)`.
- `canApprove(ids)` and `canUndo(ids)` return `true` or a localised reason.
  Compare with `=== true`. The store checks again on commit.
- **Consequential** calls: `requiresConfirmation(callId)` and
  `consequence(callId)`; pass `{ confirmed: true }` to `approve` or `undo`
  only after the dialog.
- **Hand-offs:** call `completeHandoff(callId, outcome)` from the app's
  own flow or the guarded control, never from the pane.
- **External sessions** use `const session = store.openSession({ caller: {
  name: 'Claude Desktop', via: 'mcp' } })`, then `session.call(tool,
  input, { signal })` per incoming request. Aborting the signal expires
  that request. Use `session.pause()`, `session.resume()` and
  `session.close()`, or the store’s `pauseSession(id)`, `resumeSession(id)`
  and `closeSession(id)`. Grants belong to the connection id and end on
  disconnect. Completed writes retain Undo.
- **Targets:** `targetAttributes(targetId)` returns `ref`,
  `data-agent-target`, `data-agent-state` and `data-agent-located` for
  rows in `DataGrid.rowProps`; `waitForTarget(id)` when routing.
- **Tests and stories:** `createScriptedAgent([...events, { wait: 500 },
  ...more])` with `advance(ms)` and `now` for a virtual clock, and
  `createScriptedSession([{ wait: 500 }, { tool, input }]).play(session, signal?)`
  for an external caller.

---

## 5. Visual language

### 5.1 Identity

The agent is known by three things together: a **glyph** (`sparkle`), a
**word** (the app's name for it, "Assistant" by default) and an **agent
hue**. The glyph and word carry identity in forced colours and greyscale;
the hue only helps. An external caller is the same glyph with **its own
name** beside it; there are no avatars and no second hue.

**The agent hue** is its own colour, not the accent: the accent already
means "the one action" and "selection", and a proposal must not read as
either. Selection fills are never used inside the pane's requests (the
first build's accent-filled rows are gone).

- Seed: violet (OKLCH hue ≈ 295°). If that is within 32° of the kit accent,
  use the alternate seed, teal (≈ 195°). Never within 32° of any status hue
  in either scheme; in machine kits this is a hard check.
- An owner's accent override reruns the seed rule. `agent` on the kit
  chooses the hue (subject to the status check), or `agent: 'accent'`
  reuses the accent and relies on glyph, word and shape.
- Machine kits lower its chroma: a calm screen is grey. The agent there is
  a quiet bracket and the word "Proposed", never a fill.
- Status tones stay status: a failed call is danger, a conflict is
  warning, and the agent hue is never used for them.

### 5.2 Tokens

| Token | What it is | Solved to |
| --- | --- | --- |
| `--able-color-agent` | Badge fill, bracket strokes | 3:1 on every nested surface |
| `--able-color-on-agent` | Glyph and text on `agent` | 4.5:1 (7:1 high contrast) |
| `--able-color-agent-text` | The agent hue as text: ghost values, "Proposed", source labels | 4.5:1 on every surface (7:1 high) |
| `--able-color-agent-subtle` | The settle wash when a value has just changed; agent chips | Alpha solved so `secondary-label` keeps 4.5:1 on it |
| `--able-color-agent-edge` | The edge of a marked target | 3:1 against the surface in every contrast mode; never transparent |
| `--able-agent-bracket` | Length of each corner bracket arm (`sm` in product, `md` in machine) | — |

**Retired:** `--able-agent-hatch`, `--able-agent-wash` and
`--able-shadow-agent`. The mark is one edge and one badge; the hatch, the
resting tint and the glow were the stacked cues of problem 9. Under
`prefers-contrast: more` the edge thickens to `--able-stroke-strong`.

### 5.3 The treatment

Follows `--able-structure`, not a kit branch.

- **Technical** (structure 1): four corner brackets drawn with
  `background-image` gradients on a pseudo-element inset by
  `calc(-1 * var(--able-focus-offset) - var(--able-stroke-regular))`, so
  they sit outside the focus ring.
- **Friendly** (structure 0): an `outline` in `agent-edge` at
  `outline-offset: var(--able-focus-offset)`, following the target's
  radius.
- **Line style carries state** (3.4): dotted hairline, solid, dashed.
- **Ghost values** are `agent-text` at the value's own size and weight.
  They are not italic and not faded: a faded value reads as disabled.
- **Focus coexists.** When a marked target has focus, the focus ring is at
  its normal offset and the agent edge one step further out, so both read.
- **The dock** is the pane's raised surface with a hairline above it. Its
  one primary button is the only solid accent in the pane.
- **Calls in the thread** are plain lines with a glyph, not cards. There
  are no cards inside the pane.

### 5.4 Motion

Motion has three jobs here and no others: show the agent arriving at a
target, tie approval to the value changing, and show where an autonomous
run is working.

| What moves | Expression 0 (machine, still) | 0.5 (product) | 1 (marketing, expressive) | Reduced motion |
| --- | --- | --- | --- | --- |
| `looking` appears as input streams | Immediately | Edge fades in, `short` | Edge draws in from the corners, `medium` | Immediately |
| `looking` → `proposed` | Line style changes | Edge firms from dotted to solid; ghost value cross-fades in, `short` | Same, with the ghost rising by `motion-distance × 0.15` | Immediately |
| Preview option changes | Immediately | Ghost values cross-fade, `short` | Cross-fade | Immediately |
| Approve → value changes | Immediately | The ghost becomes the value in place (no travel); the edge contracts by the focus offset and fades; `agent-subtle` washes once and fades, `medium` | Same, with TextMorph on string values | Immediately; the badge changes |
| Presence in Auto | Edge on the working target only | The edge fades out on one target as it fades in on the next, `short`; scroll follows only if the person has not scrolled | Same | Edge only; no scroll |
| `located` | Thicker edge; instant scroll | Edge steps out by `xxs` once; smooth scroll | One ring outward × `motion-distance`; smooth scroll | Thicker edge; instant scroll |
| Streaming text | Appears | Word fade | Word fade and rise | Appears |
| Dock: a request arrives or leaves | Immediately | Rises by half the motion distance and fades in over `medium`. Fades out over `short`. The next request fades in on the same surface. | Same, with the emphasis curve | Immediately |
| Mark clears (deny, dismiss) | Immediately | Fade `short` | Fade `short` | Immediately |

Nothing loops except the busy spinner. Nothing moves for more than five
seconds without a stop control (2.2.2): streaming and Auto presence both
end with the run and both have Stop. No motion changes layout.

### 5.5 Forced colours and contrast

- Edges use `CanvasText` (solid, dotted or dashed by state) and
  `Highlight` for `located`. `Mark`/`MarkText` are not relied on.
- Ghost values use `CanvasText`; the badge's word says they are proposed.
- Badges use `ButtonText` on `ButtonFace` with a `CanvasText` border.
- `del` keeps its strikethrough and its hidden prefix.
- Every pairing in 5.2 is solved, and is in `contract.test.ts` and the
  pixel contrast gate.

---

## 6. Accessibility

### 6.1 Live regions without flooding

- The streaming message is **not** live. `aria-busy="true"` on its
  `article` while it streams.
- **One** polite status per pane, owned by the dock's status line
  (`useLiveRegion`): "Assistant is working" once at start (after 1 s, so a
  quick reply is not preceded by it), then one of "Assistant replied",
  "Assistant needs your OK", "Assistant has a question", "Paused",
  "Stopped".
- **Completed paragraphs** are spoken as they complete, through the same
  region with a 1.5 s coalescing delay, so a fast stream yields a few
  utterances, not hundreds. `announce: 'end'` on the provider switches to
  end-only.
- A request arriving: once per group, in words: "Assistant wants to
  reschedule 3 orders. Review in the assistant." A question: "Assistant
  asks: Is the last letter J?" An external caller is named: "Claude Desktop
  wants to…".
- Outcomes: "2 orders updated. Undo is available." Conflict and failure:
  polite, never assertive, except a failed **physical** confirm, which
  follows the machine screen's existing alert behaviour.
- **Auto runs** are not announced call by call. Progress is coalesced to at
  most one utterance every ten seconds ("5 of 12 done"), plus the end.
- Calls forming, `looking` marks, preview option changes made by the
  person, and off-screen counts are not announced. A preview option change
  is announced by the radio group itself.

### 6.2 Focus between pane and console

- Opening the pane focuses the composer, or the dock's first control when
  something is awaiting; a reveal focuses the target; Back (`Mod+.` or F6)
  returns to the call; decisions move focus as in 3.8.
- **Focus is never moved by the agent.** A request arriving, a question, a
  call running, a run finishing, an external agent connecting: all leave
  focus where it is (3.2.1, 3.2.2). The dock taking a request does not
  steal focus from the composer; the composer's description updates.
- Approve is never the default focus and is never activated by Enter in
  the composer.
- Machine: focus never moves to a confirm control; "Review on screen"
  focuses the review **heading**, and the hold or arm control is reached
  by Tab.
- Targets have `scroll-margin` so focus is not obscured by sticky headers,
  the bulk bar, the tether or the Sheet's peek (2.4.11).

### 6.3 How a target is announced

The target's own name and value come first: it is still a field, a cell, a
row, and **its value is still its real value**, whatever ghost is painted.
Its `aria-describedby` adds the provider's description: who, the state,
the proposal in words with units, and how to act. "Proposed by Assistant:
Gdańsk instead of Rotterdam. Press Control+period to review." In grid
cells: "…Press Shift+F10 for actions." A preview: "Preview, not applied:
Gdańsk instead of Rotterdam." Changed: "Changed by Assistant from Rotterdam
to Gdańsk at 10:24." An external caller replaces the name. The badge button
is named "Proposal for Postcode".

### 6.4 Keyboard

| Keys | Where | Does |
| --- | --- | --- |
| `Mod+.` (opt-in via `shortcut`, key configurable) | Anywhere in the app | Toggle focus pane ↔ console; from a marked target, go to its call; with something awaiting, go to the dock |
| F6 / Shift+F6 | Anywhere | Landmark cycling, pane included; restores last focus in each |
| Enter / Shift+Enter | Composer | Send (or deny-and-redirect when a call awaits) / new line |
| Escape | Composer while working | Stop |
| Arrows | Call group | Move between rows, pointing at each target |
| Enter | Call row | Reveal the target in the console |
| Arrows | Preview options | Switch option (a radio group) |
| Enter | Badge | Open the tether |
| Shift+F10 | Marked grid cell | Open the tether |

There are no single-character shortcuts (2.1.4) and no "press Y to
approve". `Mod+K` stays CommandPalette's, which gains "Ask Assistant:
*typed text*". **Machine kits register no chord shortcuts at all**: the
Assist soft key and on-screen buttons are the only way, and soft keys keep
their positions.

### 6.5 WCAG 2.2 AA notes specific to this family

- **2.2.1 Adjustable timing.** Approvals, questions and previews never
  expire on a timer. Undo has no deadline. A Toast with an action persists.
  An external caller's own time limit is outside the app; when it lapses
  the request is shown as expired, and the person is not penalised.
  ArmedAction and HoldToConfirm keep their documented windows on machines.
- **2.2.2 Pause, stop, hide.** Streaming has Stop; Auto has Pause and Stop;
  nothing else moves for more than five seconds.
- **3.3.4 Error prevention.** Consequential and irreversible calls are
  always reviewed before they take effect, in every mode; reversible ones
  have Undo. Every write has a dry run the person can see first.
- **4.1.3 Status messages.** As 6.1; every outcome has a status without
  moving focus.
- **1.4.1 / 1.4.11.** Line style, glyph and word on every state;
  `agent-edge` 3:1 everywhere.
- **1.3.1.** Diffs are `del`/`ins` with text prefixes; a call group is a
  labelled group; messages are articles; preview options are a radio
  group.
- **2.4.7 / 2.4.11.** Focus and mark coexist; scroll margins on targets;
  the tether never covers the focused target.
- **2.5.8.** Badge ≥ 24 px (48 px machine), via hit slop where the chip is
  smaller.
- **1.4.10 Reflow.** At 320 px the pane is a Sheet with a peek; call rows
  stack the diff under the title; the options table becomes one column per
  option with the radio group above; nothing scrolls in two dimensions
  except the grid itself.
- **1.4.12 / 200 % zoom.** Ghost values are clipped to their box with an
  ellipsis and are always available in full in the tether and the pane.

---

## 7. Flows and journeys

Each flow is a journey story under `Agent/Journeys/…` and, where noted, a
route in a demo app. Each is given as frames: what the person sees and
does, what the agent shows, and the real copy. After each: what changes
from the first build and which components carry it.

All journeys use `createScriptedAgent` with waits, so they can be **watched**:
viewed in Storybook they play in real time (six seconds or more, with
forming, awaiting and running all visible); their `play` functions advance
the virtual clock instead. Every journey accepts a `frame` arg that stops
the script at a numbered frame below, so each frame can be screenshotted
and checked for layout shift against the one before.

### 7.1 Co-pilot: re-plan late orders

`Agent/Journeys/Orders` · `ReplanLateOrders` · technical product · Assist.
Shows: streaming, parallel calls forming, the approval pause, a decision at
the target, Undo.

1. **Start.** *Late orders · Rotterdam*, three rows. The pane is docked and
   empty: "Ask about these orders, or have Assistant change them." Under
   it, the mode in a line: "Assist · asks before changing anything." One
   prompt: "Re-plan the late Rotterdam orders". The person presses it.
2. **Looking.** Status: "Reading orders…". In the thread a line with a
   spinner, "Finding late orders", becomes "✓ Found 3 late orders". Text
   streams: "Three standard orders missed Tuesday's sailing. Gdańsk has
   stock for one. The other two can sail tomorrow, one of them only by
   Express."
3. **Forming.** Three lines appear, "Reschedule order…", and as each order
   number arrives in the stream its cells take the dotted *Looking* edge:
   MP-58214's Warehouse and Promised, then MP-58217's Promised, then
   MP-58231's Service. The console lights up while the agent is still
   writing.
4. **The pause.** Status: "Needs your OK". The dock:
   "**Assistant wants to reschedule 3 orders**" with three rows:
   "MP-58214 · Rotterdam · 12 Nov → Gdańsk · 14 Nov", "MP-58217 · 12 Nov →
   13 Nov", "MP-58231 · Standard → Express · adds €18.40", each with Skip;
   then **Approve 3** and Deny all. In the grid the edges firm up and the
   cells show the proposed values in place, in the agent colour: "Gdańsk",
   "14 Nov", "13 Nov", "Express". No row has changed height.
5. **Deciding at the target.** The person arrows to the third row in the
   dock; the Service cell of MP-58231 steps out (*located*). Enter moves
   focus to that cell; Shift+F10 opens its tether: "✦ Express · was
   Standard · adds €18.40 — Approve · Skip". They press **Skip**. The
   ghost clears; the dock row is struck with Restore; the button reads
   **Approve 2**. F6 returns to the dock.
6. **Approve.** They press Approve 2. Each row reads "Rescheduling…" in
   turn; in the grid the ghost becomes the value, the edge contracts and
   fades, and a small ✦ badge stays. Both rows remain in the *Late* view;
   their badge adds "No longer matches Late".
7. **Outcome.** The dock empties. In the thread: "✓ Rescheduled 2 orders ·
   1 skipped · **Undo**". The agent finishes: "Done. MP-58231 stays on
   Standard and will arrive a day late." Status: "Done".
8. **Undo.** The person presses Undo; both values return in place; the
   line reads "Undone".

*Changes.* The agent visibly reads before it proposes, and says what it
found. One target per value: the warehouse changes in the Warehouse column.
The proposal card, checkboxes and per-row Show are gone; the request is
one sentence, three rows and one primary button. Review at the target is a
one-line tether beside the cell. Approved rows do not vanish. No toast over
the composer: the outcome and Undo are in the thread.
*Components.* `AgentDock`, `AgentCallGroup`, `AgentCall`, `AgentTether`,
`AgentTarget` ghosts, `AgentScope.retained`.

### 7.2 Compare without applying

`Agent/Journeys/Orders` · `ComparePlans` · technical product · Ask. Shows:
a parameter-set preview with nothing written, and a remote MCP tool shown
honestly.

1. **Ask.** The mode switch reads "Ask". The person selects MP-58231 (the
   composer shows the chip "MP-58231") and sends: "What are my options for
   this one?"
2. **Looking it up.** Status: "Checking sailings…". A line arrives already
   done: "✓ Looked up 3 sailings · Carrier rates · MCP". It has no Approve
   and no Undo: it ran on the carrier's server.
3. **Options.** The dock: "**Three ways to ship MP-58231**", a segmented
   control "Current · Gdańsk · Fri · Express · Thu" with *Express · Thu*
   chosen (the agent's recommendation, labelled "Suggested"), and the
   table: Warehouse "Rotterdam / Gdańsk / Rotterdam", Promised "12 Nov /
   14 Nov / 13 Nov", Carriage "€42.00 / €42.00 / €60.40". Buttons:
   **Apply Express · Thu**, Adjust…, Dismiss. In the grid the Service and
   Promised cells have dashed edges and show "Express" and "13 Nov" with
   the badge "Preview".
4. **Flip.** The person presses ←: *Gdańsk · Fri*. The grid's ghosts
   become "Gdańsk" and "14 Nov"; Service shows its real "Standard" again.
   ← again: *Current*. Every ghost is gone. Nothing has moved.
5. **Dismiss.** They press Dismiss. The thread records: "Compared 3
   options · none applied". The agent: "Nothing changed. MP-58231 is still
   Standard from Rotterdam, promised 12 Nov."
6. **Or apply** (variant `ApplyOption`). On *Express · Thu* they press
   Apply. Because the press is theirs, it runs even in Ask: "Updating
   MP-58231…", then "✓ Applied Express · Thu · Undo".

*Changes.* New. The first build could only present Express as a change to
reject.
*Components.* `AgentPreview`, `AgentModeSwitch`, `AgentCall` (done
elsewhere), preview ghosts on `AgentTarget`.

### 7.3 An autonomous run

`Agent/Journeys/Orders` · `AutonomousRun` · technical product · Auto.
Shows: turning Auto on, the trail, presence, Pause, a conflict, a call
that still asks, deny with a reason, Undo all.

1. **Turning it on.** The person chooses Auto in the mode switch. A
   dialog, Cancel focused: "**Let Assistant work without asking?** It can
   reschedule and reassign orders in Orders. It will still ask before
   emailing customers or cancelling anything. You can pause, stop or undo
   at any time." They press **Turn on Auto**. A notice in the thread: "Mode
   changed to Auto".
2. **Running.** They send: "Re-plan every late standard order in Rotterdam,
   then tell the customers." Status: "Re-planning · 1 of 12", with Pause
   beside it and Stop in the composer. Lines accumulate in the thread: "✓
   Moved MP-58153 to Gdańsk · 14 Nov · Undo", "✓ Moved MP-58130 to 13 Nov ·
   Undo", "Rescheduling MP-58121…". In the grid one row at a time carries
   the solid *Applying* edge; finished rows keep a ✦ badge.
3. **Pause.** At five the person presses Pause. Status: "Paused · 5 of 12
   done · Resume". They open MP-58190 and change its promised date by
   hand, then press Resume.
4. **A conflict.** The run reaches MP-58190: "– MP-58190 skipped: you
   changed it after Assistant read it". It carries on with the rest.
5. **It still asks.** After the eleventh: status "Needs your OK · 11 of 12
   done". The dock: "**Assistant wants to email 11 customers** — They'll
   get an email from Quayside with their new delivery dates." Approve,
   Edit, Deny. There is no "Always allow" in Approve's menu: this tool is
   consequential.
6. **Deny, with a reason.** The person types in the composer, "Not yet.
   I'll send these after the 15:00 sailing is confirmed.", and presses
   Enter. The dock clears: "– Email 11 customers · Denied: Not yet. I'll
   send these after the 15:00 sailing is confirmed." The agent: "Understood.
   No emails were sent."
7. **Summary.** The lines fold into one: "✓ Re-planned 11 orders · 1
   skipped · **Undo all**", expandable to the eleven lines.
8. **Undo all.** They press it. "11 orders restored." The badges clear.

*Changes.* New. The first build had no mode to choose and no run to watch.
*Components.* `AgentModeSwitch`, `AgentDock` status with Pause, thread
trail and run summary, `AgentLauncher` (when the pane is closed, variant
`PaneClosed`), presence on `AgentTarget`.

### 7.4 Fill a form, and ask

`Agent/Journeys/Purchase order` · `FillOrder` · friendly product · Assist.
Shows: draft writes that need no approval, a question in the dock and at
the field, the person's typing as the answer.

1. **Attach.** *New order*, empty, pane docked. The person drops
   `PO-2291.pdf` on the composer; the chip "PO-2291.pdf" appears beside
   "New order". They send: "Fill this in from the PO."
2. **Filling.** Status: "Reading PO-2291.pdf…", then "Filling the order…".
   One line in the thread, "Fill order form…", and the fields take the
   *Looking* edge in the order the agent reaches them, then their values:
   Customer "Trident Marine Services", Street and number "14 Wharf Street",
   Town or city "Bristol", Customer's reference "PO-2291", and two lines,
   "2 × Bronze gate valve, DN15" and "4 × Bronze gate valve, DN20". Each
   settles with a ✦ badge in its label row. No field gains a line of text.
3. **A question.** The agent: "I filled seven fields from PO-2291.pdf. One
   I couldn't read." Status: "Needs your answer". The dock: "**Is the
   postcode BS1 4DJ?** The last letter is smudged on the scan." Buttons:
   "BS1 4DJ", "BS1 4DU", and Skip. The Postcode field has the solid edge
   and the badge "? Question"; its tether offers the same two choices.
4. **Answering by typing.** The person clicks into Postcode and types
   "BS1 4DJ". That answers the question: the dock clears, the field is
   theirs with no badge, and the thread records "Postcode · you entered
   BS1 4DJ". The agent: "Thanks. The order is ready to check."
5. **Submit.** Beside *Create order*, where the form already says "Unsaved
   changes", it says "Unsaved changes · 7 fields filled by Assistant"; the
   second part is a link that steps through them. The person presses
   Create order and the order is created. Nothing blocks or warns.
6. **The person's hand wins** (variant `TypingDuringFill`). They were
   typing a reference when the fill arrived. That field keeps their text
   and gets the *Proposed* edge; its tether: "✦ PO-2291 · from the PDF —
   Use · Skip".

*Changes.* The postcode is asked as a question, not dressed as a proposal.
Filled fields carry a corner badge instead of a boxed chip and an added
help line, so the form does not grow. The "7 unchecked fields" notice and
the tab-through-to-clear ritual are gone; an optional, non-blocking link
replaces them. The journey story now includes the pane.
*Components.* `AgentQuestion`, `AgentTether`, `ghostValue` on fields,
`AgentTarget` (`changed`).

### 7.5 An external agent arrives

`Agent/Journeys/External` · `ClaudeDesktop` · friendly product. Shows: an
outside agent calling the app's tools through MCP, attribution, a grant
for that caller, revoking, disconnecting.

1. **Connected.** *Orders*; the pane is closed. The launcher reads
   "Assistant" with a small dot. (The person has connected Quayside in
   Claude Desktop; that happens outside the app.)
2. **A request.** In Claude Desktop they ask it to move the Maas Fisheries
   order. In Quayside, row MP-58153's Warehouse and Promised cells show
   "Gdańsk" and "14 Nov" as proposals, the launcher shows a count of 1,
   and one toast: "**Claude Desktop** wants to move MP-58153 to Gdańsk ·
   Review". Focus has not moved.
3. **Review.** They press Review. The pane opens with a bar under its
   header, "Claude Desktop · via MCP · ● Connected · Pause · Disconnect",
   and the dock: "**Claude Desktop wants to** move MP-58153 to Gdańsk ·
   promise 14 Nov — Rotterdam · 12 Nov → Gdańsk · 14 Nov". Approve, Edit,
   Deny. Where the composer would be: "Driven from Claude Desktop".
4. **A grant for this caller.** They open Approve's menu and choose
   "Always allow *Reschedule order* for Claude Desktop in this session".
   The call runs; the cells settle; the badge reads "Changed by Claude
   Desktop, 10:25".
5. **Without asking.** Claude Desktop's next call runs at once. The thread
   gains "✓ Claude Desktop · Moved MP-58130 to 13 Nov · Undo" and the row
   carries the working edge for a moment.
6. **It asks.** Claude Desktop calls `ask_user`. The dock: "**Claude
   Desktop asks:** Email both customers about their new dates?" Buttons:
   "Yes, email them", "No". They press No.
7. **Revoke and disconnect.** From the pane menu they open Permissions:
   under "Runs without asking", "Reschedule order · Claude Desktop · this
   session — Revoke". They revoke, then press Disconnect: "Claude Desktop
   disconnected. 2 changes keep their Undo."

*Changes.* New.
*Components.* `AgentSessionBar`, `AgentLauncher`, `AgentPermissions`,
`AgentCall` with a caller, `AgentQuestion` with a caller.

### 7.6 Machine: propose here, confirm there

`Agent/Journeys/Barrel` · `LowerSetpoint` · technical machine, dark ·
Assist. Shows: evidence on the console, a preview on the trend, the
guarded hand-off.

1. **Assist.** Plant overview, no alarms. The operator presses the
   **Assist** soft key; the region opens beside the process view. Its mode
   is a label, not a switch: "Assist · proposes, you confirm on screen".
   Two prompts: "Why is zone 3 running hot?", "Why is TIC-204 hot?".
2. **Evidence.** They press the first. Status: "Reading the trend…". The
   reply: "Melt temperature has risen 4 °C since 08:17 while screw speed
   held ①. Zone 3 is heating above demand ②." On the overview's trend a
   bracketed band labelled "① Rising since 08:17" appears. Source ② is on
   another screen, so its row reads "Heating request · 08:16:48 · **Go to
   Event log**": an offer, never a navigation.
3. **Options, on the trend.** The dock: "**Two setpoints for zone 3**",
   "Current 215 °C · 205 °C · 210 °C", *205 °C* chosen. Table: Setpoint
   "215 / 205 / 210 °C"; Margin to high alarm (225 °C) "10 / 20 / 15 °C".
   On the trend a dashed line sits at 205 °C with its value at the axis.
   Buttons: **Review 205 °C on screen**, Dismiss. The operator tries
   210 °C; the dashed line moves; nothing else does. Back to 205 °C.
4. **Hand-off.** They press Review 205 °C on screen. The screen goes to
   *Barrel zone 3*; the existing *Review setpoint* panel opens with
   "215 °C → 205 °C" in its draft, brackets and the word "Proposed" on the
   editor, and focus on the heading "Review setpoint". The dock now holds
   the hand-off: "Barrel zone 3 · Setpoint — 215 °C → 205 °C · 10 °C lower
   — Leaves 20 °C below the high alarm. — In review on screen".
5. **Confirm.** The operator presses **Arm**, then **Apply 205 °C**: the
   screen's own guarded control. The screen's toast: "Barrel zone 3
   changed to 205 °C".
6. **Result.** The dock clears. The thread: "✓ Barrel zone 3 set to 205 °C
   · applied by operator, 08:21". The agent: "Zone 3 is at 205 °C. Melt
   temperature should settle in about six minutes." There is no Undo;
   going back to 215 °C is a new proposal with the same confirmation.

`ManualMode` (variant): after frame 4 the mode is switched to manual. The
hand-off's readiness line becomes "Out of date: zone 3 is in manual." and
Review on screen is disabled; on the screen, Arm is disabled with the same
sentence. The agent is told and says: "Zone 3 is in manual, so I've
withdrawn that. Ask again when it is back in automatic."

`German` (variant): "Zone 3 · Sollwert — 215 °C → 205 °C · 10 °C
niedriger"; "Am Bildschirm prüfen", "Verwerfen"; "Veraltet: Zone 3 ist im
Handbetrieb."; numbers through `machineNumbers('de')`.

*Changes.* The pane no longer repeats the range bar, process value and
interlocks; those are on the review, once. The proposal's heading can no
longer scroll out of view, because it is in the dock. Evidence is pointed
at on the trend. Alternatives are shown on the trend before anything is
proposed.
*Components.* `MachineHandoff`, `AgentPreview` (machine), chart ghosts,
`evidence` targets.

### 7.7 Guidance: marketing and kiosk

`Agent/Journeys/Guidance` · `PricingConcierge` · friendly marketing · Ask.

1. **Ask.** Pricing page, billed monthly. The launcher in the corner:
   "Ask about plans". The visitor opens it and sends: "Which plan fits a
   team of 12?"
2. **Answer, with evidence.** "Team. Studio stops at five people; Team
   covers up to twenty ①." The Team card takes a hairline outline and the
   chip ①.
3. **A preview.** The panel: "**Monthly or yearly?**", "Current: monthly ·
   Yearly", with "Yearly saves €72 over twelve monthly payments." With
   *Yearly* chosen, the billing switch shows a dashed outline on its
   Yearly segment and Team's price reads "€360 a year" as a preview in
   place of "€36 a month". Buttons: **Switch to yearly**, Keep monthly.
4. **Their choice.** The visitor flips between the two, then presses
   Switch to yearly. The switch moves, the prices change in place, and the
   panel says "Switched to yearly · Undo".
5. **The page's own action.** They ask "OK, sign me up." The agent does
   not: "**Choose Team** is on the page whenever you're ready ②." The
   page's button takes the outline and the chip ②.

`KioskHelp` · friendly machine · Ask only.

1. **Help.** Step 3, "Need a hand?". Two buttons: "Which door is mine?",
   "My code doesn't work".
2. **Answer.** "B12 is yours. Look for the parcel symbol on the right,
   four doors down." On the door map B12 has a static outline. No action
   is offered; the kiosk agent never opens a door.
3. **Leaving.** Back returns to the step; the outline clears with it.
4. **Not signed in.** Before a code is entered, Help does not offer "Which
   door is mine?".

*Changes.* The concierge shows both billing periods before anything
switches, and the visitor makes the switch. It is a panel from a launcher,
not a card under the plans. The kiosk flow is unchanged in substance.
*Components.* `AgentPreview` (marketing), `evidence` targets, `AgentPane`
concierge.

### 7.8 The demo apps

**`apps/workspace` (Quayside), friendly and technical product.**

1. **Shell.** `AgentLauncher` in the top bar (reserved width; "Assistant",
   then a count or a short status), `Mod+.`, and "Ask Assistant: …" in the
   CommandPalette. The pane docks as the SplitPane's second side at 45 rem
   and up. The mode switch offers Ask, Assist and Auto; Permissions is in
   the pane menu.
2. **Orders, co-pilot.** `/orders?due=late&warehouse=rotterdam`: flow 7.1
   on the seed data (MP-58153, MP-58130, MP-58121), with Warehouse,
   Promised and Service cells as separate targets. Approved rows stay in
   the filtered view, badged "No longer matches Late", until the view
   changes.
3. **Orders, on a phone.** At 320 px the pane is a bottom Sheet. When the
   request arrives and the person goes to look at a row, the Sheet drops
   to its peek: "Needs your OK — Reschedule 3 orders? — **Approve 3** ·
   Review". The list items behind show the proposed values in place at
   their normal height.
4. **Orders, compare and Auto.** "What are my options for MP-58121?" runs
   7.2. Switching to Auto and asking for all late orders runs 7.3,
   including the email that still asks.
5. **Order detail.** `/orders/MP-58214`, "Check the delivery address." A
   line: "✓ Compared with the delivery note". In the Delivery list the
   postcode within the address shows "BS1 4DJ" in place of "BS1 4" with
   the solid edge; its tether, below the row: "✦ BS1 4DJ · was BS1 4 · The
   delivery note lists BS1 4DJ — Approve · Skip". The person approves
   there. The order returns to *Picking*; the badge offers "Changed by
   Assistant, 10:24 · was BS1 4 · Undo". The record does not keep a
   struck-through value.
6. **New order.** `/orders/new`: flow 7.4.
7. **An external agent.** The existing *Demo* menu gains "Connect an
   external agent", which starts a scripted external session and runs
   7.5. No network.

**`apps/console` (Line 4 and the kiosk), machine.**

1. **Assist** joins the screen navigation as a soft key; the pane is a
   fixed region in the detail column at every level and never covers the
   process view.
2. **During the alarm.** With TIC-204 above its limit the region's mode
   label reads "Explain only while an alarm is active". "Why is TIC-204
   hot?" answers with the trend band ① on Overview and the event-log rows
   ②, and proposes nothing.
3. **Normal shift.** "Why is zone 3 running hot?" runs 7.6: evidence,
   options on the trend, hand-off to Device, the existing ArmedAction.
4. **Out of date.** Disconnecting, failing the sensor or switching to
   manual while in review each put the hand-off out of date with its own
   sentence, and disable both Review on screen and Arm.
5. **Kiosk.** 7.7's kiosk flow on the "Need a hand?" step.

Both apps keep scripted adapters and no network.

---

## 8. Component stories

Titles under `Agent/…`. Every story uses the scripted agent and real copy.

| Story file | Stories |
| --- | --- |
| `target/AgentTarget.stories.tsx` | Every state on every row of the table in 3.5: fields, toggles, InlineEdit, PropertyList, DataGrid cell, row, added row, removed row, column, section, chart band and ghost line, machine SetpointEditor and EquipmentTile; focus and mark together; forced colours; play: badge → tether → Approve, focus returns |
| `target/VirtualGrid.stories.tsx` | 2,000-row DataGrid, proposal on row 1,640; reveal focuses the cell; filtered-out row; hidden column; edge hints; a changed row retained after it stops matching |
| `diff/AgentDiff.stories.tsx` | Number with unit, date, text (word diff), long address, delta; English and German; RTL |
| `pane/AgentPane.stories.tsx` | Docked in SplitPane; in PaneLayout; Sheet with peek at 320 px showing a request; concierge; machine region; empty with prompts and mode line; offline; no permission; error |
| `thread/AgentThread.stories.tsx` | Messages and calls interleaved; streaming; stopped; cut off with Continue; declined; failed with Retry; queued; a folded run summary; long conversation with "Jump to latest"; RTL |
| `composer/AgentComposer.stories.tsx` | Context chips; attachment uploading and failed; Send → Stop; mode switch; answering a text question; redirecting while a call awaits; external session; machine prompts-only |
| `dock/AgentDock.stories.tsx` | Each status; one request; two queued; a tall request scrolling under its pinned heading |
| `call/AgentCall.stories.tsx` | Every state in 1.4, line and full; input streaming in Details; a call from an MCP server; done elsewhere; from an external caller; group of 3 with one skipped; group of 24 folded; consequential with AlertDialog; hand-off; failed and conflict; offline |
| `question/AgentQuestion.stories.tsx` | Choice, multi, text, form; with Other; with a target and its tether; skipped; from an external caller; machine choice |
| `preview/AgentPreview.stories.tsx` | Two and three options; more than four; adjusting; applied; dismissed; partly out of date; marketing; machine |
| `mode/AgentMode.stories.tsx` | Switch as menu and as segments; first-time Auto dialog; Permissions with grants, remote servers and nothing to revoke |
| `launcher/AgentLauncher.stories.tsx` | Idle, working, needs you, paused; icon-only; reserved width |
| `session/AgentSessionBar.stories.tsx` | Connected, paused, waiting, expired request, disconnected; two sessions |
| `machine/MachineHandoff.stories.tsx` | Ready; blocked; out of date; in review; applied by operator; German |
| `sources/…`, `prompts/…`, `streaming/…` | As now |

---

## 9. Build plan

The first build is at HEAD and stays the base: reshape it, do not start
over. GPT-6.3-Astra implements; Opus reviews. Every section follows
`AGENTS.md` and `_common.md`.

### 9.1 Coordinator, before the sections start

These are in shared code or shared lists, which sections may not edit on
their own.

1. **Types freeze.** Section A writes `src/agent/core/types.ts` from 4.18
   and 2.1 first; the coordinator commits it so B, C and D build against
   it. A owns it afterwards and announces changes.
2. **Generic extension points** in `src/react` and `src/machine`, none of
   which mention the agent. B implements them with the coordinator's
   go-ahead:
   - `ghostValue?: string` on TextField, NumberField, TextArea, Select,
     ComboBox, DateField and InlineEdit: "a value painted in place of the
     current one, without changing it"; drawn inside the control's own text
     box, clipped, with the real value kept for assistive technology.
   - `ghostValue` on Switch, Checkbox, RadioGroup, SegmentedControl and
     Slider: the proposed position as a dashed indicator.
   - `DataGrid`: `retainedRows?: readonly string[]` (rows kept in view
     although they no longer match the filter or sort). `rowProps` and the
     `reveal` handle exist and stay.
   - `TrendChart` already takes an `overlay` for annotations; add the
     same to `Charts`, and to both a helper for a dashed horizontal line
     with its value at the axis, so a previewed value needs no custom
     geometry.
   - `SetpointEditor` keeps `initialDraft` and `onEditingChange`.
3. **Tokens.** Retire `--able-agent-hatch`, `--able-agent-wash` and
   `--able-shadow-agent` in `src/tokens/build.ts`, the contract test and
   `DESIGN_LANGUAGE.md`.
4. **Icons.** One targeted addition: `question`. Everything else exists:
   `pause`, `play`, `stop`, `undo`, `locate`, `eye` (preview), `link`
   (connected), `shield` (permissions), `sparkle`.
5. **Messages.** New namespaces below the `// Agent family` anchor:
   `agentCall`, `agentDock`, `agentQuestion`, `agentPreview`, `agentMode`,
   `agentPermissions`, `agentLauncher`, `agentSession`. Retire
   `agentProposal`, `agentActivity`, `agentStatus`. A owns `agentCore`; B
   `agentTarget`; C the rest.
6. **`tools/layout-shift`.** Teach it to step a story through a list of
   agent states (a story parameter) and compare boxes between each pair.
7. **Docs.** A line in `PATTERNS.md` for "a row the person or the agent
   just changed stays in a filtered view until the view changes", and
   `CHANGELOG.md` entries marked **Breaking** (9.4).

### 9.2 Sections

**A · Core: calls, modes, permissions, sessions** (first; everyone depends
on it)

*Owns* `src/agent/core/**` and region A of `src/agent/index.ts`.
*Changes.*
- `types.ts`: replace `AgentEvent`, `AgentAdapter`, `AgentProposal`,
  `AgentActions`, `AgentActionDeclaration`, `AgentPolicy`, `TargetState`
  with the shapes in 2.1 and 4.18. Keep `AgentValue`, `AgentChange`
  (drop `action`, `reason`, `limits`; add `kind`), `RevealResult`,
  `AgentContextItem`, `AgentSource`.
- `store.ts`: keep the registry wiring, `claim`, `refresh`, `show`,
  `locate`, `targetAttributes`, the compare-and-set preparation, the undo
  restrictions, the message queue, offline handling and Stop. Replace
  proposals with **calls**: the lifecycle of 1.4; the loop driver (decide
  each call, run what may run, collect every result, `respond`); grouping
  by turn; `approve`, `deny`, `answer`, `applyOption`, `dismiss`, `pause`,
  `resume`, `completeHandoff`; the Auto cap; `retained` ids per scope.
  Remove `review`, `resolve`, `confirmOnScreen`, `decide`, `revise` and the
  `stale`/`reviewed` bookkeeping.
- `policy.ts` → `permissions.ts`: one function from (call, mode, purpose,
  grants, policy, backend decision) to `run | ask | handoff | refuse`,
  implementing 1.3; grants with scope, caller and duration.
- New `tools.ts` (registry, `useAgentTools`, the three built-in tools),
  `schema.ts` (validation for the JSON Schema subset tools use: type,
  properties, required, enum, items, bounds; no new dependency),
  `partial.ts` (a tolerant parse of incomplete JSON, used only for
  `targets()`), `sessions.ts` (the app's assistant and external sessions).
- `script.ts`: the new events; `createScriptedSession`.
- `AgentProvider.tsx`: `tools`, `modes`, `defaultMode`, `grants`,
  `onGrantsChange`, `announce`; `useAgent()` as in 4.18.
*Order.* Day 1: types, the call lifecycle, permissions and the scripted
agent, with tests, so B, C and D can start. Then sessions, previews and
questions.
*Verify.* vitest: every cell of 1.3 for all three purposes; grants by
tool, scope, caller and duration, and revoking mid-run; a group resolves
only when every call has an answer, and a denial's reason reaches
`respond`; partial input never runs and never offers approval; invalid
input returns an error result; `cut_off` and `declined` run nothing;
`paused` resumes; a remotely executed call is done on arrival with no
controls; the stricter of the store's and the backend's decisions wins;
compare-and-set conflicts (person editing, value moved, undo after a later
edit); a conflict in Auto does not stop the run; Stop never leaves half a
call; `present_options` writes nothing until `applyOption`; an external
session's attribution, expiry and disconnect; a `physical` tool is never
run by the store. Typecheck; build.

**B · Console link: targets, ghosts, tether** (after A's day 1; parallel
with C)

*Owns* `src/agent/target/**`, `src/agent/diff/**`, region B of
`src/agent/styles.css`, and the extension points of 9.1.2.
*Changes.*
- `AgentTarget.tsx`: the states of 3.4; `container`; ghost stacking for
  `ghost="auto"`; pass `ghostValue` through for controls that take it; the
  badge; presence.
- `AgentTarget.css`: one edge and one badge. Remove the hatch, the
  inline-start bar, the resting tint and the glow; line styles by state;
  brackets by `--able-structure`.
- `AgentMarker` → `AgentBadge` and `AgentTether`: keep the non-modal Popover, the
  Shift+F10 and context-menu wiring and the focus-restoring code; replace
  the content with the one-line layouts of 3.7; anchor below the target;
  one open at a time.
- `AgentScope.tsx`: edge hints as overlays; `read`; `retained`.
- `description.ts`: the sentences of 6.3, with the caller's name.
- `AgentDiff`: only-what-differs; drop `limits`.
*Verify.* `tools/layout-shift` reports zero for every state transition on
every row of 3.5, in table and list layouts, at 320 px and 1440 px;
screenshots of every state under all six kits in light and dark, looked
at; forced colours and `prefers-contrast: more`; play: badge → tether →
Approve and Skip, focus returns to the target; Shift+F10 in a grid cell;
reveal of an unmounted virtual row; a11y addon; `tools/scope-audit`; the
existing stories of every shared component touched still pass. Typecheck,
vitest, build, Storybook build.

**C · Pane: conversation, calls, questions, previews, modes** (after A's
day 1; parallel with B)

*Owns* `src/agent/pane/**`, `thread/**`, `streaming/**`, `composer/**`,
`prompts/**`, `sources/**`, `machine/**`, the new `dock/`, `call/`,
`question/`, `preview/`, `mode/`, `launcher/`, `session/`, and region C of
`index.ts` and `styles.css`.
*Changes.*
- New: `AgentDock`, `AgentCall`, `AgentCallGroup`, `AgentQuestion`,
  `AgentPreview`, `AgentModeSwitch`, `AgentPermissions`, `AgentLauncher`,
  `AgentSessionBar`.
- Port, then delete: from `proposal/ProposalCard.tsx` the consequential
  AlertDialog flow and the focus-after-decision logic → `AgentCallGroup`;
  from `proposal/ChangeList.tsx` the GridList rows and pointing → group
  rows; from `status/AgentStatus.tsx` the live region and the reserved
  TextMorph → the dock's status line; from `activity/useUndo.tsx` Undo →
  call lines; from `steps/` nothing. Delete `proposal/`, `steps/`,
  `status/`, `activity/`.
- `machine/MachineProposal.*` → `MachineHandoff.*`: keep the readiness
  check and the out-of-date logic; remove the limits bar, process value
  and interlock list.
- `AgentPane`: add the dock and the session bar; peek shows the request;
  remove the header status and `launcher`.
- `AgentThread` and `AgentMessage`: calls in sequence; the trail and run
  summary; hover actions; remove the `step` and `error` roles.
- `AgentComposer`: the mode switch; question, redirect and external
  states.
*Verify.* play, by keyboard: approve a group with one skipped; deny by
typing in the composer; the consequential dialog opens on Cancel; grant
from the split button, then revoke in Permissions; a question by choice,
by Other and skipped; preview options switch with arrow keys and Dismiss
writes nothing (assert the tool's `run` was never called); an Auto run
paused, resumed and stopped; Undo all; the peek at 320 px shows the
request; a tall request keeps its heading; the machine hand-off focuses
the review heading, not the confirm. a11y addon; six kits × two schemes,
looked at; 320 px; 200 % zoom; reduced motion; forced colours; RTL; German
machine strings; layout-shift on the dock arriving and leaving. Typecheck,
vitest, build, Storybook build.

**D · Journeys and apps** (scaffolds after A's day 1; finishes last)

*Owns* `src/agent/journeys/**`; in `apps/workspace`: `src/app/assistant.ts`,
`src/app/Shell.tsx`, `src/pages/Orders.tsx`, `OrderForm.tsx`,
`OrderDetail.tsx`, `src/ui/Collection.tsx`, `e2e/assistant.spec.ts`; in
`apps/console`: `src/assistant.ts`, `src/Line.tsx`, `src/Kiosk.tsx`,
`src/styles.css`, `e2e/journeys.spec.ts`.
*Changes.*
- Journeys: the stories of 7.1–7.7 (rewrite the four existing files; add
  `External.stories.tsx`), each with waits, the `frame` arg and a keyboard
  `play`.
- Workspace: tools instead of actions (`find_late_orders`,
  `reschedule_order`, `notify_customers`, `compare_dispatch_options` as a
  preview tool, `fill_order_form`, `correct_postcode`); one target per
  value in Orders; remove the caption under the order number, the
  "Filled from" lines, the boxed chips and the unchecked-fields notice;
  retained rows in `Collection`; `AgentLauncher`; the scripted external
  session in the Demo menu.
- Console: `explain_reading`, `compare_setpoints` (preview),
  `set_setpoint` (physical, hand-off) and the kiosk's `find_my_door`;
  evidence on the trend; `MachineHandoff`.
*Verify.* Both apps build and their e2e suites pass (existing and new);
axe on every new state; a keyboard-only walk of every journey; 320 px;
`tools/layout-shift` over every journey frame; screenshots of every frame
of section 7 in the journey's kit, light and dark, looked at against the
storyboard; the console's existing guarded flows (arming, offline, manual)
unchanged. Typecheck, vitest, package build, Storybook build.

### 9.3 Order

```
9.1 coordinator ─► A day 1 (types, calls, permissions, scripted agent)
                        │
                        ├──► B console link ───────────┐
                        ├──► C pane ───────────────────┤
                        ├──► A sessions, previews ─────┤
                        └──► D scaffold ───────────────┴──► D journeys, apps, e2e
                                                             └─► Opus review ─► coordinator: CHANGELOG, ADOPTION
```

Shared-file edits after 9.1 are limited to each section's region in
`src/agent/index.ts` and `src/agent/styles.css`, its namespaces in
`catalogue.ts`, and B's extension points.

### 9.4 Breaking changes to `@able.online/design/agent`

The entry has not been published; nothing outside this repository breaks.

- **Removed exports:** `ProposalCard`, `ChangeList`, `AgentSteps`,
  `AgentStatus`, `AgentActivity`, `AgentMarker`, `MachineProposal`,
  `isPendingChange`, and the types `AgentProposal`, `AgentActions`,
  `AgentActionDeclaration`, `ChangeRecord`, `ChangeStatus`.
- **Renamed or replaced:** `MachineProposal` → `MachineHandoff`;
  `AgentMarker` → `AgentBadge` (placed by the host only when it has a slot
  for it) and `AgentTether` (never placed by the host);
  `useAgentActions(scope, { read, apply, undo, applyBatch, check, edit })`
  → `useAgentScope(scope, { read, reveal })` plus tools with `preview`,
  `run`, `undo`, `handoff`, `edit`.
- **Provider:** `actions` → `tools`; new `modes`, `defaultMode`, `grants`,
  `onGrantsChange`, `announce`; `policy.reversible` is gone (the mode and
  grants replace it); `policy.restrict` takes a call and returns `'ask'` or
  `{ refuse }`.
- **Adapter:** `send` yields the events of 2.1 instead of `text | step |
  propose | act | source | error | done`; new `respond`, `confirm`,
  `resume`, `stop`; `onDecision` and `onRevise` are gone (decisions reach
  the agent as results).
- **Store and `useAgent()`:** `proposals`, `changes`, `accept`, `reject`,
  `decide`, `review`, `resolve`, `revise`, `edit`, `canAccept`,
  `confirmOnScreen` are replaced by `calls`, `approve`, `deny`, `answer`,
  `applyOption`, `dismiss`, `canApprove`, `completeHandoff`, `pause`,
  `resume`, `mode`, `setMode`, `grants`, `grant`, `revoke`, `sessions`.
- **Types:** `AgentChange` loses `action`, `reason` and `limits` and gains
  `kind`; `TargetState` values change (3.4); `AgentRun` is replaced by the
  session's `status`.
- **Props:** `AgentPane` loses `launcher`; `AgentTarget` loses `marker`
  and `dense`, gains `badge`, `container`, `ghost`; `AgentMessage` loses
  the `step` and `error` roles and `actions`; `AgentDiff` loses `limits`.
- **Tokens:** `--able-agent-hatch`, `--able-agent-wash`,
  `--able-shadow-agent` are removed.
- **Markup:** `data-agent-state` values change with `TargetState`; custom
  CSS written against `suggested` or `applied` needs updating.

---

## 10. Open questions for the owner

1. **The default mode.** *Recommend Assist*, with Ask and Auto offered in
   product kits, and the person's last choice remembered per app. Auto is
   never the default.
2. **How far Auto goes.** *Recommend:* reversible tools only, inside
   scopes the app lists, capped at 50 calls a run; anything that reaches
   another person or cannot be undone always asks. The alternative, an
   app-level switch that lets Auto send and cancel as well, is what "fully
   autonomous" means in some products, and is where the serious mistakes
   happen.
3. **How long "Always allow" lasts.** *Recommend* this conversation by
   default; "always" only when the app opts in and stores grants per
   person, with Permissions as the place to see and revoke them.
4. **External agents.** *Recommend* they are capped at Assist, with grants
   per caller and per session, and that nothing runs when the person has
   no app open. Letting an outside agent run unattended is a product
   decision with security weight, not a design default.
5. **Ghost values need a small change to the core form controls** (a
   generic `ghostValue` prop, 9.1.2). *Recommend yes.* Without it,
   proposed values for inputs can only be shown in the tether beside the
   field, which is safe for layout but loses the "it is already there"
   feel that makes this a co-pilot.
6. **Dropping the review bookkeeping.** The first build kept agent-made
   changes marked until each was "reviewed" and warned on Submit. This
   revision keeps a quiet badge for the session and never blocks.
   *Recommend dropping it.* The stricter behaviour served WCAG 3.3.6,
   which is AAA; AA (3.3.4) is met by approval, dry runs and Undo.
7. **A reference adapter for the Claude API.** The package stays free of
   network code, and both demos stay scripted. *Recommend* adding one real
   adapter (the Messages API loop of 2.2, behind an environment key, in
   `apps/workspace`, not in the package) once the scripted flows are
   right, because section 2 is only proven when a real model has driven
   it. A Managed Agents adapter can follow.
8. **Previews on operator screens.** May Assist draw a candidate setpoint
   on a live trend (7.6, frame 3)? It is paint only and nothing can be
   applied from it. *Recommend yes*, in the agent's bracket style and
   never in a status colour; a plant that wants nothing but live data on
   its trends can turn it off with policy.
