# Accessibility in @able.online/design

The web target is [WCAG 2.2](https://www.w3.org/TR/WCAG22/) Level AA, including Level A. This is an implementation and test guide. Conformance depends on the **complete page and process**, including content, authentication, third parties, data and errors. A passing story or a clean regression run cannot certify a product. Aluminium shares design parameters. Its native accessibility APIs, focus navigation and assistive technology support need independent testing.

## Release checklist

Run the [layout stability gate](../tools/layout-shift/README.md) alongside accessibility checks to catch controls moving under the pointer or keyboard focus.

1. Name the page and main landmark. Give it one descriptive h1, a skip link, logical headings, a current navigation item and an informative title. Distinguish multiple navigation landmarks. Check DOM order with CSS disabled. Move focus to the new heading on client-side navigation when appropriate.
2. Prefer visible labels. Keep their exact wording at the start of accessible names. Name icon buttons with the action and object. Hide decorative icons. Describe images by purpose, supply a long equivalent for complex diagrams and use empty alt text for decoration. A placeholder, tooltip or colour cannot replace a label.
3. Walk every route from a fresh load with Tab and Shift+Tab. Try arrows, Enter, Space, Escape and typeahead. Check the ring at each stop, including behind sticky chrome. Return to the opener on dismissal. After deletion focus the next item, previous item or a useful empty-state action. Preserve selection separately from focus.
4. Design loading, empty, no matches, partial, error, offline, permission and busy states per [Patterns](PATTERNS.md). Mount an empty status region before changing its text. Announce one concise outcome, such as “Saved” or “12 results”. Use an alert only when interruption is warranted. Keep errors visible, associate a correction with the field, retain good values and show a linked ErrorSummary on every refused submit. Focus the field when there is one problem, the summary when there are more. A busy control keeps its name and focus. Avoid announcing each progress tick.
5. Check each kit and scheme, custom accents and nested backgrounds with real copy. Target 4.5∶1 for ordinary text, 3∶1 for large text and essential graphical cues. Pair state with words, shape or a glyph. Test Windows contrast themes and reduced motion. Remove travel and continuous motion, retain the final content and provide pause, stop or hide controls.
6. Check 320 CSS px and a 256 CSS px high landscape view, 200% browser zoom, text enlargement, spacing overrides and long translations. Keep essential actions reachable. Reserve local two-dimensional scrolling for necessary comparisons, trend charts and process diagrams. Name that region and make it keyboard accessible. Preserve the same operations in mobile lists.
7. For charts, state the finding, label series directly, distinguish them by shape or pattern and give access to equivalent tabular data with units, timestamps and missing values. Provide non-hover access to point details. On machine screens keep keys stable, show age and quality, and use shape, word and colour for alarms. Reserve 48 px targets with 12 px gaps for reach layouts. Provide deliberate alternatives to holds and drag gestures. Check timing with actual operators.
8. Exercise forms with autofill, paste, password managers and recovery. Preserve earlier entries. Offer an accessible authentication path and avoid memory puzzles. For irreversible operations state the consequence, provide review or undo and keep the destructive action out of initial focus.

## Pausing a marquee

By default the moving row itself controls playback. Tab to it and press Space or Enter, or click or tap the row. Repeat to resume. The pause persists after the pointer and focus leave, so readers can use the rest of the page without restarting the motion. The group describes the action and exposes the keyboard shortcuts. Use `pauseControl` for a separate, visible toggle beside the row, especially when the items are links.

Hover and focus alone ease the speed down to a quarter. Still kits and reduced motion show a wrapped, stationary row. Neither a temporary slowdown nor reduced motion alone supplies the independent pause required by [WCAG 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html). Check that a paused row stays stopped while you interact elsewhere.

## Control boundaries and contrast

Under WCAG 1.4.11, a boundary needs 3∶1 contrast if it is necessary to identify a control or its state. The gate keeps a low-contrast decorative edge in `review.json` when a visible text label reaches 4.5∶1 or an icon-only control has a visible icon at 3∶1. A name supplied only to assistive technology cannot establish visual identification. Check that the label or icon actually communicates the action in context.

Editable fields, checkboxes, radios, switches, sliders and states conveyed only by an edge still need 3∶1. A contrasting fill or inset stroke can define the boundary. In standard contrast, a field that exposes read-only semantics and shows both label and value at 4.5∶1 qualifies for review. In high contrast, including technical machine, require a 3∶1 edge even for read-only fields and solid and soft buttons. Ghost buttons need the edge on hover and press. At rest their label can identify them. Inside a field, check a tag or trailing action by its own visible text or icon and retain a 24 px target for actions.

In a single-choice toggle group, React Aria gives each button the radio role. In standard contrast an unselected button can be identified by a passing visible label. A selected toggle needs a 3∶1 state cue even if the label passes. A conventional radio still needs its circle to meet 3∶1.

The complete date or time field must meet the kit target, including 48 px in a machine kit. Check each interactive segment and free-text date input against 24 × 24 CSS px independently of the outer field. A narrower segment can meet the spacing exception in 2.5.8 when a 24 px diameter circle centred on it clears every other target and each other undersized target’s circle. Visually clipped form proxies do not provide a hit area.

Grid and list frames, column headings and separators between resting rows are structural. Check the controls inside them separately. For a read-only date, measure every populated segment as part of the value. Chart series symbols such as squares use the graphical threshold of 3∶1. Their text labels still need text contrast.

**Our interpretation of 1.4.11 for selections.** In standard contrast a row tint is supporting when a visible check or checked box conveys selection at 3∶1 and the label passes. A current sidebar link with a readable label visibly heavier than its peers goes to review in standard contrast. Check whether readers can distinguish it without the tint. A calendar range uses two solid endpoints at 3∶1 against the surface wherever visible. Each selected day exposes selection to assistive technology. Interior numerals must reach 4.5∶1 and, when an endpoint is outside the displayed months, differ from ordinary days in their own ink. The gate sends the supporting band to review. Verify the range also makes sense without colour. In high contrast, require a 3∶1 outline against both the tint and surface around each contiguous run. Inspect both sides, the two ends and continuity across line breaks.

Verify selected and focused states independently, including the focus gap over a solid fill. Disabled labels are measured separately. Although inactive controls are exempt under 1.4.3, we require at least 3∶1 for a selected disabled date.

Run the [pixel gate and accessibility audit](../tools/a11y/README.md) together. Inspect unresolved axe contrast checks in `contrast-review.json`. The pixel gate checks rendered state backgrounds, including relief and interactive washes. Its samples cannot cover arbitrary product surfaces.

## Contrast on texture

The background behind a letter can differ from the background one pixel away. The [accessibility audit](../tools/a11y/README.md#texture) measures the strongest possible ink, even between dots and under a fade. It composites the resolved `--able-color-texture-ink` once over the painted page or band, then applies intervening translucent fills and interaction washes in order. An opaque card stops the walk. Text, control edges and focus outlines use the same background calculation.

A separate paint test captures empty page and group grounds in each scheme at each intensity. It compares every channel with the full-ink bound, allowing one 8-bit step for raster rounding. That catches patterns whose lines stack at intersections.

The control pixel gate samples the pixels behind real text strokes on the default page, a warm flat canvas and every intensity of dots, grid and grain. On textured pages it measures twice, first with the pattern as drawn and then with the mask fully open. The second pass puts maximum ink beneath even a short link between dots. The lowest ratio across all strokes and both passes must reach 4.5∶1 for each enabled label. A label with no measurable strokes fails the gate.

Verify the pattern disappears in forced colours, increased contrast, reduced transparency and print. Check motion and pointer behaviour and keep decorative elements hidden from assistive technology. Custom images, stacked layers and arbitrary host fills need their own contrast checks.

## Criterion ledger

Each row identifies support and an acceptance check. Product checks remain open until performed in the deployed flow. **Scan** means a partial signal from the [Chromium harness](../tools/a11y/README.md), **keys** a story or browser walk, **review** a human acceptance task. Neither review instructions nor available primitives imply a pass. [Understanding WCAG](https://www.w3.org/WAI/WCAG22/Understanding/) describes exceptions. The obsolete parsing criterion 4.1.1 is absent in 2.2.

| Criterion | System support | Product responsibility and verification | Limits or gaps |
| --- | --- | --- | --- |
| 1.1.1 A · Non-text content | Icon, Avatar, chart labels | Scan names, review alternatives in context | Meaning needs review |
| 1.2.1 A · Audio or video alone | MediaFrame hosts content | Review equivalent transcript or audio description | Media supplied by author |
| 1.2.2 A · Recorded captions | Native media can carry tracks | Review synchronisation, speakers and sounds | No caption production |
| 1.2.3 A · Recorded description or alternative | Content slots | Review description or time-based alternative | Content dependent |
| 1.2.4 AA · Live captions | Embed support | Review real-time caption coverage | Live service untested |
| 1.2.5 AA · Recorded audio description | Media slots | Review described soundtrack for essential visuals | Author supplied |
| 1.3.1 A · Structure and relationships | Labels, groups, headings, grid headers | Scan and inspect tree for names and associations | Compositions can lose semantics |
| 1.3.2 A · Meaningful sequence | Stack and Grid preserve DOM order | Review reading order after every reflow | Visual reordering needs review |
| 1.3.3 A · Sensory cues | Named controls and status text | Review instructions without sight, position or sound | Copy dependent |
| 1.3.4 AA · Orientation | Fluid layouts | Rotate a device in each workflow | Device locks untested |
| 1.3.5 AA · Input purpose | Fields accept autocomplete | Review personal data tokens and autofill | Authors choose purpose |
| 1.4.1 A · Colour | Marks, labels and pressed states | Review in grayscale and forced colours | Custom series and selections need review |
| 1.4.2 A · Audio control | No default system audio | Review autoplay and independent mute or pause | Embedded media untested |
| 1.4.3 AA · Text contrast | Solved foreground pairs | Scan and sample final pixels including placeholders | Gradients and imagery need review |
| 1.4.4 AA · Resize text | rem type, wrapping labels | Scan doubled root size, review browser zoom | Fluid and fixed units differ |
| 1.4.5 AA · Text in images | Live text and SVG | Review promotional art and diagrams | Supplied artwork untested |
| 1.4.10 AA · Reflow | Responsive layouts and local grid scroll | Scan 320 px, review landscape and all actions | Local clipping and exceptions need review |
| 1.4.11 AA · Non-text contrast | Strong borders, focus and choice marks | Scan edges, review essential states and icons | Review decorative edges and high contrast separately |
| 1.4.12 AA · Text spacing | Flexible rows | Scan 1.5 line height, 2em paragraph, .12em letter and .16em word spacing | Ellipsis and visual collisions need review |
| 1.4.13 AA · Hover or focus content | Tooltip and Popover dismissal | Keys and pointer review for dismissible, hoverable, persistent content | Custom overlays untested |
| 2.1.1 A · Keyboard | React Aria controls | Keys through every action, including alternatives to gestures | Product shortcuts and custom canvas untested |
| 2.1.2 A · Keyboard traps | Modal containment and Escape | Keys forward and back through nested controls, verify exit | Hosts and embeds need review |
| 2.1.4 A · Character shortcuts | Focus-scoped typeahead | Review single-key commands for disable, remap or focus scope | Global bindings owned by app |
| 2.2.1 A · Adjustable time | Persistent actionable toast, configurable arm window | Review warning, extension and alternatives | Machine limits require individual assessment |
| 2.2.2 A · Pause or stop | Marquee pause, reduced motion | Keys and review updating feeds and movement beyond five seconds | Reduced motion alone is insufficient |
| 2.3.1 A · Flashing | Restrained motion tokens | Review combined flashes and media against thresholds | No flash analysis |
| 2.4.1 A · Bypass repeated blocks | AppShell and landmarks | Keys from page start to main and validate target | Page assembly dependent |
| 2.4.2 A · Titles | Route naming convention | Review title on every route and state change | Host supplies title |
| 2.4.3 A · Focus order | Composite navigation, return focus | Keys after open, close, delete, submit and reflow | Dynamic routing needs review |
| 2.4.4 A · Link purpose | Link and ButtonLink | Scan names, review destination in context | Ambiguous copy needs review |
| 2.4.5 AA · Multiple ways | Sidebar, breadcrumbs, command search | Review paths to non-process pages | Site map and coverage owned by app |
| 2.4.6 AA · Headings and labels | Heading, Field and section titles | Review purpose and hierarchy | Wording needs review |
| 2.4.7 AA · Visible focus | Token rings, forced-colour styles | Scan Tab stops and review roving items | Outline heuristic misses custom indicators |
| 2.4.11 AA · Focus obscuration | Scroll margins and contained overlays | Scan hit points, review sticky regions, banners and virtual keyboard | Partial coverage requires inspection |
| 2.5.1 A · Pointer gestures | Buttons and single-point choices | Review alternatives to multi-point and path gestures | Custom surfaces untested |
| 2.5.2 A · Pointer cancellation | Press and release semantics | Review move-away, abort, undo and long press | Test physical devices |
| 2.5.3 A · Label in name | Visible action text and labels | Scan, compare tree names with speech commands | Speech input untested |
| 2.5.4 A · Motion actuation | No required device motion in controls | Review equivalent controls and disable gesture sensing | Hardware untested |
| 2.5.7 AA · Dragging | Slider rail, switch press, keyboard reorder | Try single-pointer alternatives without dragging | Keyboard reorder alone is insufficient |
| 2.5.8 AA · Minimum targets | Hit tokens, label targets, pseudo-elements | Scan against 24 CSS px and kit size, review spacing exceptions | Hit slop can overlap |
| 3.1.1 A · Page language | Locale support | Set html lang and inspect rendered page | Story scope excludes host |
| 3.1.2 AA · Language changes | Native lang attributes | Review mixed-language content | Translation dependent |
| 3.2.1 A · On focus | Explicit actions | Keys through fields and automatic tabs, check context | App callbacks can navigate |
| 3.2.2 A · On input | Form submit and manual activation | Review changes, warn before navigation | Callbacks owned by app |
| 3.2.3 AA · Consistent navigation | Shell and sidebar | Review relative order across routes | Requires multiple pages |
| 3.2.4 AA · Consistent identification | Shared labels and icons | Review same actions across views | Copy and icon choice vary |
| 3.2.6 A · Consistent help | Header, sidebar and footer slots | Review recurring help in same relative order | Site-wide review needed |
| 3.3.1 A · Identify errors | Invalid state, field message, ErrorSummary | Keys on blur and submit, inspect associations | Server errors must be mapped |
| 3.3.2 A · Labels and instructions | Persistent labels and help | Review units, formats and required markers | Placeholders disappear |
| 3.3.3 AA · Error suggestions | Field accepts corrective text | Review actionable fixes with safe examples | Domain and security dependent |
| 3.3.4 AA · Error prevention | AlertDialog and undo patterns | Review legal, payment, data and test submissions for reversal, checks or confirmation | Persistence owned by app |
| 3.3.7 A · Redundant entry | Controlled fields and autocomplete | Repeat process and verify earlier data is available to select or filled in | Workflow state owned by app |
| 3.3.8 AA · Accessible authentication | PasswordField and PinInput | Review paste, manager support and an alternative to cognitive tests | Identity provider and recovery untested |
| 4.1.2 A · Name, role and value | React Aria and native semantics | Scan, keys and tree snapshots before and after actions | Browser and AT combinations untested |
| 4.1.3 AA · Status updates | Status, alert and live logs | Inspect mutations, then listen for timing and duplication | Speech output unverified |

## Keyboard reference

Use the [ARIA Authoring Practices patterns](https://www.w3.org/WAI/ARIA/apg/patterns/) as a review guide. The table describes intended operation and the stories to exercise. It is not a list of individually verified key combinations. Tab and Shift+Tab move between controls or composites. Horizontal arrows below assume left-to-right text. Test the reverse direction in context. Do not put positive tabindex values on wrappers.

| Component | Keys and expected result |
| --- | --- |
| Button, ToggleButton, icon actions | Enter or Space activates. A toggle exposes pressed state. A pending action retains focus. |
| Link, ButtonLink, Sidebar, Breadcrumbs, SiteFooter | Tab to each enabled link and Enter to follow. Expose the current location. |
| Checkbox, CheckboxGroup, Switch | Tab to each, Space changes its state. Read-only values stay unchanged. |
| RadioGroup, SegmentedControl, ModeSelector | Tab enters the current choice. Arrows move and select. Space chooses the focused option. |
| ToggleButtonGroup, Toolbar, SoftKeyBar | Tab into the group, arrows along its orientation, Space or Enter activates. Skip disabled actions. |
| TextField, TextArea, PasswordField, PinInput | Use native editing, selection and paste. Enter inserts a line in multiline fields. Tab to password visibility. Keep the code one editable value. |
| NumberField, SetpointEditor | Up and Down step. Home and End reach defined bounds where supported. In the editor Escape discards, Tab to the commit action and Enter to apply. |
| SearchField | Type, Enter to submit and Escape to clear. |
| ComboBox | Type to filter, Down opens or moves the active option while input retains focus. Enter accepts and Escape closes. |
| Select | Enter opens the list. Arrows move, Enter selects, Escape cancels and returns to the trigger. |
| ListBox | Arrows, Home, End and typeahead move focus. Enter or Space chooses according to selection mode. |
| Slider | Tab per thumb. Arrows step, Page Up and Page Down take larger steps, Home and End go to limits. Range thumbs cannot cross. |
| DateField, TimeField | Type localised segments. Left and Right move between parts, Up and Down change values. |
| Calendar, RangeCalendar | Arrows move by day or week, Page Up and Page Down change month, Enter selects. Select both endpoints for a range. |
| DatePicker, DateRangePicker | Edit segments or Tab to the opener and Enter. Use calendar keys, Escape to dismiss. |
| TagGroup, TagField | Arrows move between tags. Delete or Backspace removes and moves to a neighbour. In TagField type and Enter to add. |
| FileUpload | Tab to the chooser and activate it. Reach retry and remove through the same keyboard path. Preserve a visible chooser alongside drop. |
| InlineEdit | Enter starts and submits an edit. Escape discards. Check return to the edit button. |
| Form, ErrorSummary | Submit with Enter or the submit button. A refused submit always shows the summary. With one problem, focus goes to that field; with two or more, to the summary. Activate a summary link to focus its field. With `errorSummary={false}`, focus goes to the first invalid field. |
| Menu, SubmenuTrigger | Down opens. Up and Down navigate, Right opens a submenu, Left returns, Enter invokes, Escape restores the opener. |
| Tabs | Arrows move within the list. Manual activation waits for Enter or Space. Tab reaches any visible paging chevrons before the panel or its first control. Enter and Space page the list. |
| Disclosure, Accordion, FAQ | Enter or Space expands the heading button. Tab reaches newly exposed actions. |
| Tooltip | Focus the trigger to read the description. Escape hides it without moving focus. Keep interactive content in a popover. |
| Popover, Dialog, AlertDialog, Sheet | Activate the opener. Cycle Tab within modal content. Escape dismisses when allowed. Provide a visible exit and restore focus. Start destructive confirmations on Cancel. |
| Toast | New notices leave focus in place. Tab to the notice, then Undo or Close. Restore meaningful focus when dismissed. Test F6 with the host browser. |
| List, Table, DataGrid, EventLog | Tab enters a row or preceding scroll region. Arrows navigate rows and cells, Space selects where enabled. Enter on a sortable header requests a sort. EventLog accepts filter text and Escape clears. |
| Tree | Treegrid rows use Up and Down, Right to expand and Left to collapse or reach a parent. Typeahead finds a row. Enter selects. For reorder, reach the handle, Enter to start, arrows to an insertion point, Enter to drop or Escape to cancel. The Reorder menu also offers single-click moves. |
| SplitPane | Focus separator. Left and Right resize, Home and End reach bounds. Enter collapses and moves to the restore button. |
| Charts, TrendChart | For interactive Charts use arrows and Home or End to inspect points. Reach the equivalent table button with Tab. Exercise TrendChart's pause and data controls separately. |
| CommandPalette | Open via search or Ctrl/Command+K. Type to filter. Arrows and Enter choose. Escape clears or closes. |
| Pagination, Stepper, FilterBar | Tab through enabled actions. Enter or Space invokes. At a page limit move focus off the newly disabled action. Identify the current step. |
| SiteHeader, AppShell | Tab to navigation or menu opener. Enter opens compact navigation. Escape returns to the opener. |
| PricingTable, ComparisonTable | Tab to the current billing or plan radio and use arrows to switch. Review updated prices, column headings and included feature descriptions. |
| Article, Contents, PrevNext, ChangelogEntry, Prose | Tab to section links, footnotes or adjacent pages. Enter follows. Check that in-page links reach their headings and return links lead back. |
| CodeBlock | Tab to Copy and Enter to copy. Announce success or offer manual selection if clipboard access fails. |
| Marquee | Space or Enter on the row (or its separate Pause button with `pauseControl`) toggles playback. Tab away and verify the pause persists. Check still and reduced modes without a running loop. |
| NumericKeypad | Type digits, decimal and Backspace, or navigate keys with arrows and activate with Space. |
| ArmedAction | Enter arms, Tab to a separate action, Space confirms. Escape, leaving or expiry disarms. Default window is five seconds. |
| HoldToConfirm | Hold then release, or use short Enter, Tab and Enter to confirm. Escape cancels. The alternative currently expires after ten seconds. |
| AlarmBanner, AlarmList | Tab between named actions and activate with Enter or Space. Check the target tag, acknowledgment state and shelf duration. |
| Banner, EmptyState, PageState, PageHeader, other layout and display components | Static content has no keyboard command. Give embedded links and actions their native keys. Expose progress with an accessible name and value. |

## Review evidence and limits

On a refused submit, the layout check allows a newly focused ErrorSummary and new field errors to push later controls down by the measured height of the messages and gaps. It still checks for horizontal movement and extra displacement.

The [audit instructions](../tools/a11y/README.md) describe the reports, matrix and comparison rules. The baseline records outstanding review items. It does not waive a criterion.

In Chromium with friendly product light, independent keyboard walks and accessibility snapshots showed the following.

- Menu moved from Duplicate through Export to PDF, then back to Document. ComboBox kept input focus while pointing to Freya, accepted the selection and closed on Escape. ListBox typeahead selected Owner.
- Automatic tabs selected Security on Right. Manual tabs retained Profile until Enter. Disclosure exposed Start a return. Toolbar skipped the disabled Remove file. Switch exposed checked and the Volume slider exposed the updated number.
- Rename opened on Save and cycled through the input. Delete opened on Cancel. Escape restored both triggers. Removing June moved focus to Kai. Archive created an alert without taking focus and Undo returned to Archive.
- The Projects grid exposed row headers, mixed select-all and selected rows. The live log named Project and the sort direction. DataGrid selected order 4218, announced the count and moved to the next row. Tree moved to a child and parent, found Archive by typing and moved North Pier after East Depot using keyboard drag and drop.
- The form exposed required and invalid states, identified the missing @ and updated a mounted status to “Saved.” after correction. Both machine guard examples announced arming instructions and returned to their safe initial state on Escape.

Single-click checks moved the Volume slider from 40 to 80 and toggled the switch. In a timed browser check ArmedAction disarmed after about five seconds with focus back on Arm. Undo was still available six seconds after archiving. A six-second observation does not establish indefinite persistence.

These observations concern DOM state, browser accessibility trees and live-region mutations. **No real screen-reader testing was performed with VoiceOver, NVDA, JAWS or TalkBack.** Verify speech, interruption, repeated messages, browse mode and touch exploration with those tools. Test real high-contrast devices, voice control, magnification, touch, RTL, translated copy, timing, complete journeys and native Aluminium separately. Compare hover, pressed and animation frames visually as well as any state left visible by a story.

## Outstanding review items

The latest full run on 21 December 2026 covered 9,684 cases: 807 stories in six kits, light and dark, on a single build, including the new agent family. It reported no new or increased findings. The accepted measurements below are the only allowances made since the first baseline.

The run leaves 9,106 measurements for review and 38,932 nodes where axe could not determine contrast. The pixel contrast gate covers representative controls, not those nodes. Passing the gate does not establish WCAG conformance or screen-reader compatibility.

### Baseline decisions

Each allowance applies only to the named story, rule, part and recorded kit and scheme counts. A different part, another story or an increase above the recorded count fails. These decisions do not establish that a product using the component meets WCAG.

| Story | Accepted measurements | Reason |
| --- | --- | --- |
| `components-commandpalette--preview`, `components-commandpalette--preview-pane` and `components-commandpalette--rich-results` | `focus/ring able-Field-input` and `forced/ring able-Field-input` | The dialog has one text field. It shows the insertion caret on focus. The outline probe cannot see that cue. Confirm caret visibility with the user's colour settings. |
| `components-charts--compare` and `components-charts--shared-axes` | `normal/overlap span/span`, `narrow/overlap span/span`, `spacing/overlap span/span` and `double/overlap span/span` for each story | Circles and squares encode plotted points. Close values place the marks together on the shared scale. Moving the marks would change the values they depict. The table supplies exact values. |
| `components-segmentedcontrol--uneven-labels` | `normal/clip able-Segment-label`, `narrow/clip able-Segment-label`, `spacing/clip able-Segment-label` and `double/clip able-Segment-label` | The story deliberately demonstrates widths where labels no longer fit. Use a wider control or shorter labels in a product. |
| `components-segmentedcontrol--uneven-labels` | `spacing/overlap able-Segment-label/able-Segment-label` | Increased text spacing pushes adjacent labels together in the deliberately constrained examples. |
| `components-segmentedcontrol--uneven-labels` | `forced/ink able-Segment-button` | The deliberately overfull last example places the selected label outside the indicator bounds used to estimate its backing. This records the limit of that example. Product labels still need legible forced-colour ink. |

### Machine HelpTip targets

Use 48 × 48 CSS px wherever there is room. A tip near another control keeps its full 48 px width and uses the available height, extending farther above the glyph when needed. The recorded targets are at least 29 px tall. This is a kit sizing decision. The WCAG 2.5.8 minimum remains 24 × 24 CSS px. The probe checks the offset hit area against other targets and rejects overlaps, insufficient width and heights below the permitted minimum regardless of the recorded count.

Each row records only `kit able-HelpTip` in the two machine kits. The count applies separately to each language and scheme. In settings rows the label spans the grid, so the probe checks the title, indicator and pointer ownership in the tip’s reserved column.

| Story | Short targets per case | Observed heights (CSS px) |
| --- | ---: | --- |
| `components-checkbox--group-tip` | 1 | 33, 40 |
| `components-helptip--beside-text` | 3 | 29, 32, 33, 36, 40, 43 |
| `components-helptip--default` | 1 | 36, 39 |
| `components-helptip--in-running-text` | 1 | 33, 36 |
| `components-helptip--keyboard` | 1 | 36, 39 |
| `components-helptip--long-text` | 1 | 33, 36 |
| `components-helptip--one-at-a-time` | 3 | 33, 36 |
| `components-helptip--open` | 1 | 36, 39 |
| `components-helptip--target` | 2 | 33, 40 |
| `components-helptip--touch` | 1 | 36, 39 |
| `components-radiogroup--descriptions-as-tips` | 2 | 33, 40 |
| `components-radiogroup--keyboard-control-at-end` | 1 | 33, 40 |
| `components-textfield--help-tip` | 2 | 33, 40 |
| `components-textfield--keyboard-help-tip` | 1 | 33, 40 |

### Verified fixes and measurement rules

- A React Aria collection row that takes focus only for reading has no pointer target to size. EventLog uses this pattern. Selection, actions, links and disclosure still require targets. The probe measures child controls separately, keeps ambiguous rows in scope and checks keyboard focus independently.
- Small DateField and DatePicker parts in `components-datefield--sizes` and `components-datepicker--sizes` intentionally measure 21.25–23.03 px across. All 24 undersized parts met the spacing exception in 2.5.8. The complete fields met their kit targets.
- Follow-up checks cleared the empty ListBox focus ring, read-only checkbox and radio outlines, Calendar tab order and range ends, DateRangeFilter clipping, the DatePicker zone overlap, the DataGrid move target and the SiteHeader keyboard journey. The SplitPane separator remained visible above and below its centre button. Squircle’s generated fill was measured at the page’s CSS zoom.

### Earlier baseline and manual review

| Signal | Reason to keep reviewing |
| --- | --- |
| Target size | Date and time segments, inline links, footnotes and stepper groups can measure under 24 px. Check actual clickable areas, centre spacing and applicable exceptions on each page. The narrow calendar passed its 24 px assertion but fell below the larger machine target. Check compact grid cells and segmented inputs against the kit too. |
| Focus coverage | Check scrolling, portal position and the actual focused item at each stop. Nine sampled points cannot establish total obstruction. |
| Control contrast | Many low-contrast edges surround already named buttons and machine keys or mark separators and selected tints. Determine whether the edge is essential to identify the control or state. Inspect idle PIN fields and selected surfaces in particular. Check the offset gap or inner contrasting ring on solid accent fills. |
| Text contrast | Series symbols use the graphical contrast threshold. Verify essential marks against adjacent colours at 3∶1 and accompanying labels at text thresholds. Confirm the same information is available without colour. |
| Pending button announcement (upstream) | React Aria's Button announces a change to `isPending` by adding `<div role="img" aria-labelledby="{button id}">` to its live region for seven seconds. If the button unmounts first the node is left without a name and axe reports `role-img-alt`. It is visually hidden and removes itself. Storybook's axe run excludes `[data-live-announcer]`; exclude it in page-level runs too, and remove the exclusion when React Aria names the node directly. |
| Clipping and collisions | Check virtual DataGrid rows after scrolling and in forced colours, where the rendered count can change. Check truncated tags, calendar days with doubled text, comparison amounts, sticky headers over code, logos, counters, pattern examples and the type specimen. Inspect transient status text in upload, edit, password and tag journeys. The overlap check excludes fully clipped live messages. Confirm visible content and controls remain available. |
