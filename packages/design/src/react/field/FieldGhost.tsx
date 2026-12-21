'use client';

import { useLayoutEffect, useRef } from 'react';

/** Match the text box, including arbitrary prefix and suffix widths. Keeping
 * the input in its original flex slot also preserves its extended hit area. */
export function FieldGhost({ value }: { value: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const ghost = ref.current!;
    const box = ghost.parentElement!;
    // In a multi-select, the tags and the text input share one value box.
    const input = box.querySelector<HTMLElement>('.able-ComboBox-values, .able-Field-input, .able-Select-value')!;
    const place = () => {
      const style = getComputedStyle(input);
      const start = parseFloat(style.paddingInlineStart) + parseFloat(style.borderInlineStartWidth);
      const end = parseFloat(style.paddingInlineEnd) + parseFloat(style.borderInlineEndWidth);
      const offset = style.direction === 'rtl' ? box.clientWidth - input.offsetLeft - input.offsetWidth : input.offsetLeft;
      ghost.style.insetInlineStart = offset + start + 'px';
      ghost.style.inlineSize = Math.max(0, input.offsetWidth - start - end) + 'px';
    };
    place();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(place);
    observer.observe(box);
    observer.observe(input);
    return () => observer.disconnect();
  }, []);
  return <span ref={ref} aria-hidden className="able-Field-ghost" data-ghost-value={value} />;
}
