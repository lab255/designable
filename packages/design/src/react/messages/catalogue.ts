/** Create one namespace without widening its keys or the arguments of its formatters. */
export function defineMessages<
  N extends string,
  T extends Record<string, string | ((...args: never[]) => string)>,
>(namespace: N, defaults: T) {
  return { [namespace]: defaults } as Record<N, T>;
}

const characters = (count: number, locale: string) =>
  count.toLocaleString(locale) + (new Intl.PluralRules(locale).select(count) === 'one' ? ' character' : ' characters');

// Separate bindings let the package ship only the namespaces a component reads.
export const machineStatus = /* @__PURE__ */ defineMessages('machineStatus', {
  running: 'Running', ready: 'Ready', stopped: 'Stopped', fault: 'Fault', interlocked: 'Interlocked', offline: 'Offline',
  off: 'Off', manual: 'Manual', auto: 'Auto',
  pump: 'Pump', valve: 'Valve', motor: 'Motor', heater: 'Heater',
  mode: 'Mode',
  locked: 'Mode changes are locked',
  unavailable: (modes: string[]) => modes.join(', ') + ' unavailable',
  status: 'Machine status',
  operator: 'Operator',
  connected: 'Connected',
  disconnected: 'Disconnected',
  lastData: (time?: string) => 'Last data ' + (time ?? 'unknown'),
});
export const machineAlarm = /* @__PURE__ */ defineMessages('machineAlarm', {
  high: 'High', medium: 'Medium', low: 'Low',
  alarms: 'Alarms',
  viewOnly: 'View only',
  acknowledge: 'Acknowledge',
  acknowledged: 'Acknowledged',
  unacknowledged: 'Unacknowledged',
  shelve: (minutes: number, locale: string) => 'Shelve ' + minutes.toLocaleString(locale, { useGrouping: false, maximumFractionDigits: 20 }) + ' min',
  unshelve: 'Unshelve',
  shelvedUntil: (time: string) => 'Shelved until ' + time,
  status: (source: string, acknowledgement: string, shelf?: string) =>
    source + ' · ' + acknowledgement + (shelf ? ' · ' + shelf : ''),
  actionName: (action: string, source: string, message: string) => action + ' ' + source + ' ' + message,
  shelfName: (action: string, source: string, message: string) => action + ', ' + source + ' ' + message,
  actions: (source: string, message: string) => 'Actions for ' + source + ' ' + message,
  sortTime: 'Sort by time',
  sortPriority: 'Sort by priority',
  clear: (since?: string) => 'No active alarms' + (since ? ' since ' + since : ''),
  eventLog: 'Event log',
  filter: (name: string) => 'Filter ' + name,
  count: (matches: number, total: number, locale: string) =>
    matches.toLocaleString(locale, { useGrouping: false }) + ' of ' + total.toLocaleString(locale, { useGrouping: false }),
  search: 'Search time, source or message',
  event: 'Event',
  noMatches: (filter: string) => 'No events match “' + filter + '”',
  clearSearch: 'Clear search',
  empty: 'No events recorded',
  scroll: 'Scroll for more events',
});
export const machineValue = /* @__PURE__ */ defineMessages('machineValue', {
  badQuality: 'Bad quality', stale: 'Stale', aboveLimit: 'Above limit', belowLimit: 'Below limit',
  rising: 'rising', steady: 'steady', falling: 'falling',
  invalidCapacity: 'Invalid capacity',
  invalidScale: 'Invalid scale',
  set: (value: string, unit?: string) => 'Set ' + value + (unit ? ' ' + unit : ''),
  limits: (low: string, high: string, unit?: string) => 'Limits ' + low + ' – ' + high + (unit ? ' ' + unit : ''),
  normal: (low: string, high: string, unit: string) => 'Normal ' + low + ' – ' + high + ' ' + unit,
  capacity: (value: string, unit: string) => 'Capacity ' + value + ' ' + unit,
  noData: 'No data',
  latestMissing: 'Latest sample missing',
  latest: (value: string, unit: string, outside: boolean) => value + ' ' + unit + (outside ? ', outside limits' : ''),
  summary: (latest: string, low: string, high: string, count: number, total: number, locale: string) =>
    latest + ', Low ' + low + ', High ' + high + ', ' + count.toLocaleString(locale, { useGrouping: false }) +
    ' of ' + total.toLocaleString(locale, { useGrouping: false }) + ' samples',
  unknownTime: 'Unknown',
  gap: (count: number, locale: string) => 'No data · ' + count.toLocaleString(locale, { useGrouping: false }) + ' missing',
  samples: (count: number, locale: string) => 'Samples (' + count.toLocaleString(locale, { useGrouping: false }) + ')',
  table: (name: string) => name + ' samples',
  time: 'Time', timeUtc: 'Time UTC',
  value: (unit: string) => 'Value (' + unit + ')',
  missing: 'Missing',
  empty: 'No samples available',
});
export const machineInput = /* @__PURE__ */ defineMessages('machineInput', {
  keypad: 'Numeric keypad',
  sign: 'Change sign', decimal: 'Decimal', backspace: 'Backspace',
  deleteDigit: 'Delete last digit', delete: 'Delete', clear: 'Clear',
  increase: 'Increase', decrease: 'Decrease',
  cancel: 'Cancel', confirm: 'Confirm',
  digits: (count: number, length: number, locale: string) =>
    count.toLocaleString(locale, { useGrouping: false }) + ' of ' + length.toLocaleString(locale, { useGrouping: false }) + ' digits',
  current: (value: string, unit: string) => 'Current ' + value + ' ' + unit,
  change: (previous: string, draft: string, unit: string) => previous + ' → ' + draft + ' ' + unit,
  lower: (value: string, unit: string) => 'At lower limit ' + value + ' ' + unit,
  upper: (value: string, unit: string) => 'At upper limit ' + value + ' ' + unit,
  range: (low: string, high: string, unit?: string) => 'Range ' + low + ' to ' + high + (unit ? ' ' + unit : ''),
  invalid: (low: string, high: string, unit?: string) => 'Enter a value from ' + low + ' to ' + high + (unit ? ' ' + unit : ''),
  draft: (value: string, unit: string) => 'Draft ' + (value || 'empty') + ' ' + unit,
});
export const armedAction = /* @__PURE__ */ defineMessages('armedAction', {
  arm: 'Arm', disarm: 'Disarm', armed: 'Armed', disarmed: 'Disarmed', expired: 'Expired · Disarmed',
  actionName: (action: string, label: string) => action + ' ' + label,
  countdown: (seconds: number, locale: string) => seconds.toLocaleString(locale, { useGrouping: false }) + ' s',
  duration: (seconds: number, locale: string) =>
    'for ' + seconds.toLocaleString(locale, { useGrouping: false, maximumFractionDigits: 20 }) + ' seconds. Escape to cancel.',
});
export const holdToConfirm = /* @__PURE__ */ defineMessages('holdToConfirm', {
  hold: (label: string) => 'Hold to ' + label,
  cancel: 'Cancel',
  confirm: (label: string) => 'Confirm ' + label,
  armed: (seconds: number, locale: string) => 'Tab to confirm within ' + seconds.toLocaleString(locale) + ' s or Escape to cancel',
  release: 'Release to confirm',
  duration: (seconds: number, locale: string) =>
    'Hold ' + seconds.toLocaleString(locale, { useGrouping: false, maximumFractionDigits: 20 }) + ' s',
  keyboard: 'Enter, then Tab to confirm',
});
export const procedureSteps = /* @__PURE__ */ defineMessages('procedureSteps', {
  step: (index: number, total: number, locale: string) =>
    'Step ' + index.toLocaleString(locale, { useGrouping: false }) + ' of ' + total.toLocaleString(locale, { useGrouping: false }),
  complete: 'Complete',
  inactive: 'No active step',
});
export const interlockList = /* @__PURE__ */ defineMessages('interlockList', {
  label: 'Start permissives',
  summary: (met: number, total: number, locale: string) =>
    met.toLocaleString(locale, { useGrouping: false }) + ' of ' + total.toLocaleString(locale, { useGrouping: false }) + ' met',
  noFeedback: 'No feedback',
  waiting: 'Waiting for controller feedback',
  met: 'Met', blocked: 'Blocked', unknown: 'Unknown',
});
export const pipeLine = /* @__PURE__ */ defineMessages('pipeLine', {
  forward: 'Forward', reverse: 'Reverse', stopped: 'Stopped', unknown: 'Unknown',
  description: (label: string, flow: string, locale: string) => label + ', ' + flow.toLocaleLowerCase(locale),
});
export const softKeyBar = /* @__PURE__ */ defineMessages('softKeyBar', { label: 'Soft keys' });
export const sidebar = /* @__PURE__ */ defineMessages('sidebar', { label: 'Navigation' });
export const dialog = /* @__PURE__ */ defineMessages('dialog', {
  close: 'Close',
  pending: 'In progress',
  failed: 'Couldn’t complete the action. Try again.',
});
export const commandPalette = /* @__PURE__ */ defineMessages('commandPalette', {
  search: 'Search',
  title: 'Command palette',
  input: 'Search commands',
  placeholder: 'Find a page or action',
  clearSearch: 'Clear search',
  searching: 'Searching…',
  failed: 'Search failed. Try again.',
  empty: 'No results. Try a different name.',
  recent: 'Recent',
  results: 'Search results',
  commands: 'Commands',
  preview: 'Preview',
  close: 'Close',
  control: 'Ctrl',
  resultCount: (count: number, locale: string) =>
    count.toLocaleString(locale) +
    (new Intl.PluralRules(locale).select(count) === 'one' ? ' result' : ' results'),
});
export const dataGrid = /* @__PURE__ */ defineMessages('dataGrid', {
  rowGone: (id: string) => `${id} is no longer available`,
  hiddenBy: (label: string) => `Hidden by the ${label} filter`,
  columnHidden: (label: string) => `The ${label} column is hidden`,
  unavailable: 'Could not show this row',
  detailsFor: (name: string) => 'Details for ' + name,
  drag: (name: string) => 'Drag ' + name,
  move: (name: string) => 'Move ' + name,
  moveUp: 'Move up',
  moveDown: 'Move down',
  moved: (names: string[], target: string, after: boolean) =>
    'Moved ' + names.join(', ') + (after ? ' after ' : ' before ') + target,
  noResults: 'No results',
  clearColumns: 'Clear column filters',
  noMatches: (summary: string) => 'No matches for ' + summary,
  selection: 'Selection',
  details: 'Details',
  resize: 'Resize',
  reorder: 'Reorder',
  moveColumn: 'Move',
  loading: (label: string) => 'Loading ' + label + '…',
  noColumns: 'No columns configured',
  chooseColumn: 'Choose a column to identify each row.',
  failed: (label: string) => 'Couldn’t load ' + label,
  retry: 'Try again',
  empty: (label: string) => 'No ' + label + ' yet',
  clearAll: 'Clear all',
  moveHint: 'Drag or use the Move menu to change the order.',
  sortedHint: 'Choose Custom order to move rows.',
  customOrder: 'Custom order',
  total: (count: number, label: string, locale: string) => count.toLocaleString(locale) + ' ' + label,
  selectPage: 'Select page',
  selectAll: 'Select all',
  display: 'Display',
  compact: 'Compact rows',
  showColumn: (name: string) => 'Show ' + name,
  width: (name: string) => name + ' (px)',
  resetWidths: 'Reset widths',
  earlier: (name: string) => 'Move ' + name + ' earlier',
  later: (name: string) => 'Move ' + name + ' later',
  columnPosition: (name: string, position: number, total: number, locale: string) =>
    name + ', column ' + position.toLocaleString(locale) + ' of ' + total.toLocaleString(locale),
  selected: (count: number, locale: string) => count.toLocaleString(locale) + ' selected',
  clearSelection: 'Clear selection',
  comparison: (label: string) => label + ' comparison',
  range: (from: number, to: number, count: number, locale: string) =>
    from.toLocaleString(locale) + '–' + to.toLocaleString(locale) + ' of ' + count.toLocaleString(locale),
  perPage: (count: number, locale: string) => count.toLocaleString(locale) + ' per page',
  rowsPerPage: 'Rows per page',
  selectionHint:
    'Select all selects this page. Selections carry across pages. Clear selection clears every page.',
  pages: (label: string) => label + ' pages',
  sortFilter: 'Sort and filter',
  options: (label: string) => label + ' options',
  filtered: (label: string) => label + ', filtered',
  filter: (label: string) => 'Filter ' + label,
  contains: 'Contains…',
  clearSearch: 'Clear search',
  ascending: 'Ascending',
  descending: 'Descending',
  sort: (label: string, direction: 'ascending' | 'descending') => 'Sort ' + label + ' ' + direction,
  done: 'Done',
  sortLabel: 'Sort',
  filterLabel: 'Filter',
  sortColumn: (label: string) => 'Sort ' + label,
  sortBy: 'Sort by',
  min: 'Minimum',
  max: 'Maximum',
  from: 'From',
  to: 'To',
  clearFilter: 'Clear filter',
  clearFilters: 'Clear filters',
  /** How an applied filter reads in "No matches for …". */
  describeRange: (from: string | undefined, to: string | undefined) =>
    from && to ? from + '–' + to : from ? 'from ' + from : 'up to ' + to,
  describeValues: (values: readonly string[]) => values.join(' or '),
});
export const tabs = /* @__PURE__ */ defineMessages('tabs', { earlier: 'Show earlier tabs', later: 'Show later tabs' });
export const pagination = /* @__PURE__ */ defineMessages('pagination', {
  label: 'Pagination',
  previous: 'Previous page',
  next: 'Next page',
  page: (n: number, locale: string) => 'Page ' + n.toLocaleString(locale),
  summary: (n: number, total: number, locale: string) =>
    'Page ' + n.toLocaleString(locale) + ' of ' + total.toLocaleString(locale),
  /** The visible words around the typed page number: "Page [ 3 ] of 42". */
  pageField: 'Page',
  ofTotal: (total: number, locale: string) => 'of ' + total.toLocaleString(locale),
  pageNumber: 'Page number',
  clamped: (n: number, total: number, locale: string) =>
    'There are ' + total.toLocaleString(locale) + ' pages. Showing page ' + n.toLocaleString(locale) + '.',
});
export const charts = /* @__PURE__ */ defineMessages('charts', {
  amount: 'Amount',
  share: (n: number) => 'Share ' + n,
  empty: 'No chart data available',
  plot: (title: string, kind: 'line' | 'area' | 'bar') => title + ' ' + kind + ' plot',
  showTable: 'View as table',
  hideTable: 'Hide table',
  data: (title: string) => title + ' data',
  category: 'Category',
  missing: 'No reading',
});
export const tree = /* @__PURE__ */ defineMessages('tree', {
  collapse: 'Collapse',
  expand: 'Expand',
  move: (label: string) => 'Move ' + label,
  reorder: (label: string) => 'Reorder ' + label,
  moveUp: 'Move up',
  moveDown: 'Move down',
  loading: 'Loading',
  retry: 'Couldn’t load. Retry',
  loadingItem: (label: string) => 'Loading ' + label + '…',
  loadedItem: (label: string, count: number, locale: string) =>
    label + ' loaded, ' + count.toLocaleString(locale) + (count === 1 ? ' item' : ' items'),
});
export const filterBar = /* @__PURE__ */ defineMessages('filterBar', {
  filters: 'Filters',
  saved: 'Saved views',
  activeView: (name: string) => 'Saved views, ' + name,
  save: 'Save view',
  remove: (key: string, value: string) => 'Remove ' + key + ': ' + value,
  clear: 'Clear all',
  applied: (count: number, locale: string) => (count ? count.toLocaleString(locale) + ' applied' : 'No filters'),
});
export const splitPane = /* @__PURE__ */ defineMessages('splitPane', {
  show: (label: string) => 'Show ' + label,
  hide: (label: string) => 'Hide ' + label,
  resize: (label: string) => 'Resize ' + label,
  /** No longer shown. */
  width: (label: string) => label + ' width (%)',
  hidden: 'Hidden',
  /** No longer shown: the arrow keys on the separator make the pane wider or narrower. */
  wider: (label: string) => 'Make ' + label + ' wider',
  narrower: (label: string) => 'Make ' + label + ' narrower',
  taller: (label: string) => 'Make ' + label + ' taller',
  shorter: (label: string) => 'Make ' + label + ' shorter',
  /** No longer shown: the menu offers sizes (`oneThird`, `half`, `twoThirds`) and the arrow keys step. */
  equal: 'Equal sizes',
  reset: 'Reset size',
  sizes: 'Sizes',
  more: 'More',
  oneThird: 'One third',
  half: 'Half',
  twoThirds: 'Two thirds',
});
export const paneLayout = /* @__PURE__ */ defineMessages('paneLayout', {
  group: (n: number) => 'Pane group ' + n,
  actions: (title: string) => title + ' actions',
  splitRight: 'Split right',
  splitLeft: 'Split left',
  splitDown: 'Split down',
  moveLeft: 'Move left',
  moveRight: 'Move right',
  moveToHeading: 'Move to',
  moveTo: (title: string) => 'Group with ' + title,
  close: 'Close',
  empty: 'No panes open',
  movedTo: (title: string, target: string) => title + ' moved to the group with ' + target,
  splitTo: (title: string, side: 'left' | 'right' | 'above' | 'below') =>
    title + ' moved to a new group ' + (side === 'above' || side === 'below' ? side : 'on the ' + side),
  position: (title: string, position: number, total: number) => title + ', tab ' + position + ' of ' + total,
  closed: (title: string) => title + ' closed',
  side: (titles: string[]) => titles.join(', '),
});
export const propertyList = /* @__PURE__ */ defineMessages('propertyList', {
  copy: 'Copy',
  copyValue: (label: string) => 'Copy ' + label,
  copied: 'Copied',
  copiedValue: (label: string) => label + ' copied',
  failed: 'Copy unavailable. Select the value to copy it.',
});
export const statCard = /* @__PURE__ */ defineMessages('statCard', { up: 'Up', down: 'Down', steady: 'Steady', better: 'better', worse: 'worse' });
export const pageState = /* @__PURE__ */ defineMessages('pageState', { offline: 'Offline', updated: (age: string) => 'Updated ' + age });
export const stepper = /* @__PURE__ */ defineMessages('stepper', {
  error: 'Error',
  complete: 'Complete',
  finish: 'Finish',
  back: 'Back',
  continue: 'Continue',
});
export const comboBox = /* @__PURE__ */ defineMessages('comboBox', {
  empty: 'Nothing to choose from',
  noMatches: (text: string) => 'No matches for “' + text + '”',
  create: (text: string) => 'Create “' + text + '”',
  loading: 'Loading…',
  added: (names: string) => 'Added ' + names,
  removed: (names: string) => 'Removed ' + names,
  chosen: (label: string) => label + ', chosen',
  chosenUnlabelled: 'Chosen',
});
export const button = /* @__PURE__ */ defineMessages('button', {
  pending: 'in progress',
  success: 'done',
  error: 'failed',
  status: (name: string, state: string) => (name ? name + ', ' + state : state),
  longPress: 'Long press, or press Shift + F10, for more options',
});
export const buttonGroup = /* @__PURE__ */ defineMessages('buttonGroup', { more: 'More actions' });
export const splitButton = /* @__PURE__ */ defineMessages('splitButton', {
  menu: 'More options',
  longPress: 'Long press, or press Shift + F10, to open the menu of other options',
});
export const banner = /* @__PURE__ */ defineMessages('banner', { dismiss: 'Dismiss' });
export const breadcrumbs = /* @__PURE__ */ defineMessages('breadcrumbs', {
  label: 'Breadcrumbs',
  more: (count: number, locale: string) =>
    'Show ' +
    count.toLocaleString(locale) +
    ' more ' +
    (new Intl.PluralRules(locale).select(count) === 'one' ? 'level' : 'levels'),
});
export const helpTip = /* @__PURE__ */ defineMessages('helpTip', { help: 'Help', about: (label: string) => 'About ' + label });
export const callout = /* @__PURE__ */ defineMessages('callout', { note: 'Note', tip: 'Tip', warning: 'Warning' });
export const changelog = /* @__PURE__ */ defineMessages('changelog', {
  added: 'Added',
  changed: 'Changed',
  fixed: 'Fixed',
  removed: 'Removed',
  security: 'Security',
  breaking: 'Breaking',
});
export const codeBlock = /* @__PURE__ */ defineMessages('codeBlock', {
  block: 'Code example',
  blockIn: (language: string) => 'Code example, ' + language,
  copy: 'Copy',
  copied: 'Copied',
  failed: 'The browser did not allow copying. The code is selected, so you can copy it yourself.',
  highlighted: (lines: string[]) => 'Highlighted lines: ' + lines.join(', '),
});
export const comparisonTable = /* @__PURE__ */ defineMessages('comparisonTable', {
  feature: 'Feature',
  included: 'Included',
  notIncluded: 'Not included',
  switcher: 'Plan to show',
});
export const contents = /* @__PURE__ */ defineMessages('contents', { label: 'On this page' });
export const marquee = /* @__PURE__ */ defineMessages('marquee', {
  pause: 'Pause',
  pauseHint: 'Select or press Space to pause scrolling.',
  resumeHint: 'Scrolling paused. Select or press Space to resume.',
});
export const prevNext = /* @__PURE__ */ defineMessages('prevNext', { label: 'More pages', previous: 'Previous', next: 'Next' });
export const pricingTable = /* @__PURE__ */ defineMessages('pricingTable', { period: 'Billing period', monthly: 'Monthly', yearly: 'Yearly' });
export const prose = /* @__PURE__ */ defineMessages('prose', {
  linkToSection: 'Link to this section',
  footnote: (number: number, locale: string) => 'Footnote ' + number.toLocaleString(locale),
  footnotes: 'Footnotes',
  backToText: 'Back to the text',
});
export const siteHeader = /* @__PURE__ */ defineMessages('siteHeader', {
  skip: 'Skip to content',
  nav: 'Main',
  menu: 'Menu',
  closeMenu: 'Close menu',
});
export const testimonial = /* @__PURE__ */ defineMessages('testimonial', { one: 'Testimonial', many: 'Testimonials' });
export const field = /* @__PURE__ */ defineMessages('field', {
  optional: '(optional)',
  required: 'Required',
  /** The button on an error that offers a correction. */
  useSuggestion: (value: string) => 'Use ' + value,
  /** Said when the correction has been filled in. */
  suggestionUsed: (value: string) => 'Changed to ' + value,
});
export const searchField = /* @__PURE__ */ defineMessages('searchField', { clear: 'Clear search' });
export const textArea = /* @__PURE__ */ defineMessages('textArea', {
  limit: (limit: number, locale: string) => 'Up to ' + characters(limit, locale) + '.',
  used: (used: number, limit: number, locale: string) => used.toLocaleString(locale) + ' / ' + limit.toLocaleString(locale),
  over: (count: number, locale: string) => count.toLocaleString(locale) + ' over',
  left: (count: number, locale: string) => characters(count, locale) + ' left',
  tooMany: (count: number, locale: string) => characters(count, locale) + ' too many',
  shorten: (count: number, locale: string) => 'Shorten this by ' + characters(count, locale) + '.',
});
export const passwordField = /* @__PURE__ */ defineMessages('passwordField', {
  reveal: 'Show password',
  needed: (rules: string[]) => 'Still needed: ' + rules.join(', '),
  complete: 'Password meets every requirement',
  met: ', met',
  notMet: ', not met yet',
});
export const tagField = /* @__PURE__ */ defineMessages('tagField', {
  list: (label: string) => label + ', added',
  listUnlabelled: 'Added',
  added: (tags: string[]) => 'Added ' + tags.join(', '),
  removed: (tags: string[]) => 'Removed ' + tags.join(', '),
  duplicate: (tag: string) => tag + ' is already in the list.',
  full: (limit: number, locale: string) => 'You can add up to ' + limit.toLocaleString(locale) + '. Remove one to add another.',
});
export const errorSummary = /* @__PURE__ */ defineMessages('errorSummary', {
  title: (count: number, locale: string) =>
    'Fix ' + count.toLocaleString(locale) + (new Intl.PluralRules(locale).select(count) === 'one' ? ' problem' : ' problems') + ' to continue',
});
export const fileUpload = /* @__PURE__ */ defineMessages('fileUpload', {
  chooseOne: 'Choose a file',
  chooseMany: 'Choose files',
  dropOne: 'or drop it here',
  dropMany: 'or drop them here',
  /** Above the button, when the drop area stacks. */
  dropOneAbove: 'Drop a file here',
  dropManyAbove: 'Drop files here',
  drop: 'Drop to add',
  /** The rule when any kind of "image", "video" or "audio" will do. */
  anyKind: (kind: string) => 'any ' + kind,
  wrongType: (name: string, types: string) => name + ' is not ' + types + '.',
  tooBig: (name: string, size: string, limit: string) => name + ' is ' + size + '. The limit is ' + limit + '.',
  tooMany: (name: string, limit: number, locale: string) =>
    name + ' was not added. The limit is ' + limit.toLocaleString(locale) +
    (new Intl.PluralRules(locale).select(limit) === 'one' ? ' file.' : ' files.'),
  adding: (names: string[]) => 'Adding ' + names.join(', ') + '.',
  removeFirst: 'Remove the file to choose another.',
  full: (count: number, limit: number, locale: string) =>
    count.toLocaleString(locale) + ' of ' + limit.toLocaleString(locale) + ' files added.',
  list: 'Files',
  done: (size: string) => 'Uploaded, ' + size,
  waiting: (size: string) => 'Waiting, ' + size,
  uploading: (size: string, percent?: string) => 'Uploading' + (percent ? ', ' + percent : '') + ' of ' + size,
  progress: (name: string) => 'Uploading ' + name,
  unknownError: 'It did not upload. Try again.',
  finished: (name: string) => name + ' uploaded.',
  failed: (name: string, reason: string) => name + ' failed. ' + reason,
  removed: (name: string) => name + ' removed.',
  retry: (name: string) => 'Try again: ' + name,
  cancel: (name: string) => 'Cancel ' + name,
  remove: (name: string) => 'Remove ' + name,
  busy: 'Wait for the files to finish uploading.',
  missing: 'Add a file.',
});
export const inlineEdit = /* @__PURE__ */ defineMessages('inlineEdit', {
  placeholder: 'Add text',
  edit: (label: string) => 'Edit ' + label + ':',
  save: 'Save',
  cancel: 'Cancel',
  required: (label: string) => 'Enter ' + (/^[aeiou]/i.test(label) ? 'an ' : 'a ') + label.toLowerCase() + '.',
  saving: 'Saving',
  saved: (label: string) => label + ' saved',
  unchanged: 'No change',
  discarded: 'Change discarded',
  failed: 'It was not saved. Try again.',
});
export const pinInput = /* @__PURE__ */ defineMessages('pinInput', {
  incomplete: (length: number, characters: 'digits' | 'alphanumeric', locale: string) =>
    'Enter all ' + length.toLocaleString(locale) + (characters === 'digits' ? ' digits.' : ' characters.'),
});
export const listBox = /* @__PURE__ */ defineMessages('listBox', { empty: 'Nothing to choose from' });
export const calendar = /* @__PURE__ */ defineMessages('calendar', {
  chooseMonth: (month: string) => month + ', choose a month',
  chooseYear: (year: string) => year + ', choose a year',
  /** @deprecated The header no longer zooms back in; the Back button (`backToDays`) does. */
  showDays: (month: string) => month + ', show its days',
  /** The way out of the month and year views, back to the days that were showing. */
  backToDays: (month: string) => 'Back to ' + month,
  /** A chosen day that can no longer be changed. Other chosen days are named by React Aria. */
  selected: (date: string) => date + ' selected',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousYears: (count: number, locale: string) => 'Previous ' + count.toLocaleString(locale) + ' years',
  nextYears: (count: number, locale: string) => 'Next ' + count.toLocaleString(locale) + ' years',
  months: (year: string) => 'Months, ' + year,
  years: (span: string) => 'Years, ' + span,
});
export const dateRange = /* @__PURE__ */ defineMessages('dateRange', {
  rolling: (direction: 'last' | 'next', count: number, unit: 'day' | 'week' | 'month' | 'quarter' | 'year', locale: string) =>
    (direction === 'last' ? 'Last ' : 'Next ') + (count === 1 ? unit : count.toLocaleString(locale) + ' ' + unit + 's'),
  period: (period: 'this' | 'last' | 'next', unit: 'day' | 'week' | 'month' | 'quarter' | 'year') =>
    unit === 'day'
      ? { this: 'Today', last: 'Yesterday', next: 'Tomorrow' }[period]
      : { this: 'This ', last: 'Last ', next: 'Next ' }[period] + unit,
});
export const datePicker = /* @__PURE__ */ defineMessages('datePicker', {
  suggestedDates: 'Suggested dates',
  suggestedRanges: 'Suggested ranges',
  time: 'Time',
  from: 'From',
  to: 'To',
  done: 'Done',
  missing: 'Enter a date.',
  invalid: 'Invalid date',
  unreadable: (text: string, example: string) =>
    '“' + text + '” is not a date we can read. Try ' + example + ', tomorrow or next Friday.',
  noSuchDay: (month: string, days: number, locale: string) => month + ' has ' + days.toLocaleString(locale) + ' days.',
  timeZone: 'Time zone',
  noZone: (text: string) => 'No zone matches “' + text + '”. Try a large city nearby, or the country.',
  /** Under the zone field: what it can be searched by. */
  zoneHint: 'Type a city, a country or an abbreviation such as PST.',
  clearZone: 'Clear time zone',
  zone: (city: string, offset: string) => city + ' time, ' + offset,
  ownZone: 'Your own time zone',
  youAreIn: (zone: string) => 'You are in ' + zone,
  sameTime: 'The same time where you are',
  localTime: (time: string, day: string) => time + ' on ' + day + ' where you are',
  /** Said after an ISO 8601 date is pasted: what was pasted, then the date it became in this field. */
  pasted: (text: string, reading: string) => 'Pasted ' + text + '. Read as ' + reading + '.',
});
/**
 * What people can type for a date. Each entry is every spelling accepted,
 * separated by commas; case, accents and full stops do not matter. The
 * words may stand before or after what they belong to. Names of months and
 * weekdays are not here: they come from the locale.
 */
export const typedDate = /* @__PURE__ */ defineMessages('typedDate', {
  today: 'today',
  tomorrow: 'tomorrow',
  yesterday: 'yesterday',
  /** "this Friday", "this week" */
  this: 'this',
  next: 'next',
  last: 'last',
  /** "in 3 days" */
  ahead: 'in',
  /** "3 days ago" */
  back: 'ago',
  day: 'day, days, d',
  week: 'week, weeks, w',
  month: 'month, months, m',
  year: 'year, years, y',
  /** Between the parts of a date: "the 3rd of March" */
  joining: 'the, of',
  /** Endings of a day's number: "3rd" */
  ordinals: 'st, nd, rd, th',
  /** Before a time: "Friday at 9:00" */
  at: 'at',
  am: 'am, a.m.',
  pm: 'pm, p.m.',
});
export const dateRangeFilter = /* @__PURE__ */ defineMessages('dateRangeFilter', {
  label: 'Dates',
  anyTime: 'Any time',
  presets: 'Ready-made ranges',
  last: 'Last',
  next: 'Next',
  unit: 'Unit',
  units: (unit: 'day' | 'week' | 'month' | 'quarter' | 'year') =>
    ({ day: 'Days', week: 'Weeks', month: 'Months', quarter: 'Quarters', year: 'Years' })[unit],
  from: 'From',
  to: 'To',
  days: 'Days',
  length: (days: number, locale: string) =>
    days.toLocaleString(locale) + (new Intl.PluralRules(locale).select(days) === 'one' ? ' day' : ' days'),
  inZone: (dates: string, city: string) => dates + ', ' + city + ' time',
  inUtc: (dates: string) => dates + ', UTC',
  backwards: 'The last day is before the first',
  outside: 'Outside the dates there are',
  chooseBoth: 'Choose both days',
  changeOne: 'Change one of the dates.',
  choose: 'Choose a ready-made range, or two days.',
  rolls: (range: string) => range + '. Moves forward each day.',
  moves: (range: string) => range + '. Moves with the calendar.',
  fixed: 'Fixed dates. They stay as they are.',
  cancel: 'Cancel',
  apply: 'Apply',
});
// Agent family
export const agentCall = /* @__PURE__ */ defineMessages('agentCall', {
  approve: 'Approve', approveOnce: 'Approve once', more: 'Approval options', apply: 'Apply',
  count: (n: number, locale: string) => 'Approve ' + n.toLocaleString(locale),
  showAll: (n: number, locale: string) => 'Show all ' + n.toLocaleString(locale),
  request: (name: string, title: string, n: number, locale: string) =>
    name + ' wants to ' + title.replace(/^\p{Lu}(?=\p{Ll})/u, first => first.toLocaleLowerCase(locale)) +
    (n > 1 ? ' × ' + n.toLocaleString(locale) : ''),
  batch: (name: string, n: number, locale: string) => name + ' wants to make ' + n.toLocaleString(locale) + ' changes',
  allow: (tool: string, caller?: string) => 'Always allow ' + tool + (caller ? ' for ' + caller + ' in this session' : ' in this conversation'),
  edit: 'Edit', save: 'Save and approve', cancel: 'Cancel', deny: 'Deny', denyAll: 'Deny all', reason: 'Reason for denying (optional)',
  irreversible: 'You can’t undo this here.',
  confirm: 'Confirm changes', confirmUndo: 'Undo changes?', undo: 'Undo', undoAll: 'Undo all', undone: 'Undone',
  skip: 'Skip', restore: 'Restore', skipped: 'Skipped', retry: 'Retry', notRun: 'Not run', dismiss: 'Dismiss',
  denied: (why: string) => 'Denied: ' + why, expired: (name: string) => 'Expired: ' + name + ' stopped waiting',
  failed: 'Not applied', done: 'Done', running: 'Working…', elsewhere: 'Done elsewhere', proposed: 'Proposed', preview: 'Preview',
  open: (title: string) => 'Open ' + title, review: 'In review', conflict: 'Changed since',
  changed: (now: string, before: string) => 'This is now ' + now + '. The suggestion was based on ' + before + '.',
  keep: 'Keep mine', use: 'Use suggestion', revise: 'Ask to revise', revision: 'Please revise using the current value.',
  parameters: 'Parameters', result: 'Result', details: 'Details', unhide: 'Show anyway', mcp: (server: string) => server + ' · MCP',
  looked: (n: number, locale: string) => 'Looked at ' + n.toLocaleString(locale) + ' things',
  outcome: (ok: number, skipped: number, failed: number, undone: number, locale: string) =>
    [ok && ok.toLocaleString(locale) + ' updated', skipped && skipped.toLocaleString(locale) + ' skipped',
      failed && failed.toLocaleString(locale) + ' not applied', undone && undone.toLocaleString(locale) + ' undone'].filter(Boolean).join(' · '),
});
export const agentDock = /* @__PURE__ */ defineMessages('agentDock', {
  idle: 'Ready', thinking: 'Thinking…', working: 'Working…', still: 'Still working…', waiting: 'Needs your OK',
  question: 'Needs your answer', preview: 'Compare options', paused: 'Paused', done: 'Done', stopped: 'Stopped',
  offline: 'Offline', failed: 'Couldn’t finish', cut_off: 'Reply cut off', declined: 'Declined',
  pause: 'Pause', resume: 'Resume', stop: 'Stop', review: 'Review', undo: 'Undo is available.',
  capped: (n: string) => 'Done ' + n + '. Continue?', progress: (n: string, total: string) => n + ' of ' + total,
  needs: (name: string) => name + ' needs you', next: (n: string) => n + ' more after this',
  start: (name: string) => name + ' is working.', replied: (name: string) => name + ' replied.',
  asks: (name: string, question: string) => name + ' asks: ' + question,
  request: (title: string) => title + '. Review in the assistant.',
});
export const agentQuestion = /* @__PURE__ */ defineMessages('agentQuestion', {
  invalid: 'Check your answer and try again.',
  skip: 'Skip', next: 'Continue', other: 'Another answer', answer: 'Answer', type: 'Type your answer below.',
});
export const agentPreview = /* @__PURE__ */ defineMessages('agentPreview', {
  current: 'Current', suggested: 'Suggested', adjust: 'Adjust…', dismiss: 'Dismiss', apply: (label: string) => 'Apply ' + label,
  review: (label: string) => 'Review ' + label + ' on screen', applied: (label: string) => 'Applied ' + label,
  dismissed: 'Compared options · none applied', changed: (n: string) => 'Values changed since: ' + n + '. Preview updated.',
  value: 'Value', unavailable: 'This option is no longer available.',
});
export const agentMode = /* @__PURE__ */ defineMessages('agentMode', {
  ask: 'Ask', assist: 'Assist', auto: 'Auto', label: 'Mode',
  explain: 'Answers questions and shows previews.', assistDetail: 'Asks before saving changes.',
  machine: 'Proposes changes for you to confirm on screen.',
  automatic: (tools: string, scopes: string) => 'Can run ' + tools + ' in ' + scopes + ' without asking.',
  always: (tools: string) => 'Still asks before: ' + tools + '.', limited: 'No automatic changes are available here.',
  confirm: (name: string) => 'Let ' + name + ' work without asking?', enable: 'Turn on Auto',
  control: 'You can pause, stop or undo at any time.', cancel: 'Cancel',
});
export const agentPermissions = /* @__PURE__ */ defineMessages('agentPermissions', {
  label: 'Permissions', revoke: 'Revoke', all: 'Revoke all', runs: 'Runs without asking', asks: 'Always asks',
  handoff: 'Hands back to you', always: 'Always', conversation: 'This conversation', session: 'This session', none: 'None',
});
export const agentLauncher = /* @__PURE__ */ defineMessages('agentLauncher', { open: 'Open', menu: 'Run controls', review: 'Review' });
export const agentSession = /* @__PURE__ */ defineMessages('agentSession', {
  disconnected: 'The person disconnected.', expired: (name: string) => name + ' stopped waiting.',
  disconnect: 'Disconnect', pause: 'Pause', resume: 'Resume', connected: 'Connected', paused: 'Paused',
  waiting: 'Waiting for you', via: 'via MCP', sessions: 'Conversations', driven: (name: string) => 'Driven from ' + name,
});
export const agentMachine = /* @__PURE__ */ defineMessages('agentMachine', {
  ready: 'Ready to review', stale: 'Out of date', blocked: 'Blocked', applied: 'Applied by operator', dismissed: 'Dismissed',
  reviewing: 'In review on screen', review: 'Review on screen', dismiss: 'Dismiss',
});
export const agentPane = /* @__PURE__ */ defineMessages('agentPane', {
  menu: 'Conversation options', newChat: 'New conversation', close: 'Close assistant',
  back: 'Back to console', greeting: 'How can I help?', hint: 'Ask about this page or compare changes before applying them.',
  offline: 'You’re offline. Messages send when you reconnect.',
});
export const agentComposer = /* @__PURE__ */ defineMessages('agentComposer', {
  label: (name: string) => 'Message ' + name, attach: 'Attach files', send: 'Send', stop: 'Stop', placeholder: 'Ask a question…',
  redirect: (name: string) => 'Or tell ' + name + ' what to do instead', why: (name: string) => 'Tell ' + name + ' why (optional)',
  other: 'Or type your own answer…', mode: (mode: string) => 'Mode: ' + mode,
  context: (name: string) => name + ' can see', summary: (items: string) => 'Can see: ' + items,
  prompts: 'Suggested questions', retry: (file: string) => 'Retry upload of ' + file,
  failed: 'Upload failed', uploading: (file: string) => 'Uploading ' + file,
  invalid: 'Choose a supported file type.',
});
export const agentThread = /* @__PURE__ */ defineMessages('agentThread', {
  label: 'Conversation', latest: 'Jump to latest', earlier: 'Earlier', you: 'You', notice: 'Notice',
  by: (name: string, time: string) => name + ', ' + time,
  queued: 'Sends when the assistant finishes', offline: 'Sends when you’re back online',
  cancel: 'Cancel', retry: 'Retry', copy: 'Copy', copied: 'Copied', copyFailed: 'Couldn’t copy',
  stopped: 'Stopped', failed: 'The assistant couldn’t finish.', unchanged: 'Nothing changed.',
  changed: 'Some changes were applied. Check them before trying again.',
  cut: 'The reply was cut off.', continue: 'Continue', declined: (name: string) => name + ' can’t help with that.',
});
export const agentSources = /* @__PURE__ */ defineMessages('agentSources', {
  label: 'Sources', show: 'Show', unhide: 'Show anyway',
  source: (number: string, title: string) => 'Source ' + number + ': ' + title,
  external: (label: string) => label + ' (opens in a new tab)',
});
export const agentCore = /* @__PURE__ */ defineMessages('agentCore', {
  name: 'Assistant', unavailable: 'This item is unavailable.', offline: 'You’re offline.',
  refused: 'This action is unavailable.', stale: 'Out of date. Review the current conditions.',
  changed: 'Changed since the suggestion.', editing: 'Finish editing first.',
  later: 'You changed this after the assistant did.', manual: 'Reverted by hand.',
  failed: 'Could not complete the request.', invalid: 'Couldn’t read the request.',
  denied: 'The person denied this action.', skipped: 'The person skipped this question.',
  incomplete: 'Not run because the request was incomplete.', dismissed: 'Dismissed.',
  previewed: 'Previewed, not applied.', unknown: 'This tool is unavailable.',
  consequential: 'Requires confirmation', cancel: 'Cancel',
  askUser: 'Ask a question', presentOptions: 'Compare options', showTarget: 'Show evidence',
  describe: (name: string, label: string, before: string, after: string) =>
    `${name} · ${label}. ${before} → ${after}.`,
  mode: (mode: 'ask' | 'assist' | 'auto') => 'Mode changed to ' + ({ ask: 'Ask', assist: 'Assist', auto: 'Auto' })[mode],
});
export const agentTarget = /* @__PURE__ */ defineMessages('agentTarget', {
  elsewhere: 'Done elsewhere', proposal: 'Proposal',
  looking: 'Looking', proposed: 'Proposed', preview: 'Preview', applying: 'Applying',
  conflict: 'Changed since', failed: 'Not applied', question: 'Question', evidence: 'Evidence', changed: 'Changed',
  review: (label: string) => `Proposal for ${label}`,
  badge: (state: string, label: string) => `${state} for ${label}`,
  by: (name: string) => `Changed by ${name}`,
  describe: (state: string, name: string, before: string, after: string) =>
    `${state} by ${name}: ${after} instead of ${before}.`,
  previewed: (before: string, after: string, name: string) =>
    `Preview by ${name}, not applied: ${after} instead of ${before}.`,
  updated: (before: string, after: string, name: string, time: string) =>
    `Changed by ${name} from ${before} to ${after} at ${time}.`,
  changedAt: (name: string, time: string) => `Changed by ${name}, ${time}`,
  asks: (name: string, question: string) => `${name} asks: ${question}`,
  context: 'Press Shift+F10 for actions.', hint: 'Use the badge for actions.',
  shortcut: (key: string, mac: boolean) => `Press ${mac ? '⌘ ' : 'Control+'}${key === '.' ? 'period' : key} to review.`,
  irreversible: 'This action cannot be undone.',
  approve: 'Approve', skip: 'Skip', keep: 'Keep mine', use: 'Use suggestion', revise: 'Ask to revise',
  undo: 'Undo', retry: 'Retry', edit: 'Edit', why: 'Why', menu: 'More actions',
  apply: 'Apply', dismiss: 'Dismiss', next: 'Continue', add: '+1',
  allow: (tool: string) => `Always allow ${tool} in this conversation`,
  allowFor: (tool: string, caller: string) => `Always allow ${tool} for ${caller} in this session`,
  open: (name: string) => `Open in ${name}`,
  offscreen: (n: number, side: 'above' | 'below', locale: string) => {
    const count = new Intl.NumberFormat(locale).format(n);
    const item = new Intl.PluralRules(locale).select(n) === 'one' ? 'item' : 'items';
    return `${count} ${item} to review ${side}`;
  },
  unhide: 'Show anyway', current: 'Current', suggestedValue: 'Proposed', was: 'Was', now: 'Now',
  lower: (amount: string) => amount + ' lower', higher: (amount: string) => amount + ' higher',
  more: 'Show full change', less: 'Show less',
});

// Only the public catalogue and dynamic lookups need all the defaults.
export const enMessages = /* @__PURE__ */ (() => ({
  ...machineStatus,
  ...machineAlarm,
  ...machineValue,
  ...machineInput,
  ...armedAction,
  ...holdToConfirm,
  ...procedureSteps,
  ...interlockList,
  ...pipeLine,
  ...softKeyBar,
  ...sidebar,
  ...dialog,
  ...commandPalette,
  ...dataGrid,
  ...tabs,
  ...pagination,
  ...charts,
  ...tree,
  ...filterBar,
  ...splitPane,
  ...paneLayout,
  ...propertyList,
  ...statCard,
  ...pageState,
  ...stepper,
  ...comboBox,
  ...button,
  ...buttonGroup,
  ...splitButton,
  ...banner,
  ...breadcrumbs,
  ...helpTip,
  ...callout,
  ...changelog,
  ...codeBlock,
  ...comparisonTable,
  ...contents,
  ...marquee,
  ...prevNext,
  ...pricingTable,
  ...prose,
  ...siteHeader,
  ...testimonial,
  ...field,
  ...searchField,
  ...textArea,
  ...passwordField,
  ...tagField,
  ...errorSummary,
  ...fileUpload,
  ...inlineEdit,
  ...pinInput,
  ...listBox,
  ...calendar,
  ...dateRange,
  ...datePicker,
  ...typedDate,
  ...dateRangeFilter,
  ...agentCall,
  ...agentDock,
  ...agentQuestion,
  ...agentPreview,
  ...agentMode,
  ...agentPermissions,
  ...agentLauncher,
  ...agentSession,
  ...agentMachine,
  ...agentPane,
  ...agentComposer,
  ...agentThread,
  ...agentSources,
  ...agentCore,
  ...agentTarget,
}))();

export type MessageCatalogue = typeof enMessages;
export type MessageNamespace = keyof MessageCatalogue;
export type MessageKey<N extends MessageNamespace> = keyof MessageCatalogue[N];
export type Strings<N extends MessageNamespace> = Partial<MessageCatalogue[N]>;
export type Messages = { [N in MessageNamespace]?: Strings<N> };
