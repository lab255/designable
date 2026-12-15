// @vitest-environment jsdom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { createKit } from '../../kit/index';
import { buildTokens } from '../../tokens/index';
import { Button } from '../button/Button';
import { ComboBox } from '../combobox/ComboBox';
import { DatePicker } from '../date-picker/DatePicker';
import { ListBoxItem } from '../listbox/ListBox';
import { Menu, MenuItem, MenuTrigger, SubmenuTrigger } from '../menu/Menu';
import { DesignProvider } from '../provider/DesignProvider';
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
