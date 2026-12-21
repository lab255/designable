'use client';

import { useLayoutEffect, useState, type Ref } from 'react';
import { useKit } from '../provider/DesignProvider';
import { useMergedRef } from '../useMergedRef';

/**
 * Observe the actual collection root. React Aria can mount it after the
 * component, or replace it when a popover reopens. Standing pickers never
 * take part, even if their kit asks transient lists to glide.
 */
export function useHighlight(ref?: Ref<HTMLDivElement>) {
  const glide = useKit().web.highlight === 'glide';
  // An inline caller ref can detach and reattach in one commit. Only restart
  // the observers if the actual list changed.
  const [list, setList] = useState<HTMLDivElement | null>(null);
  const merged = useMergedRef(setList, ref);
  useLayoutEffect(() => {
    if (!glide || !list || (list.matches('.able-ListBox') && !list.closest('.able-Popover'))) return;
    const forced = window.matchMedia('(forced-colors: active)');
    let stop: (() => void) | undefined;
    const sync = () => {
      stop?.();
      stop = forced.matches ? undefined : follow(list);
    };
    sync();
    forced.addEventListener('change', sync);
    return () => {
      forced.removeEventListener('change', sync);
      stop?.();
    };
  }, [list, glide]);
  return glide ? merged : ref;
}

function position(row: HTMLElement, list: HTMLElement) {
  // Virtualizer puts each option inside a positioned wrapper. Walk layout
  // offsets so a popover's entrance scale never changes the measurement.
  let x = row.offsetLeft;
  let y = row.offsetTop;
  for (let parent = row.offsetParent; parent instanceof HTMLElement && parent !== list; parent = parent.offsetParent) {
    x += parent.offsetLeft + parent.clientLeft;
    y += parent.offsetTop + parent.clientTop;
  }
  // offsetLeft includes a left scrollbar, but inset: 0 starts after it.
  // WebKit omits that gutter from clientLeft, so use the width difference.
  if (list.offsetWidth !== list.clientWidth && list.matches(':dir(rtl)')) {
    const style = getComputedStyle(list);
    x -= list.offsetWidth - list.clientWidth - parseFloat(style.borderLeftWidth) - parseFloat(style.borderRightWidth);
  }
  return { x, y };
}

function follow(list: HTMLElement) {
  // The list establishes the offset parent before we measure. Layout
  // coordinates already account for sections, and ignore an entering
  // popover's scale and the scroll position of the surrounding pane.
  list.dataset.ableGlide = 'idle';
  const picker = list.matches('.able-ListBox');
  let active: HTMLElement | null = null;
  const find = (state: string) => list.querySelector<HTMLElement>(
    `:is(.able-MenuItem, .able-ListBoxItem)[data-${state}]:not([data-disabled], [data-open])`,
  );
  function update() {
    // Pickers show keyboard focus with the row's ring alone. A pointer can
    // still highlight another option while that ring is visible.
    const row = find('pressed') ?? (picker ? null : find('focus-visible')) ?? find('hovered');
    if (!row) {
      list.dataset.ableGlide = 'idle';
      active = null;
      return;
    }
    const { x, y } = position(row, list);
    list.style.setProperty('--able-_glide-x', x + 'px');
    list.style.setProperty('--able-_glide-y', y + 'px');
    list.style.setProperty('--able-_glide-w', row.offsetWidth + 'px');
    list.style.setProperty('--able-_glide-h', row.offsetHeight + 'px');
    if (row !== active) list.dataset.ableGlide = active ? 'move' : 'enter';
    active = row;
  }
  const changes = new MutationObserver(records => {
    // Observe positioned wrappers but ignore our own writes to the list.
    if (records.some(r => r.target !== list || r.attributeName !== 'style')) update();
  });
  changes.observe(list, {
    subtree: true, childList: true, characterData: true,
    attributeFilter: ['data-hovered', 'data-focus-visible', 'data-pressed', 'data-open', 'data-disabled', 'style'],
  });
  const resize = new ResizeObserver(update);
  resize.observe(list);
  update();
  return () => {
    changes.disconnect();
    resize.disconnect();
    delete list.dataset.ableGlide;
    for (const part of ['x', 'y', 'w', 'h']) list.style.removeProperty('--able-_glide-' + part);
  };
}
