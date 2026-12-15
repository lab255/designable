/**
 * Says something to screen-reader users without showing it, from anywhere:
 * for a control that cannot hold a live region of its own, such as a button,
 * whose contents are its name.
 *
 * `assertive` interrupts; keep it for failures. Everything else is `polite`.
 * A control with room for its own status should use `useLiveRegion` instead,
 * so the message stays with it.
 */
export function announce(message: string, politeness: 'polite' | 'assertive' = 'polite'): void {
  if (typeof document === 'undefined' || !message) return;
  const region = regionFor(politeness);
  // A fresh node each time, so saying the same thing twice is still heard twice.
  const line = document.createElement('div');
  line.textContent = message;
  // Some screen readers miss text added in the same task as the region.
  setTimeout(() => {
    region.replaceChildren(line);
    setTimeout(() => { if (line.parentNode === region) line.remove(); }, 7000);
  }, 100);
}

const regions: Partial<Record<'polite' | 'assertive', HTMLElement>> = {};

function regionFor(politeness: 'polite' | 'assertive'): HTMLElement {
  const existing = regions[politeness];
  if (existing?.isConnected) return existing;
  const region = document.createElement('div');
  region.setAttribute('role', politeness === 'assertive' ? 'alert' : 'status');
  region.setAttribute('aria-live', politeness);
  region.setAttribute('aria-atomic', 'true');
  // React Aria hides everything outside an open modal from assistive technology, except nodes marked like this.
  region.setAttribute('data-live-announcer', 'true');
  region.setAttribute('data-able-announcer', politeness);
  // Styled inline: it lives on the body, outside any kit.
  Object.assign(region.style, {
    position: 'absolute', inlineSize: '1px', blockSize: '1px', margin: '-1px', padding: '0',
    overflow: 'hidden', clipPath: 'inset(50%)', whiteSpace: 'nowrap', border: '0',
  });
  document.body.append(region);
  regions[politeness] = region;
  return region;
}
