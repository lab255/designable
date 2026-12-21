// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createKit } from '../../kit/index';
import { buildTokens } from '../../tokens/index';
import { Button } from '../button/Button';
import { ComboBox } from '../combobox/ComboBox';
import { DatePicker } from '../date-picker/DatePicker';
import { ListBox, ListBoxItem } from '../listbox/ListBox';
import { Menu, MenuItem, MenuTrigger, SubmenuTrigger } from '../menu/Menu';
import { DesignProvider } from '../provider/DesignProvider';
import { OverlayContainer } from '../provider/OverlayContainer';
import { Select } from '../select/Select';
import { Popover, PopoverTrigger } from './Popover';

// React Aria writes `z-index: 100000` inline. The level must come from the kit
// instead, or `layers` and `layerBase` do nothing and menus cover toasts.
const LEVEL = 'var(--able-layer-overlay)';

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

const render = async (node: ReactNode) => act(async () => root.render(node));
const levels = () => [...document.querySelectorAll<HTMLElement>('.able-Popover')].map((popover) => popover.style.zIndex);
const item = <ListBoxItem id="a">Tide tables</ListBoxItem>;

test.each<[string, number, ReactNode]>([
  ['Popover', 1, <PopoverTrigger defaultOpen><Button>Details</Button><Popover><p>Arrives Thursday</p></Popover></PopoverTrigger>],
  ['Menu and submenu', 2, (
    <MenuTrigger defaultOpen><Button>Actions</Button><Popover><Menu>
      <SubmenuTrigger><MenuItem>Move to</MenuItem><Popover><Menu><MenuItem>Archive</MenuItem></Menu></Popover></SubmenuTrigger>
    </Menu></Popover></MenuTrigger>
  )],
  ['Select', 1, <Select label="Page" defaultOpen>{item}</Select>],
  ['ComboBox', 1, <ComboBox label="Page" menuTrigger="focus">{item}</ComboBox>],
  ['DatePicker', 1, <DatePicker label="Date" defaultOpen />],
])('%s takes its level from the kit', async (_name, count, node) => {
  await render(<DesignProvider>{node}</DesignProvider>);
  if (count > levels().length) {
    await act(async () => document.querySelector<HTMLElement>('input[role="combobox"], [role="menuitem"]')?.focus());
    const trigger = document.activeElement!;
    await act(async () => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      trigger.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }));
    });
  }
  expect(levels()).toEqual(Array(count).fill(LEVEL));
});

test('a nested kit sets the level of its own popovers', async () => {
  const inner = createKit({ layerBase: 5000 });
  await render(<DesignProvider><DesignProvider kit={inner}><PopoverTrigger defaultOpen><Button>Details</Button><Popover><p>Thursday</p></Popover></PopoverTrigger></DesignProvider></DesignProvider>);
  // The popover is a root of that kit itself, so the variable resolves on it.
  expect(document.querySelector('.able-Popover')!.getAttribute('data-able-kit')).toBe(buildTokens(inner).id);
  expect(buildTokens(inner).vars['--able-layer-overlay']).toBe('6000');
  expect(buildTokens(createKit({ layers: { overlay: 50 } })).vars['--able-layer-overlay']).toBe('50');
});

test('a style from the caller wins, as an object or a function', async () => {
  await render(<PopoverTrigger defaultOpen><Button>Details</Button><Popover style={{ zIndex: 7, color: 'red' }}><p>Thursday</p></Popover></PopoverTrigger>);
  expect(levels()).toEqual(['7']);
  await render(<PopoverTrigger key="second" defaultOpen><Button>Details</Button><Popover style={() => ({ zIndex: 8 })}><p>Thursday</p></Popover></PopoverTrigger>);
  expect(levels()).toContain('8');
  expect(levels()).not.toContain(LEVEL);
});

test('only transient pickers glide on hover and keyboard focus gets its ring alone', async () => {
  const tree = (highlight: 'step' | 'glide') => (
    <DesignProvider kit={createKit({ highlight })}>
      <ListBox aria-label="Pages" selectionMode="single">{item}</ListBox>
      <Select label="Page" defaultOpen>{item}<ListBoxItem id="b">Wind charts</ListBoxItem></Select>
    </DesignProvider>
  );
  await render(tree('step'));
  expect(document.querySelector('[data-able-glide]')).toBeNull();
  await render(tree('glide'));
  const picker = document.querySelector<HTMLElement>('.able-Popover .able-ListBox')!;
  expect([...document.querySelectorAll('[data-able-glide]')]).toEqual([picker]);
  expect(picker.closest('.able-Popover')?.getAttribute('data-able-highlight')).toBe('glide');
  const [first, second] = picker.querySelectorAll<HTMLElement>('[role=option]');
  Object.defineProperty(second!, 'offsetTop', { value: 48 });
  first!.removeAttribute('data-focus-visible');
  first!.setAttribute('data-hovered', '');
  await Promise.resolve();
  second!.setAttribute('data-focus-visible', '');
  await Promise.resolve();
  expect(picker.style.getPropertyValue('--able-_glide-y')).toBe('0px');
  first!.removeAttribute('data-hovered');
  await Promise.resolve();
  expect(picker.dataset.ableGlide).toBe('idle');
  first!.setAttribute('data-hovered', '');
  await Promise.resolve();
  expect(picker.dataset.ableGlide).toBe('enter');
  expect(picker.style.getPropertyValue('--able-_glide-y')).toBe('0px');
  first!.removeAttribute('data-hovered');
  second!.setAttribute('data-hovered', '');
  await Promise.resolve();
  expect(picker.dataset.ableGlide).toBe('move');
  expect(picker.style.getPropertyValue('--able-_glide-y')).toBe('48px');
  second!.removeAttribute('data-hovered');
  second!.removeAttribute('data-focus-visible');
  second!.setAttribute('data-focused', '');
  await Promise.resolve();
  expect(picker.dataset.ableGlide).toBe('idle');
  await render(tree('step'));
  expect(picker.hasAttribute('data-able-glide')).toBe(false);
  expect(picker.style.getPropertyValue('--able-_glide-y')).toBe('');
});

test('a new caller ref does not restart a moving menu highlight', async () => {
  const kit = createKit({ highlight: 'glide' });
  const refs: (HTMLDivElement | null)[] = [];
  const menu = () => (
    <DesignProvider kit={kit}>
      <Menu aria-label="Actions" ref={node => { refs.push(node); }}>
        <MenuItem>Duplicate</MenuItem><MenuItem>Archive</MenuItem>
      </Menu>
    </DesignProvider>
  );
  await render(menu());
  const list = refs.at(-1)!;
  const [first, second] = list.querySelectorAll('[role=menuitem]');
  first!.setAttribute('data-focus-visible', '');
  await Promise.resolve();
  first!.removeAttribute('data-focus-visible');
  second!.setAttribute('data-focus-visible', '');
  await Promise.resolve();
  expect(list.dataset.ableGlide).toBe('move');
  await render(menu());
  expect(refs.slice(-2)).toEqual([null, list]);
  expect(list.dataset.ableGlide).toBe('move');
});

test('glide measures from the list across positioned wrappers and a left scrollbar', async () => {
  await render(
    <DesignProvider kit={createKit({ highlight: 'glide' })}>
      <div className="able-Popover">
        <ListBox aria-label="Pages" dir="rtl" style={{ border: '1px solid' }}>{item}</ListBox>
      </div>
    </DesignProvider>,
  );
  const list = document.querySelector<HTMLElement>('.able-ListBox')!;
  const row = list.querySelector<HTMLElement>('[role=option]')!;
  const wrapper = document.createElement('div');
  Object.defineProperties(list, { offsetWidth: { value: 300 }, clientWidth: { value: 280 } });
  Object.defineProperties(wrapper, {
    offsetParent: { value: list }, offsetLeft: { value: 22 }, offsetTop: { value: 560 },
  });
  Object.defineProperty(row, 'offsetParent', { value: wrapper });
  row.setAttribute('data-hovered', '');
  await Promise.resolve();
  expect(list.style.getPropertyValue('--able-_glide-x')).toBe('4px');
  expect(list.style.getPropertyValue('--able-_glide-y')).toBe('560px');
});

test.each([false, true])('only popup triggers in foreign dialogs forward pointerdown (Able=%s)', async (able) => {
  const host = document.body.firstElementChild as HTMLElement;
  host.setAttribute('role', 'dialog');
  if (able) host.className = 'able-Dialog';
  const presses: EventTarget[] = [];
  await render(
    <OverlayContainer container={host}>
      <div onPointerDown={event => presses.push(event.target)}>
        <Button aria-expanded={false}>Show notes</Button>
        <PopoverTrigger><Button>Details</Button><Popover><p>Departure times</p></Popover></PopoverTrigger>
      </div>
    </OverlayContainer>,
  );
  const buttons = host.querySelectorAll('button');
  for (const button of buttons) {
    await act(async () => {
      button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
      button.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerType: 'mouse' }));
    });
  }
  expect(presses).toEqual(able ? [] : [buttons[1]]);
});

test.each(['host', 'first', 'other', 'already focused'])('restore only focus taken by the host dialog (trap=%s)', async (trapped) => {
  const host = document.body.appendChild(document.createElement('div'));
  host.setAttribute('role', 'dialog');
  host.tabIndex = -1;
  const portal = host.appendChild(document.createElement('div'));
  const disabled = host.appendChild(document.createElement('button'));
  disabled.disabled = true;
  const first = host.appendChild(document.createElement('button'));
  const trigger = host.appendChild(document.createElement('button'));
  const other = host.appendChild(document.createElement('button'));
  const popup = (open: boolean) => (
    <OverlayContainer container={portal}>
      <Popover isOpen={open} triggerRef={{ current: trigger }} isNonModal={trapped === 'already focused'} shouldSkipAnimation>
        <p>Departure times</p>
      </Popover>
    </OverlayContainer>
  );
  await render(popup(true));
  expect(portal.querySelector('.able-Popover')).toBeTruthy();
  // A foreign trap moves focus as soon as its active descendant disappears.
  const destination = trapped === 'host' ? host : trapped === 'other' ? other : first;
  if (trapped === 'already focused') {
    await act(async () => first.focus());
    expect(document.activeElement).toBe(first);
  }
  const trap = new MutationObserver(() => destination.focus());
  trap.observe(portal, { childList: true });
  await render(popup(false));
  trap.disconnect();
  expect(document.activeElement).toBe(trapped === 'host' || trapped === 'first' ? trigger : destination);
  host.remove();
});
