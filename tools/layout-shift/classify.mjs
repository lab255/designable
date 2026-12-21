export function openedOverlay(before, after) {
  return Object.keys(after).find((path) => after[path].overlay && !before[path]?.overlay);
}

// Refusal can insert a focused summary and individual messages in the same form.
// Only count appended field messages whose measured contribution grew the field.
// A replacement for an existing hint consumes no additional space.
function refusal(before, after, target) {
  const form = before[target]?.submitForm;
  if (!form || !after[form] || !after[target]) return;
  const added = Object.entries(after).filter(([p, b]) =>
    !before[p] && b.validationForm === form && b.order < after[target].order);
  const summary = added.find(([, b]) => b.name === 'able-ErrorSummary' && b.summaryFocus);
  if (!summary) return;
  const messages = added.filter(([, b]) => {
    if (b.name !== 'able-Field-error' || !before[b.parent]) return false;
    const growth = after[b.parent].h - before[b.parent].h;
    return Math.abs(growth - b.h - b.errorGap) <= 0.5;
  });
  return { form, insertions: [summary, ...messages] };
}

// Compare layout, not the pixels of a press transform or movement within a slider.
export function classify(before, after, action, target = '', documentHeight) {
  const validation = action === 'click' && refusal(before, after, target);
  const load = action.startsWith('load');
  const agent = action.startsWith('agent:');
  const out = [];
  if (!load && documentHeight && documentHeight[0] !== documentHeight[1] && openedOverlay(before, after)) {
    out.push({
      kind: 'overlay',
      path: '/document',
      element: 'html',
      delta: [0, 0, 0, documentHeight[1] - documentHeight[0]],
    });
  }
  const accordion =
    action === 'click' &&
    target.match(/^(.*\/able-Accordion\[[^/]+)\/able-Disclosure\[.*\/able-Disclosure-trigger\[/)?.[1];
  // A single-expand group closes its previous answer in the same action.
  const closing =
    accordion &&
    Object.keys(before).find(
      (p) =>
        before[p].parent === accordion &&
        before[p].name === 'able-Disclosure' &&
        before[p].order < before[target]?.order &&
        !target.startsWith(p + '/') &&
        after[p]?.h < before[p].h,
    );
  const toast = action === 'click' && target.includes('/able-Toast[') && !after[target];
  const restoredRow =
    toast &&
    Object.keys(after).find((p) => !before[p] && ['able-Table-row', 'able-ListItem'].includes(after[p].name));
  // Adding or removing a pill may make a multi-value field taller or shorter, but only by
  // the lines of pills gained or lost. Empty, it is already as tall as one line.
  const field =
    !load &&
    Object.keys(before).find(
      (p) => before[p].pills && after[p]?.pills && before[p].pills.count !== after[p].pills.count,
    );
  // Choosing while a search narrows the list clears the search, and the other options come back.
  const options = (boxes, list) =>
    Object.keys(boxes).filter((p) => p.startsWith(list + '/') && boxes[p].name === 'able-ListBoxItem').length;
  const list = field && Object.keys(before).find(
    (p) => before[p].name === 'able-ListBox' && target.startsWith(p + '/') && after[p] && options(before, p) !== options(after, p),
  );
  let wrapped = 0;
  if (field) {
    const [a, b] = [before[field], after[field]];
    const growth = b.h - a.h;
    const extent = (one, other) => (one.count ? one.extent : other.line);
    const lines = extent(b.pills, a.pills) - extent(a.pills, b.pills);
    if (Math.abs(growth - lines) <= 0.5) wrapped = growth;
    else out.push({ kind: 'wrap', path: field, element: a.name, delta: [0, 0, 0, growth] });
  }
  for (const [path, a] of Object.entries(before)) {
    const b = after[path];
    if (!b || a.name !== b.name || a.layer !== b.layer) continue;
    // Direct children and nested AgentCall rows are independent entries.
    // An edit to a neighbour cannot excuse a moving button.
    const flow = agent && a.flow && a.flow === b.flow;
    if (flow && path !== a.flow && (a.entryText === undefined || a.entryText !== b.entryText)) continue;
    // A new reporting interval redraws marks and ticks. The plot frame,
    // controls and surrounding layout still have to stay fixed.
    if (action === 'click' && /\/able-Chart-(point|axis)\[/.test(path)) {
      const chart = path.match(/^(.*\/able-Chart\[[^/]+)/)?.[1];
      if (chart && before[chart]?.chartPoints !== after[chart]?.chartPoints) continue;
    }
    const own = target === path;
    const parent = target.startsWith(path + '/');
    const inside = path.startsWith(target + '/');
    if (a.hidden || a.value || (inside && !load && !agent)) continue;
    // getBoundingClientRect includes transforms. For a transformed subtree
    // check the layout box against its offset parent as an independent witness.
    if ((a.paint || b.paint) && ['ox', 'oy', 'ow', 'oh'].every((k) => a[k] === b[k])) continue;
    if (action === 'click' && target.includes('/able-SplitPane-tools[') && path.includes('/able-SplitPane'))
      continue;
    if (action === 'click' && target.includes('/able-Tag-remove[') && path.includes('/able-TagGroup'))
      continue;
    if (list && path.startsWith(list + '/')) continue;
    // The pills and the text after them reflow inside the field.
    if (field && path.startsWith(field + '/') && (a.tagInput || path.includes('/able-TagGroup'))) continue;
    if (action === 'blur' && a.tagInput && own && b.w < a.w) continue;
    // A transform can also create a new offset parent. Descendants travelling
    // rigidly with it keep the same relative position and dimensions.
    if ((a.paint || b.paint) && a.parent && before[a.parent] && after[b.parent]) {
      const p = before[a.parent],
        q = after[b.parent];
      const sx = q.w / p.w,
        sy = q.h / p.h;
      if (
        a.ow === b.ow &&
        a.oh === b.oh &&
        Math.abs(b.x - q.x - (a.x - p.x) * sx) <= 0.5 &&
        Math.abs(b.y - q.y - (a.y - p.y) * sy) <= 0.5 &&
        Math.abs(b.w - a.w * sx) <= 0.5 &&
        Math.abs(b.h - a.h * sy) <= 0.5
      )
        continue;
    }
    const delta = ['x', 'y', 'w', 'h'].map((k) => Math.round((b[k] - a[k]) * 1000) / 1000);
    if (flow && path === a.flow) delta[3] = 0;
    // A replacement review may extend up from the same dock edge. A resize
    // within one kind of request or any movement of the bottom still fails.
    if (agent && a.requestKind && b.requestKind && a.requestKind !== b.requestKind &&
        Math.abs(delta[1] + delta[3]) <= 0.5) delta[1] = delta[3] = 0;
    if (validation && path.startsWith(validation.form + '/')) {
      let push = 0, growth = 0;
      for (const [added, error] of validation.insertions) {
        if (added.startsWith(path + '/')) growth += error.h + error.errorGap;
        else if (b.order > error.order) push += error.h + error.errorGap;
      }
      if (Math.abs(delta[1] - push) <= 0.5) delta[1] = 0;
      if (Math.abs(delta[3] - growth) <= 0.5) delta[3] = 0;
    }
    if (a.sticky && a.scrollY !== b.scrollY && before[a.sticky] && after[a.sticky]) {
      // Scroll-to-fragment can move a stuck navigation rail relative to the page.
      delta[1] -= after[a.sticky].y - before[a.sticky].y;
    }
    if (wrapped) {
      // The field and what holds it grow downwards; what follows, an attached list included, moves by as much.
      if (path === field || field.startsWith(path + '/') || path.startsWith(field + '/')) {
        if (Math.abs(delta[3] - wrapped) <= 0.5) delta[3] = 0;
      } else if (a.order > before[field].order && Math.abs(delta[1] - wrapped) <= 0.5) delta[1] = 0;
    }
    if (closing) {
      const shrink = after[closing].h - before[closing].h;
      if (path === closing) delta[3] -= shrink;
      else if (
        !path.startsWith(closing + '/') &&
        path.startsWith(accordion + '/') &&
        a.order > before[closing].order &&
        a.order <= before[target].order
      )
        delta[1] -= shrink;
    }
    // Dismissing a bottom-anchored toast shrinks its stack. Undo can also
    // reinsert a table row, moving the following rows by exactly one height.
    if (toast && a.name === 'able-ToastRegion' && delta[3] < 0 && Math.abs(delta[1] + delta[3]) <= 0.5)
      delta[1] = delta[3] = 0;
    if (restoredRow) {
      const row = after[restoredRow];
      // In the stacked list the old first row gains the dividing rule.
      const growth = after[row.parent]?.h - before[row.parent]?.h;
      const height = row.name === 'able-ListItem' && Math.abs(growth - row.h) <= 1 ? growth : row.h;
      if (restoredRow.startsWith(path + '/') && Math.abs(delta[3] - height) <= 0.5) delta[3] = 0;
      if (b.order > row.order && Math.abs(delta[1] - height) <= 0.5) delta[1] = 0;
      if (
        b.name === 'able-ListItem' &&
        b.parent === row.parent &&
        b.order > row.order &&
        delta[3] === height - row.h &&
        Math.abs(delta[1] - row.h) <= 0.5
      )
        delta[1] = delta[3] = 0;
    }
    const [x, y, w, h] = delta.map(Math.abs);
    const inline = Math.max(x, w) > 0.5;
    const block = Math.max(y, h) > 0.5;
    if (!inline && !block) continue;
    const trigger = before[target];
    // An inline editor swaps its reading box for an editing box of the same size. Unlike a
    // disclosure it reveals nothing, so growth of what holds it or movement after it is a shift.
    const swap = action === 'click' && trigger?.name === 'able-InlineEdit-value' && !after[target];
    // A React Aria collection builds its rows in a second pass. On a busy page a frame can fall
    // between the two, so the list is seen empty and then at its height. Only that block growth is
    // excused, and only on load; any inline change is still reported.
    if (load && !inline && firstPass(before, after)) continue;
    let kind;
    if (agent) kind = 'agent';
    else if (load) kind = 'load';
    else if (swap && block) kind = 'swap';
    else if (own) kind = 'target';
    else if (inline) kind = 'inline';
    // Selection swaps the grid toolbar in place. Unlike disclosure it cannot move later rows.
    else if (action === 'click' && trigger?.gridSelection) kind = 'sibling';
    else if (parent ? y > 0.5 : a.order < trigger?.order && (y > 0.5 || a.y + a.h <= trigger.y + 0.5))
      kind = 'before';
    else if (!parent && ['hover', 'focus', 'press'].includes(action)) kind = 'sibling';
    if (kind) out.push({ kind, path, element: a.name, delta });
  }
  return out;
}

/** True when a collection was caught empty in the first frame and has its rows in the last. */
function firstPass(before, after) {
  return Object.keys(before).some(
    (path) => /^able-(List|ListBox|Tree|Table)$/.test(before[path].name) && before[path].h <= 4 && after[path]?.h > 4,
  );
}
