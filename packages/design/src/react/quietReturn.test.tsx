// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { Button } from './button/Button';
import { Dialog, DialogTrigger } from './dialog/Dialog';
import { Menu, MenuItem, MenuTrigger } from './menu/Menu';
import { Popover } from './popover/Popover';

let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  globalThis.CSS ??= { escape: (value: string) => value } as typeof CSS;
  window.matchMedia ??= ((media: string) => ({ media, matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  root = createRoot(document.body.appendChild(document.createElement('div')));
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
});

const settle = () => act(async () => { await new Promise(done => setTimeout(done, 50)); });
const pointer = (target: Element, type: string) =>
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerType: 'mouse', button: 0 }));
async function press(target: Element) {
  await act(async () => {
    pointer(target, 'pointerdown');
    target.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    (target as HTMLElement).focus(); // the browser's part
    pointer(target, 'pointerup');
    target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  });
  await settle();
}
const send = (type: 'keydown' | 'keyup', key: string) => act(async () => {
  document.activeElement!.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true, cancelable: true }));
});
/** The release comes once the overlay is gone, as it does without animation. */
async function type(key: string) {
  await send('keydown', key);
  await settle();
  await send('keyup', key);
  await settle();
}

const trigger = () => document.querySelector('#trigger')!;
const part = (id: string) => document.querySelector(`#${id}`)!;
const ring = () => trigger().hasAttribute('data-focus-visible');
const open = () => !!document.querySelector('[role="dialog"], [role="menu"]');
async function render(node: ReactNode) {
  await act(async () => root.render(node));
  await press(document.body);
}
const dialog = (
  <DialogTrigger>
    <Button id="trigger">Settings</Button>
    <Dialog title="Settings"><Button id="other">Language</Button><Button id="done" slot="close">Done</Button></Dialog>
  </DialogTrigger>
);
const menu = (
  <MenuTrigger><Button id="trigger">Actions</Button><Popover><Menu><MenuItem id="item">Rename</MenuItem></Menu></Popover></MenuTrigger>
);
const focusTrigger = async () => {
  await act(async () => (trigger() as HTMLElement).focus());
  await send('keydown', 'Tab');
  await send('keyup', 'Tab');
  expect(ring()).toBe(true);
};

test.each([['dialog', dialog], ['menu', menu]])('a %s opened with the pointer and closed with Escape leaves no ring', async (_name, node) => {
  await render(node);
  await press(trigger());
  expect(open()).toBe(true);
  await type('Escape');
  expect(open()).toBe(false);
  expect(document.activeElement).toBe(trigger());
  expect(ring()).toBe(false);
  // For the browser's own :focus-visible, which the stylesheet draws.
  expect(trigger().getAttribute('data-able-focus')).toBe('quiet');

  await type('Tab');
  expect(ring()).toBe(true);
  expect(trigger().hasAttribute('data-able-focus')).toBe(false);
});

test.each([['dialog', dialog], ['menu', menu]])('a %s opened with the keyboard and closed with Escape shows the ring again', async (_name, node) => {
  await render(node);
  await focusTrigger();
  await type('Enter');
  expect(open()).toBe(true);
  await type('Escape');
  expect(document.activeElement).toBe(trigger());
  expect(ring()).toBe(true);
  expect(trigger().hasAttribute('data-able-focus')).toBe(false);
});

test('keys used inside do not change how it was opened', async () => {
  await render(dialog);
  await press(trigger());
  await act(async () => (part('done') as HTMLElement).focus());
  await type('Tab');
  await type('Enter');
  expect(open()).toBe(false);
  expect(document.activeElement).toBe(trigger());
  expect(ring()).toBe(false);
});

test('opened with the keyboard, a press inside hides the ring, and Escape brings none', async () => {
  await render(dialog);
  await focusTrigger();
  await type('Enter');
  await press(part('other'));
  await type('Escape');
  expect(document.activeElement).toBe(trigger());
  expect(ring()).toBe(false);
});

test('coming back to the window keeps the ring away, and a move of the focus ends that', async () => {
  await render(<>{dialog}<Button id="next">Next</Button></>);
  await press(trigger());
  await type('Escape');
  act(() => { trigger().dispatchEvent(new FocusEvent('focusin', { bubbles: true })); });
  expect(trigger().getAttribute('data-able-focus')).toBe('quiet');
  await act(async () => (part('next') as HTMLElement).focus());
  expect(trigger().hasAttribute('data-able-focus')).toBe(false);
});
