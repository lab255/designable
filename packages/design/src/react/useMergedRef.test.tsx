// @vitest-environment jsdom
import { act, createRef, type Ref, type RefCallback } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Button } from './button/Button';
import { useMergedRef } from './useMergedRef';

let root: Root;
let host: HTMLElement;
const render = (node: React.ReactNode) => act(() => root.render(node));

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const own = createRef<HTMLElement>();
function Box({ outer }: { outer?: Ref<HTMLElement> }) {
  return <div ref={useMergedRef<HTMLElement>(own, outer)} />;
}
const box = () => host.firstElementChild;

test('swapping the outer ref between renders detaches the old and attaches the new', () => {
  const first = createRef<HTMLElement>();
  const second = createRef<HTMLElement>();
  render(<Box outer={first} />);
  expect(first.current).toBe(box());
  render(<Box outer={second} />);
  expect(first.current).toBeNull();
  expect(second.current).toBe(box());
  expect(own.current).toBe(box());
  render(<Box />);
  expect(second.current).toBeNull();
  expect(own.current).toBe(box());
});

test('a function ref that returns a cleanup has it run, and is never called with null', () => {
  const cleanup = vi.fn();
  const ref = vi.fn<RefCallback<HTMLElement>>(() => cleanup);
  render(<Box outer={ref} />);
  expect(ref).toHaveBeenCalledExactlyOnceWith(box());
  render(<Box />);
  expect(cleanup).toHaveBeenCalledOnce();
  expect(ref).toHaveBeenCalledOnce();
});

test('a function ref without a cleanup is called with null on unmount', () => {
  const ref = vi.fn<(node: HTMLElement | null) => void>();
  render(<Box outer={ref} />);
  const node = box();
  render(null);
  expect(ref.mock.calls).toEqual([[node], [null]]);
});

test('Button follows a ref that moves from one button to another', () => {
  const current = createRef<HTMLButtonElement>();
  const pages = (selected: number) => [1, 2, 3].map((page) => (
    <Button key={page} ref={page === selected ? current : undefined}>{`Page ${page}`}</Button>
  ));
  render(pages(1));
  expect(current.current?.textContent).toBe('Page 1');
  render(pages(3));
  expect(current.current?.textContent).toBe('Page 3');
  render(pages(2));
  expect(current.current?.textContent).toBe('Page 2');
});
