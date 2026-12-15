(() => {
  const frame = () => new Promise(requestAnimationFrame);
  const wait = (n) => new Promise((resolve) => setTimeout(resolve, n));
  const role =
    'tab radio checkbox switch option menuitem menuitemradio menuitemcheckbox row treeitem gridcell slider'
      .split(' ')
      .map((r) => '[role="' + r + '"]')
      .join(',');
  const interactive =
    'button,a[href],input,textarea,select,summary,[tabindex],[contenteditable=true],' + role;
  const root = () => document.querySelector('#storybook-root') || document.body;
  const keys = new WeakMap();
  const used = new Map();
  const nodes = new Map();
  function snapshot() {
    const boxes = {};
    let order = 0;
    const visit = (el, parent, index, scrollX, scrollY, layer, paint, sticky) => {
      if (!(el instanceof HTMLElement || el instanceof SVGSVGElement)) return;
      const name =
        [...el.classList].find((c) => c.startsWith('able-')) || el.getAttribute('role') || el.localName;
      if (!keys.has(el)) {
        const base = parent + '/' + name + '[' + (el.dataset.key || index) + ']';
        const n = used.get(base) || 0;
        used.set(base, n + 1);
        keys.set(el, n ? base + '#' + n : base);
      }
      const path = keys.get(el);
      const s = getComputedStyle(el);
      if (s.display === 'none') return;
      if (s.position === 'fixed') scrollX = scrollY = 0;
      if (s.position === 'sticky') sticky = path;
      layer ||= el.matches('[data-overlay-container],.able-Popover,.able-Modal,.able-Toast') ? path : '';
      const value = el.closest(
        '.able-Slider-thumb,.able-Slider-fill,.able-ProgressBar-fill,.able-ArmedAction-countdown > span > span,.able-Segment-indicator,.able-Switch-thumb',
      );
      const transformed =
        s.transform !== 'none' || s.scale !== 'none' || s.translate !== 'none' || s.rotate !== 'none';
      paint ||= transformed;
      const rect = el.getBoundingClientRect();
      if (rect.width && rect.height && s.visibility === 'visible') {
        nodes.set(path, el);
        boxes[path] = {
          name,
          order: order++,
          layer,
          paint,
          parent,
          sticky,
          scrollY,
          chartPoints: el.matches('.able-Chart')
            ? el.querySelectorAll('.able-Chart-point').length
            : undefined,
          tagInput: el.matches('.able-TagField-input'),
          hidden:
            !!el.closest('.able-visually-hidden,[hidden]') ||
            (el.matches('input') &&
              !!el.parentElement &&
              el.parentElement.offsetWidth <= 1 &&
              el.parentElement.offsetHeight <= 1 &&
              getComputedStyle(el.parentElement).overflow === 'hidden'),
          value: !!value || el.matches('.able-TrendChart-endpoint,.able-StableLabel > span'),
          ox: el.offsetLeft,
          oy: el.offsetTop,
          x: rect.left + scrollX,
          y: rect.top + scrollY,
          w: rect.width,
          h: rect.height,
          transformed,
          ow: el.offsetWidth,
          oh: el.offsetHeight,
        };
      }
      let i = 0;
      for (const c of el.children)
        visit(c, path, i++, scrollX + el.scrollLeft, scrollY + el.scrollTop, layer, paint, sticky);
    };
    visit(root(), '', 0, window.scrollX, window.scrollY, '', false);
    if (root() !== document.body)
      for (const [i, el] of [...document.body.children].entries())
        if (
          el !== root() &&
          (el.matches('[data-overlay-container],[data-able-kit]') || el.querySelector('[data-able-kit]'))
        )
          visit(el, '', i + 1, window.scrollX, window.scrollY, 'portal', false);
    return boxes;
  }
  const settle = async () => {
    await frame();
    await frame(); // IntersectionObserver can start a reveal after the first paint.
    await document.fonts.ready;
    const finite = document
      .getAnimations()
      .filter((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime < Infinity);
    if (finite.length) await Promise.race([Promise.allSettled(finite.map((a) => a.finished)), wait(1200)]);
    await frame();
  };
  const load = new Promise((resolve) => {
    async function first() {
      if (
        !document.body ||
        !(
          document.querySelector('#storybook-root [data-able-kit]') ||
          (!document.querySelector('#storybook-root') && document.body.innerText.trim())
        )
      )
        return requestAnimationFrame(first);
      // React Aria builds collections in a separate pass. Start at the first
      // contentful frame, excluding a blank root waiting on its collection.
      if (!root().innerText.trim() && !root().querySelector('svg,img,input,canvas,[role=progressbar]')) {
        if (!window.pendingFrame) {
          window.pendingFrame = true;
          return requestAnimationFrame(first);
        }
      }
      const initial = snapshot();
      const delay = wait(1000);
      await document.fonts.ready;
      await frame();
      const fonts = snapshot();
      await delay;
      resolve([initial, fonts, snapshot()]);
    }
    requestAnimationFrame(first);
  });
  function targets(filter) {
    const boxes = snapshot();
    const list = [];
    const seen = new Set();
    for (const [path, b] of Object.entries(boxes)) {
      let el = nodes.get(path);
      if (
        !el.matches(interactive) ||
        el.matches(':disabled,[aria-disabled=true]') ||
        el.closest('[inert],[hidden],.able-Disclosure:not([data-expanded]) .able-Disclosure-panel')
      )
        continue;
      if (el.matches('input[type=checkbox],input[type=radio]'))
        el = el.closest('label') || el.labels?.[0] || el;
      const key = keys.get(el);
      if (!boxes[key] || seen.has(key)) continue;
      seen.add(key);
      const text = el.matches(
        'textarea,input:not([type=radio],[type=checkbox],[type=range],[type=file],[type=button],[type=submit],[type=hidden]),[contenteditable=true]',
      );
      const label = (el.getAttribute('aria-label') || el.innerText || el.placeholder || '')
        .trim()
        .slice(0, 50);
      if (filter && !new RegExp(filter, 'i').test(key + ' ' + label)) continue;
      let score = el.matches(
        '[aria-expanded],.able-Tree-line button,.able-Accordion button,[role=tab]:not([aria-selected=true]),[aria-sort],.able-Segment-button:not([data-selected])',
      )
        ? 5
        : text
          ? 4
          : el.matches('button,label,[role=option],[role=switch]')
            ? 3
            : 1;
      if (el.matches('.able-Tree-line button,.able-DataGrid-expand')) score += 3;
      if (el.matches('.able-Checkbox-button,.able-Radio-button,.able-Switch')) score += 1;
      if (el.matches('.able-SiteHeader-skip')) score = 0;
      if (b.layer) score += 6;
      list.push({ path: key, label, text, score });
    }
    return list.sort((a, b) => b.score - a.score);
  }
  window.shift = { keys, snapshot, load, settle, targets, nodes };
})();
