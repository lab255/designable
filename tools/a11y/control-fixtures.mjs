// Small paint fixtures. Keep the label, state owner and surface ancestry
// together. These exercise the static build's CSS, not React interactions.
const words = '<span data-ink>Save</span>';
const menu = (inner) =>
  '<div class="able-Popover"><div class="able-Menu" style="min-width:0"><div data-probe class="able-MenuItem">' +
  inner +
  '</div></div></div>';
const list = (inner) =>
  '<div class="able-ListBox"><div class="able-ListBoxItem" role="option" data-probe><span class="able-ListBoxItem-text">' +
  inner +
  '</span></div></div>';
const day = (availability) =>
  `<div class="able-Calendar" data-availability="${availability}"><div data-probe role="button" class="able-Calendar-cell" style="width:var(--able-_cell)"><span class="able-Calendar-day"><span data-ink>18</span></span></div></div>`;
const row = (pinned, content = words) =>
  `<div class="able-DataGrid"><table class="able-DataGrid-table"><tbody><tr data-probe role="row"><td ${pinned ? 'data-pin role="rowheader"' : 'role="gridcell"'}>${content}</td></tr></tbody></table></div>`;
export const fixtures = [
  ['Menu', 'label', menu('<span class="able-MenuItem-label">' + words + '</span>')],
  ['Menu', 'danger', menu('<span class="able-MenuItem-label">' + words + '</span>'), 'danger'],
  ['Menu', 'description', menu('<span class="able-MenuItem-description">' + words + '</span>')],
  ['ListBox', 'label', list('<span class="able-ListBoxItem-label">' + words + '</span>')],
  ['ListBox', 'description', list('<span class="able-ListBoxItem-description">' + words + '</span>')],
  [
    'Tabs',
    'tab',
    '<div class="able-TabList"><div data-probe role="tab" class="able-Tab">' + words + '</div></div>',
  ],
  [
    'SegmentedControl',
    'segment',
    '<div class="able-SegmentedControl"><div class="able-Segment"><label data-probe class="able-Segment-button"><div class="able-Segment-indicator"></div><span class="able-Segment-content"><span class="able-Segment-label">' +
      words +
      '</span></span></label></div></div>',
  ],
  [
    'Sidebar',
    'link',
    '<nav class="able-Sidebar"><a href="#" data-probe class="able-SidebarItem">' + words + '</a></nav>',
  ],
  ['Calendar', 'day', day('plain')],
  ['Calendar', 'availability', day('accent'), 'accent'],
  ['DataGrid', 'pinned', row(true)],
  ['DataGrid', 'cell', row(false)],
  ...['success', 'info', 'danger', 'warning'].map((tone) => [
    'DataGrid',
    'badge',
    row(false, '<span class="able-Badge" data-tone="' + tone + '"><span data-ink>Ready</span></span>'),
    tone,
  ]),
  [
    'Table',
    'cell',
    '<div class="able-Table-scroll"><table class="able-Table"><tbody><tr class="able-Table-row" data-probe role="row"><td><span class="able-Table-value">' +
      words +
      '</span></td></tr></tbody></table></div>',
  ],
  [
    'Tag',
    'tag',
    '<div class="able-Tag" data-probe role="row" data-selection-mode="multiple"><div role="gridcell" style="display:contents">' +
      words +
      '</div></div>',
  ],
];
