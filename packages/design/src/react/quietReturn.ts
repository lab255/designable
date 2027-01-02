import { setInteractionModality } from 'react-aria-components';

// A menu opens on the pointer's way down, before the browser counts the press. React Aria knows by then.
const shows = (control: Element) => control.matches(control.hasAttribute('data-rac') ? '[data-focus-visible]' : ':focus-visible');

const FIELD = 'textarea, select, [contenteditable], input:not([type="checkbox"], [type="radio"], [type="range"])';

/** What was found when each overlay opened. React can run its ref again while it is open. */
const opened = new WeakMap<Element, boolean>();

/** Whether the pointer opened the overlay: what had the focus then showed no ring. */
function openedByPointer(overlay: Element, opener?: Element | null) {
  const { activeElement: active, body } = overlay.ownerDocument;
  const focused = [opener, active].filter((control): control is Element => {
    if (!control || control === body) return false;
    // A field shows a ring whenever it has the focus, so one that the overlay starts with tells nothing.
    if (overlay.contains(control) && control.matches(FIELD)) return false;
    // The attribute still stands on the trigger when something in the overlay has just taken the focus.
    return control.hasAttribute('data-rac') ? control.hasAttribute('data-focused') : control === active;
  });
  // With nothing to go by, leave the ring alone. Somebody who uses the keyboard needs it.
  return focused.length > 0 && !focused.some(shows);
}

/**
 * A ref for an overlay. Closing it gives the focus back as it was: no focus
 * ring for a trigger that was pressed with the pointer, although React Aria
 * and the browser take the closing key for a sign of keyboard use. A press
 * inside counts as pointer use too. A key that moves the focus somewhere else
 * shows the ring as always. Pass the trigger if there is one: the overlay may
 * have taken the focus by the time its ref runs.
 */
export function quietReturn(overlay: Element | null, opener?: Element | null) {
  if (!overlay) return;
  const page = overlay.ownerDocument;
  const trigger = opener ?? page.activeElement;
  const openedQuiet = opened.get(overlay) ?? openedByPointer(overlay, opener);
  opened.set(overlay, openedQuiet);
  let quiet = openedQuiet;
  let escape = false;
  const hush = () => setInteractionModality('pointer');

  // React Aria listens on the document from the start, so these run after it.
  const press = () => { quiet = true; };
  const key = (event: KeyboardEvent) => {
    escape = event.key === 'Escape';
    if (!escape) quiet = false;
    else if (quiet) hush();
  };
  page.addEventListener('pointerdown', press, true);
  page.addEventListener('keydown', key, true);

  return () => {
    page.removeEventListener('pointerdown', press, true);
    page.removeEventListener('keydown', key, true);
    if (!openedQuiet && !quiet) return;

    let returned: Element | undefined;
    const stop = new AbortController();
    const on = { capture: true, signal: stop.signal };
    stop.signal.addEventListener('abort', () => returned?.removeAttribute('data-able-focus'));
    page.addEventListener('focusin', event => {
      const target = event.target as Element;
      // Coming back to the window focuses the same control again.
      if (target === returned) return;
      if (returned || !(escape || target === trigger || !trigger?.isConnected)) return stop.abort();
      hush();
      returned = target;
      target.setAttribute('data-able-focus', 'quiet');
    }, on);
    page.addEventListener('pointerdown', () => { if (!returned) stop.abort(); }, on);
    page.addEventListener('keydown', event => { if (event.key === 'Escape') hush(); else stop.abort(); }, on);
    // The closing key can come up after the focus is back.
    page.addEventListener('keyup', hush, on);
  };
}
