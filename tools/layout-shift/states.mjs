/** String states use the agentState arg, numbers use the journey's frame arg. */
export function agentFrames(states) {
  if (!Array.isArray(states) || states.length < 2) throw Error('Expected two or more agentStates');
  let previous;
  return states.map((value) => {
    const args = typeof value === 'string' ? { agentState: value } :
      Number.isInteger(value) ? { frame: value } : value;
    if (!args || typeof args !== 'object' || Array.isArray(args) || !Object.keys(args).length)
      throw Error('Expected an agent state, frame number or args object');
    const name = typeof value === 'object' ? JSON.stringify(value) : String(value);
    const action = previous === undefined ? undefined : 'agent:' + previous + '→' + name;
    previous = name;
    return { args, name, action };
  });
}

// Run in the existing preview, so the probe follows nodes across renders.
export function setFrame(updatedArgs) {
  const channel = window.__STORYBOOK_ADDONS_CHANNEL__;
  const storyId = window.__STORYBOOK_PREVIEW__.currentRender.story.id;
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => finish(Error(
      'No storyArgsUpdated for ' + storyId + ' ' + JSON.stringify(updatedArgs),
    )), 15000);
    function finish(error) {
      clearTimeout(timeout);
      channel.off('storyArgsUpdated', updated);
      if (error) reject(error);
      else resolve();
    }
    function updated(event) {
      if (event.storyId !== storyId) return;
      const matches = Object.entries(updatedArgs).every(([key, value]) =>
        JSON.stringify(value) === JSON.stringify(event.args[key]));
      finish(matches ? undefined : Error('Story did not accept ' + JSON.stringify(updatedArgs)));
    }
    channel.on('storyArgsUpdated', updated);
    channel.emit('updateStoryArgs', { storyId, updatedArgs });
  });
}

// Keep the normal end-following run separate from the mid-scroll replay.
// Compare the same DOM entry even if a different one is first after the edit.
export function readingChecks(before, after, middle = false) {
  const checks = [];
  for (const [viewport, pos] of Object.entries(before.threads)) {
    const next = after.threads[viewport];
    if (!next) continue; // A closed pane has no reading position.
    if (!middle) {
      if (pos.end <= 1 && (pos.range || next.range))
        checks.push({ kind: 'follow', path: viewport, from: pos.end, to: next.end, failed: next.end > 1 });
      continue;
    }
    if (pos.range <= 4) continue; // The midpoint is still within the thread's 2 px follow tolerance.
    const path = pos.anchor;
    if (!path) {
      checks.push({ kind: 'anchor', path: viewport, skip: 'No visible entry' });
      continue;
    }
    const y = box => box.y - box.scrollY;
    const from = y(before.boxes[path]);
    const to = after.boxes[path] ? y(after.boxes[path]) : null;
    const reason = Math.abs(pos.range / 2 - pos.end) > 1 ? 'Could not hold midpoint' :
      to === null ? 'Reading entry disappeared' : undefined;
    checks.push({
      kind: 'anchor', path, from, to, reason, partial: pos.partial, failed: !!reason || Math.abs(to - from) > 1,
      range: [pos.range, next.range], scrollTop: [pos.range - pos.end, next.range - next.end],
    });
  }
  return checks;
}
