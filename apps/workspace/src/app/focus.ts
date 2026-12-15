/**
 * Moves focus to something a change is about to draw. After a reply from the
 * server React draws when it has time, which can be later than the next
 * frame, so this looks again each frame until the element is there and takes
 * focus. It gives up after a second, or as soon as the user moves focus.
 */
export function focusWhenDrawn(find: () => HTMLElement | null | undefined) {
  const before = document.activeElement;
  const until = performance.now() + 1000;
  const look = () => {
    const moved = document.activeElement !== before && document.activeElement !== document.body;
    if (moved) return;
    const target = find();
    target?.focus();
    if (target && document.activeElement === target) return;
    if (performance.now() < until) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
