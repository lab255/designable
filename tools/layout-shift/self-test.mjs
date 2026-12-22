import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { classify } from './classify.mjs';
import { readingChecks } from './states.mjs';

// Exercise the DOM probe as well as classification, independent of Storybook.
export async function selfTest(page) {
  await page.setContent(`
    <style>
      body { margin: 0 }
      .able-AgentThread-scroll { width: 600px; height: 140px; overflow: auto; overflow-anchor: none }
      .able-AgentThread-body { width: 580px; position: relative }
      .able-AgentThread-entry { height: 40px }
      .moved > * { position: relative; left: 6px }
      .able-AgentDock-request { width: 250px; height: 80px; position: fixed; bottom: 0 }
    </style>
    <div class="able-AgentThread-scroll">
      <div class="able-AgentThread-body">
        <div class="able-AgentThread-entry" id="first"><span>Checking</span></div>
        <div class="able-AgentThread-entry" id="controls">
          <button>Undo</button><span role="button">Open</span><a href="#first">Link</a>
          <input aria-label="Note"><span role="menuitem">Copy</span><span>Info</span>
        </div>
        ${Array.from({ length: 11 }, (_, i) => '<div class="able-AgentThread-entry">Order ' + i + '</div>').join('')}
      </div>
    </div>
    <button id="outside">Send</button>
    <div class="able-AgentDock-request"><div class="able-AgentPreview">Choices</div></div>
  `);
  await page.addScriptTag({ path: fileURLToPath(new URL('probe.js', import.meta.url)) });
  assert.equal(await page.evaluate(() => {
    const link = document.querySelector('a');
    link.addEventListener('click', event => event.stopPropagation(), { once: true });
    shift.preventNavigation();
    return link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  }), false, 'A link that stops bubbling must stay on the fixture');
  const flow = ['.able-AgentThread-body'];
  const capture = (selectors = flow) => page.evaluate(selectors => shift.snapshot(selectors), selectors);
  const compare = (a, b) => classify(a.boxes, b.boxes, 'agent:1→2');
  await assert.rejects(capture('body'), /array of CSS selectors/);
  await assert.rejects(capture(['[']), /selector/i);
  const initial = await capture();
  const plain = await capture([]);
  await page.evaluate(() => {
    document.querySelector('#first').style.height = '60px';
    document.querySelector('#first span').textContent = 'Checked';
  });
  assert.ok(compare(plain, await capture([])).length);
  const taller = await capture();
  assert.deepEqual(compare(initial, taller).map(i => i.element).sort(),
    ['button', 'button', 'a', 'input', 'menuitem'].sort());
  await page.evaluate(() => {
    document.querySelector('#controls').classList.add('moved');
    document.querySelector('#controls button').textContent = 'Undone';
  });
  const changed = await capture();
  assert.deepEqual(compare(initial, changed), []);
  await page.evaluate(() => {
    Object.assign(document.querySelector('.able-AgentThread-body').style, { left: '3px', top: '2px', width: '570px' });
    document.querySelector('#outside').style.marginLeft = '8px';
  });
  const moved = await capture();
  const changes = compare(changed, moved);
  assert.deepEqual(changes.find(i => i.element === 'able-AgentThread-body')?.delta, [3, 2, -10, 0]);
  assert.ok(changes.some(i => i.element === 'button' && i.delta[0] === 8));
  console.log('Flow selectors, entry text, five pressable types and outside geometry passed');

  await page.evaluate(() => {
    const review = document.querySelector('.able-AgentDock-request');
    review.firstElementChild.className = 'able-AgentMachineHandoff';
    review.style.height = '110px';
  });
  const handoff = await capture();
  assert.deepEqual(compare(moved, handoff), []);
  await page.evaluate(() => { document.querySelector('.able-AgentDock-request').style.height = '120px'; });
  assert.equal(compare(handoff, await capture())[0]?.element, 'able-AgentDock-request');
  await page.evaluate(() => { document.querySelector('.able-AgentDock-request').style.bottom = '3px'; });
  assert.equal(compare(moved, await capture())[0]?.element, 'able-AgentDock-request');
  console.log('Request replacement, resize and bottom edge passed');

  const scroll = delta => page.evaluate(async delta => {
    document.querySelector('.able-AgentThread-scroll').scrollTop += delta;
    await shift.settle();
  }, delta);
  await scroll(10000);
  const end = await capture();
  await page.evaluate(() => { document.querySelector('#first').style.height = '80px'; });
  assert.equal(readingChecks(end, await capture())[0]?.failed, true);
  await scroll(10000);
  assert.equal(readingChecks(end, await capture())[0]?.failed, false);

  const middle = await page.evaluate(flow => shift.middle(flow), flow);
  const anchor = Object.values(middle.threads)[0].anchor;
  assert.ok(anchor.endsWith('able-AgentThread-entry[5]'), anchor);
  await page.evaluate(() => { document.querySelector('#first').style.height = '96px'; });
  const shifted = readingChecks(middle, await capture(), true)[0];
  assert.equal(shifted.failed, true);
  assert.equal(shifted.to - shifted.from, 16);
  await scroll(15);
  assert.equal(readingChecks(middle, await capture(), true)[0]?.failed, false);
  await scroll(3);
  assert.equal(readingChecks(middle, await capture(), true)[0]?.failed, true);
  await page.evaluate(anchor => shift.nodes.get(anchor).remove(), anchor);
  assert.equal(readingChecks(middle, await capture(), true)[0]?.reason, 'Reading entry disappeared');
  await page.evaluate(() => { document.querySelector('#first').style.height = '1000px'; });
  const tall = await page.evaluate(flow => shift.middle(flow), flow);
  await scroll(4);
  const partial = readingChecks(tall, await capture(), true)[0];
  assert.equal(partial.partial, true);
  assert.equal(partial.failed, true);
  console.log('End following, full and partial entries, ±1 px tolerance and lost anchor passed');

  await page.evaluate(() => {
    document.querySelector('#controls').innerHTML = `
      <div class="able-AgentCall"><button>Undo</button></div>
      <div class="able-AgentCall"><button>Details</button></div>`;
  });
  const rows = await capture();
  await page.evaluate(() => {
    const [first, second] = document.querySelectorAll('.able-AgentCall button');
    first.textContent = 'Undone';
    first.style.marginLeft = second.style.marginLeft = '8px';
  });
  const drift = compare(rows, await capture());
  assert.equal(drift.length, 1);
  assert.ok(drift[0].path.includes('able-AgentCall[1]'));
  assert.equal(drift[0].delta[0], 8);
  console.log('A changed call cannot mask a moving button in its sibling row');
  await textureTest(page);
}

// Compare raw geometry, including text fragments. The usual movement
// tolerance and exceptions for state changes do not apply to a background.
async function textureTest(page) {
  await page.setContent(`<style>
    main { --able-color-texture-ink: #0001; --able-texture-pitch: 16px;
      --able-texture-mask: radial-gradient(black 1px, transparent 1px) }
    section { position:relative; isolation:isolate }
    .broken::before { display:block; position:static; height:1px }
  </style><main data-able-kit data-able-paint>
    <header>Account settings</header><section>
      <h1>Notifications</h1><p>Choose when to receive updates about your orders.</p>
      <button>Save changes</button>
    </section><footer>Help</footer>
  </main>`);
  for (const file of ['base', 'texture'])
    await page.addStyleTag({ path: fileURLToPath(new URL('../../packages/design/src/styles/' + file + '.css', import.meta.url)) });
  for (const width of [1280, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const capture = mode => page.evaluate(mode => {
      const main = document.querySelector('main');
      main.classList.toggle('broken', mode === 'broken');
      main.removeAttribute('data-able-texture');
      document.querySelector('.able-Texture')?.remove();
      if (mode === 'band') {
        main.querySelector('section').insertAdjacentHTML('afterbegin', '<span class="able-Texture" aria-hidden="true" inert></span>');
        if (!document.querySelector('.able-Texture').offsetWidth) throw Error('Missing band texture');
      } else if (mode !== 'off') {
        main.dataset.ableTexture = 'dots';
        if (getComputedStyle(main, '::before').content === 'none') throw Error('Missing page texture');
      }
      const rects = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      for (let node = walker.currentNode; node; node = walker.nextNode()) {
        if (node.nodeType === Node.TEXT_NODE && !node.data.trim() || node.matches?.('.able-Texture')) continue;
        const range = new Range();
        range.selectNodeContents(node);
        for (const { x, y, width, height } of (node.getClientRects ? node : range).getClientRects())
          rects.push([node.nodeName, x, y, width, height]);
      }
      return rects;
    }, mode);
    const off = await capture('off');
    assert.notDeepEqual(await capture('broken'), off);
    assert.deepEqual(await capture('page'), off);
    assert.deepEqual(await capture('band'), off);
  }
  console.log('Texture preserved every page, control and text rectangle at 1280 and 320 px');
}
