import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agentFrames, readingChecks, setFrame } from './states.mjs';
import { EventEmitter } from 'node:events';

test('every consecutive pair is named, including a return to idle', () => {
  const frames = agentFrames(['idle', 'looking', 'idle']);
  assert.deepEqual(frames.map(f => f.action), [undefined, 'agent:idle→looking', 'agent:looking→idle']);
  assert.deepEqual(frames[0].args, { agentState: 'idle' });
  assert.deepEqual(agentFrames([1, 2])[1].args, { frame: 2 });
  assert.deepEqual(agentFrames([{ option: 'A' }, { option: 'B' }])[1].args, { option: 'B' });
  for (const invalid of [null, [], [1], [1, null], ['idle', {}]]) assert.throws(() => agentFrames(invalid));
});

test('wait for this story and reject ignored args', async () => {
  const channel = new EventEmitter();
  globalThis.window = { __STORYBOOK_ADDONS_CHANNEL__: channel,
    __STORYBOOK_PREVIEW__: { currentRender: { story: { id: 'orders' } } } };
  try {
    channel.on('updateStoryArgs', ({ storyId }) => {
      channel.emit('storyArgsUpdated', { storyId: 'other', args: {} });
      channel.emit('storyArgsUpdated', { storyId, args: { frame: 2 } });
    });
    await setFrame({ frame: 2 });
    await assert.rejects(setFrame({ frame: 3 }), /did not accept/);
    assert.equal(channel.listenerCount('storyArgsUpdated'), 0);
  } finally { delete globalThis.window; }
});

test('the anchor is the original entry at its viewport coordinate, within one pixel', () => {
  const before = { boxes: { a: { y: 150, scrollY: 100 } }, threads: { scroll: { range: 200, end: 100, anchor: 'a' } } };
  const after = { boxes: { a: { y: 201, scrollY: 150 }, b: { y: 200, scrollY: 150 } },
    threads: { scroll: { range: 250, end: 100, anchor: 'b' } } };
  assert.equal(readingChecks(before, after, true)[0].failed, false);
  after.boxes.a.y += 0.01;
  assert.equal(readingChecks(before, after, true)[0].failed, true);
  delete after.boxes.a;
  assert.equal(readingChecks(before, after, true)[0].reason, 'Reading entry disappeared');
  delete before.threads.scroll.anchor;
  assert.ok(readingChecks(before, after, true)[0].skip);
  assert.deepEqual(readingChecks(before, { threads: {} }, true), []);
});

test('a reader already at the end follows a growing transcript, even on first overflow', () => {
  const start = { threads: { scroll: { range: 0, end: 0 } } };
  const end = { threads: { scroll: { range: 70, end: 0 } } };
  assert.equal(readingChecks(start, end)[0].failed, false);
  end.threads.scroll.end = 3;
  assert.equal(readingChecks(start, end)[0].failed, true);
  assert.deepEqual(readingChecks(end, start), []);
  assert.deepEqual(readingChecks(start, end, true), []);
});
