import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify } from './classify.mjs';

const box = (order, y) => ({ name: 'div', x: 0, y, w: 200, h: 40, order });
const rest = {
  '/frame': { ...box(0, 0), h: 120 },
  '/frame/heading': box(1, 0),
  '/frame/trigger': box(2, 40),
  '/frame/body': box(3, 80),
};
function changes(action, patches) {
  const after = structuredClone(rest);
  for (const [key, patch] of Object.entries(patches)) Object.assign(after[key], patch);
  return classify(rest, after, action, '/frame/trigger').map((v) => v.kind);
}

test('half a pixel is allowed, additional movement is reported on each axis', () => {
  for (const k of ['x', 'y', 'w', 'h']) {
    assert.deepEqual(changes('focus', { '/frame/trigger': { [k]: rest['/frame/trigger'][k] + 0.5 } }), []);
    assert.deepEqual(changes('focus', { '/frame/trigger': { [k]: rest['/frame/trigger'][k] - 0.51 } }), [
      'target',
    ]);
  }
});

test('disclosure may grow down or collapse, but cannot shrink-wrap or recenter', () => {
  for (const dy of [-40, 50]) {
    assert.deepEqual(changes('click', { '/frame': { h: 120 + dy }, '/frame/body': { y: 80 + dy } }), []);
  }
  assert.deepEqual(changes('click', { '/frame': { w: 160 }, '/frame/heading': { y: 8 } }), [
    'inline',
    'before',
  ]);
  assert.deepEqual(changes('click', { '/frame': { y: -10, h: 140 } }), ['before']);
});

test('a press transform leaves the layout box alone, including sibling geometry', () => {
  const metric = { ox: 0, oy: 40, ow: 200, oh: 40 };
  const before = { ...rest, '/frame/trigger': { ...rest['/frame/trigger'], ...metric } };
  const after = { ...before, '/frame/trigger': { ...before['/frame/trigger'], paint: true, x: 3, w: 194 } };
  assert.deepEqual(classify(before, after, 'press', '/frame/trigger'), []);
  after['/frame/body'] = { ...before['/frame/body'], x: 1 };
  assert.deepEqual(
    classify(before, after, 'press', '/frame/trigger').map((v) => v.kind),
    ['inline'],
  );
  after['/frame/trigger'].ow = 194;
  assert.equal(classify(before, after, 'press', '/frame/trigger').length, 2);
});

test('overlay content may appear, but scroll lock cannot move the page behind it', () => {
  const after = { ...rest, '/portal': box(4, 0) };
  assert.deepEqual(classify(rest, after, 'click', '/frame/trigger'), []);
  after['/frame'] = { ...rest['/frame'], x: -7 };
  assert.equal(classify(rest, after, 'click', '/frame/trigger')[0].kind, 'inline');
});

test('opening a portal cannot add or remove a line even if every existing box stays put', () => {
  const open = { ...rest, '/portal': { ...box(4, 0), overlay: true } };
  for (const action of ['hover', 'focus', 'click', 'type']) {
    for (const dy of [-18, 18]) {
      assert.deepEqual(classify(rest, open, action, '/frame/trigger', [920, 920 + dy]), [
        { kind: 'overlay', path: '/document', element: 'html', delta: [0, 0, 0, dy] },
      ]);
    }
  }
  assert.deepEqual(classify(rest, open, 'click', '/frame/trigger', [920, 920]), []);
  // A disclosure can grow the page while a pre-existing toast stays on screen.
  assert.deepEqual(classify(open, open, 'click', '/frame/trigger', [920, 960]), []);
});

test('load and hover catch vertical movement even after the trigger', () => {
  const patch = { '/frame/body': { y: 100 } };
  assert.deepEqual(changes('hover', patch), ['sibling']);
  assert.deepEqual(changes('load-1s', patch), ['load']);
  assert.deepEqual(changes('load-fonts', patch), ['load']);
});

test('a single-expand toggle moves only by the preceding answer height', () => {
  const group = '/able-Accordion[0]';
  const first = group + '/able-Disclosure[0]';
  const next = group + '/able-Disclosure[1]';
  const trigger = next + '/h3[0]/able-Disclosure-trigger[0]';
  const before = {
    [first]: { ...box(0, 0), name: 'able-Disclosure', parent: group, h: 80 },
    [first + '/heading']: box(1, 0),
    [next]: { ...box(2, 80), name: 'able-Disclosure', parent: group },
    [trigger]: box(3, 80),
  };
  const after = structuredClone(before);
  after[first].h = 40;
  after[next].y = after[trigger].y = 40;
  after[next].h = 80;
  assert.deepEqual(classify(before, after, 'click', trigger), []);
  after[trigger].y++;
  after[first].w++;
  assert.deepEqual(
    classify(before, after, 'click', trigger).map((v) => v.kind),
    ['inline', 'target'],
  );
});

test('closing a toast keeps the stack bottom fixed', () => {
  const region = '/able-ToastRegion[0]';
  const trigger = region + '/able-Toast[0]/button';
  const before = { [region]: { ...box(0, 0), name: 'able-ToastRegion', h: 80 }, [trigger]: box(1, 0) };
  const after = { [region]: { ...before[region], y: 40, h: 40 } };
  assert.deepEqual(classify(before, after, 'click', trigger), []);
  after[region].y++;
  assert.equal(classify(before, after, 'click', trigger)[0].kind, 'before');
});

test('select all and clear selection keep the grid body fixed even when the trigger disappears', () => {
  for (const key of ['checkbox', 'clear']) {
    const before = { ...rest, [key]: { ...box(2, 40), gridSelection: true } };
    const after = { ...rest, '/frame/body': box(3, 81) };
    assert.deepEqual(classify(before, after, 'click', key).map(v => v.kind), ['sibling']);
    assert.deepEqual(classify(before, rest, 'click', key), []);
  }
});

test('selection keeps virtual list position and extent stable', () => {
  const spacer = '/able-List[0]/presentation[0]';
  const before = { trigger: { ...box(0, 0), gridSelection: true }, [spacer]: box(1, 40) };
  const after = { [spacer]: { ...box(1, 40), h: 80 } };
  assert.equal(classify(before, after, 'click', 'trigger')[0].kind, 'sibling');
  after[spacer] = box(1, 41);
  assert.equal(classify(before, after, 'click', 'trigger')[0].kind, 'sibling');
});

test('a multi-value field grows only by the lines its pills gained', () => {
  const field = '/able-Field[0]/able-Field-control[1]';
  const before = {
    '/able-Field[0]': { ...box(0, 0), h: 60 },
    '/able-Field[0]/label': { ...box(1, 0), h: 20 },
    [field]: { ...box(2, 20), pills: { count: 1, extent: 28, line: 28 } },
    [field + '/able-TagGroup[0]/able-Tag[0]']: box(3, 24),
    [field + '/able-TagField-input[1]']: { ...box(4, 24), tagInput: true },
    [field + '/able-Field-button[2]']: box(5, 24),
    '/next': box(6, 80),
    '/list': { ...box(7, 66), layer: '/list' },
    '/list/option[0]': { ...box(8, 70), layer: '/list' },
  };
  const option = '/list/option[0]';
  const kinds = (after, target = option) => classify(before, after, 'click', target).map((v) => v.kind);
  const grown = (count, lines, by) => {
    const after = structuredClone(before);
    after[field].pills = { count, extent: count && lines * 28 + (lines - 1) * 4, line: count && 28 };
    after[field].h += by;
    after['/able-Field[0]'].h += by;
    for (const path of ['/next', '/list', option]) after[path].y += by;
    after[field + '/able-TagField-input[1]'].x += 60;
    return after;
  };
  // Another pill on the same line changes nothing around it; one that wraps adds exactly a line.
  assert.deepEqual(kinds(grown(2, 1, 0)), []);
  assert.deepEqual(kinds(grown(2, 2, 32)), []);
  // Taller without a new line of pills, or by the wrong amount, is a shift.
  assert.ok(kinds(grown(2, 1, 32)).includes('wrap'));
  assert.ok(kinds(grown(2, 2, 40)).includes('wrap'));
  // So is a new line that takes the pills but not the height.
  assert.ok(kinds(grown(2, 2, 0)).includes('wrap'));
  // A name too long for one line makes its own line of pills taller, and the field by as much.
  const long = grown(2, 2, 50);
  long[field].pills.extent = 28 + 4 + 46;
  assert.deepEqual(kinds(long), []);
  // Pressing the remove button inside the field is held to the same rule.
  assert.ok(kinds(grown(0, 1, -4), field + '/able-TagGroup[0]/able-Tag[0]').includes('wrap'));
  // The line grows down: nothing above moves, nothing changes width, and the chevron stays put.
  for (const [path, axis] of [['/able-Field[0]/label', 'y'], [field, 'w'], [field, 'x'], [field + '/able-Field-button[2]', 'y']]) {
    const after = grown(2, 2, 32);
    after[path][axis] += 3;
    assert.ok(kinds(after).length > 0, path + ' ' + axis);
  }
  // The list keeps its distance from the field.
  const late = grown(2, 2, 32);
  late['/list'].y -= 32;
  late[option].y -= 32;
  late['/list'].h += 4;
  late[option].y += 4;
  assert.ok(kinds(late).length > 0);
});

test('choosing from a searched list may bring its other options back, but not move the list', () => {
  const list = '/popover/able-ListBox[0]';
  const item = (key, order, y) => ({ [list + '/able-ListBoxItem[' + key + ']']: { ...box(order, y), name: 'able-ListBoxItem' } });
  const field = (count) => ({ '/field': { ...box(0, 0), pills: { count, extent: count && 28, line: count && 28 } } });
  const target = list + '/able-ListBoxItem[b]';
  const before = { ...field(1), '/popover': box(1, 50), [list]: { ...box(2, 50), name: 'able-ListBox' }, ...item('b', 3, 50) };
  const after = { ...field(2), '/popover': box(1, 50), [list]: { ...box(2, 50), name: 'able-ListBox', h: 80 }, ...item('a', 3, 50), ...item('b', 4, 90) };
  assert.deepEqual(classify(before, after, 'click', target), []);
  after['/popover'].y += 4;
  assert.ok(classify(before, after, 'click', target).length > 0);
  // With the same options before and after, none of them may move.
  const same = { ...before, ...field(2), ...item('b', 3, 54) };
  assert.deepEqual(classify(before, same, 'click', target).map((v) => v.kind), ['target']);
});

test('only the measured insertion on refused submission may move the same form', () => {
  const target = '/form/button';
  const before = {
    '/form': { ...box(0, 0), h: 80 },
    '/form/field': box(1, 0),
    [target]: { ...box(2, 40), submitForm: '/form' },
  };
  const after = {
    '/form': { ...box(0, 0), h: 160 },
    '/form/summary': {
      ...box(1, 0),
      name: 'able-ErrorSummary',
      validationForm: '/form',
      summaryFocus: true,
      errorGap: 20,
    },
    '/form/field': { ...box(2, 60), h: 60 },
    '/form/field/error': {
      ...box(3, 100),
      h: 16,
      name: 'able-Field-error',
      parent: '/form/field',
      validationForm: '/form',
      errorGap: 4,
    },
    [target]: box(4, 120),
  };
  const check = (flags, patch, action = 'click') =>
    classify(
      before,
      {
        ...after,
        '/form/summary': { ...after['/form/summary'], ...flags },
        [target]: { ...after[target], ...patch },
      },
      action,
      target,
    );
  assert.deepEqual(check(), []);
  for (const flags of [
    { summaryFocus: false },
    { validationForm: '/other' },
    { name: 'able-Banner' },
    { errorGap: 22 },
  ])
    assert.ok(check(flags).length);
  for (const patch of [{ x: 2 }, { y: 121 }, { w: 180 }, { h: 45 }]) assert.ok(check({}, patch).length);
  assert.ok(check({}, {}, 'press').length);
  assert.ok(classify({ ...before, [target]: box(2, 40) }, after, 'click', target).length);
});

test('an inline editor that swaps in its field may not grow or push what follows', () => {
  const before = { ...rest, '/frame/trigger': { ...rest['/frame/trigger'], name: 'able-InlineEdit-value' } };
  const after = structuredClone(before);
  delete after['/frame/trigger'];
  assert.deepEqual(classify(before, after, 'click', '/frame/trigger').map((v) => v.kind), []);
  after['/frame'].h += 2.75;
  after['/frame/body'].y += 2.75;
  assert.deepEqual(classify(before, after, 'click', '/frame/trigger').map((v) => v.kind), ['swap', 'swap']);
});

test('a collection caught before its rows exist may grow on load, but not change width', () => {
  const before = { ...rest, '/frame/list': { name: 'able-List', x: 0, y: 40, w: 200, h: 2, order: 9, parent: '/frame' } };
  const after = structuredClone(before);
  after['/frame/list'].h = 241;
  after['/frame'].h += 239;
  assert.deepEqual(classify(before, after, 'load-fonts').map((v) => v.kind), []);
  after['/frame'].w += 10;
  assert.ok(classify(before, after, 'load-fonts').some((v) => v.kind === 'load'));
  const full = structuredClone(before);
  full['/frame/list'].h = 100;
  const grown = structuredClone(full);
  grown['/frame'].h += 239;
  assert.ok(classify(full, grown, 'load-fonts').length);
});

test('agent transitions check both axes with no trigger, including later siblings', () => {
  const after = structuredClone(rest);
  after['/frame'].h++;
  after['/frame/trigger'].w++;
  after['/frame/body'].y++;
  assert.deepEqual(classify(rest, after, 'agent:idle→proposed').map(i => [i.kind, i.path]), [
    ['agent', '/frame'], ['agent', '/frame/trigger'], ['agent', '/frame/body'],
  ]);
  assert.deepEqual(classify(rest, rest, 'agent:preview→idle'), []);
});

test('agent flow allows height only and requires the same region in both frames', () => {
  const before = structuredClone(rest);
  const region = '/frame';
  for (const box of Object.values(before)) box.flow = region;
  const after = structuredClone(before);
  Object.assign(after[region], { x: 2, y: 3, w: 190, h: 240 });
  after['/frame/body'].y += 70;
  const action = 'agent:1→2';
  assert.deepEqual(classify(before, after, action).map(i => i.delta), [[2, 3, -10, 0]]);
  assert.equal(classify(before, after, 'load-fonts').length, 2);
  delete after['/frame/body'].flow;
  assert.equal(classify(before, after, action).length, 2);
  delete after[region].flow;
  assert.equal(classify(before, after, action)[0].delta[3], 120);
});

test('an unchanged entry keeps its pressables under test, including an empty label', () => {
  const before = { '/flow/button': { ...box(0, 0), flow: '/flow', entryText: '' } };
  const after = structuredClone(before);
  after['/flow/button'].w += 1;
  assert.equal(classify(before, after, 'agent:a→b').length, 1);
  after['/flow/button'].entryText = 'Applied';
  assert.deepEqual(classify(before, after, 'agent:a→b'), []);
});

test('only a different request kind can grow upward from the same bottom edge', () => {
  const before = { request: { ...box(0, 60), requestKind: 'preview' } };
  const after = { request: { ...box(0, 40), h: 60, requestKind: 'handoff' } };
  const action = 'agent:preview→handoff';
  assert.deepEqual(classify(before, after, action), []);
  for (const edit of [{ requestKind: 'preview' }, { requestKind: undefined }, { x: 1 }, { w: 199 }, { y: 41 }])
    assert.equal(classify(before, { request: { ...after.request, ...edit } }, action).length, 1);
  assert.equal(classify(before, after, 'load-fonts').length, 1);
});
