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
