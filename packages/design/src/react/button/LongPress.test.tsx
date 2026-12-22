// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
import { Button } from './Button';

test.each(['F10', 'ContextMenu'])('opens long press from %s without a native context menu or primary press', async (key) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const primary = vi.fn();
  const menu = vi.fn();
  try {
    await act(async () => root.render(<Button onPress={primary} onLongPress={menu}>Send</Button>));
    const button = host.querySelector('button')!;
    const keyDown = new KeyboardEvent('keydown', { key, shiftKey: key === 'F10', bubbles: true, cancelable: true });
    act(() => { button.dispatchEvent(keyDown); });
    expect(keyDown.defaultPrevented).toBe(true);
    expect(menu).toHaveBeenCalledTimes(key === 'F10' ? 1 : 0);
    const keyUp = new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true });
    act(() => { button.dispatchEvent(keyUp); });
    const native = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, detail: 0 });
    // The menu can take focus before the native event arrives.
    document.body.dispatchEvent(native);
    expect(native.defaultPrevented).toBe(true);
    expect(document.body.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }))).toBe(true);
    expect(menu).toHaveBeenCalledExactlyOnceWith({ pointerType: 'keyboard' });
    expect(primary).not.toHaveBeenCalled();
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

test('a consumer can veto the shortcut and retains React Aria keyboard propagation', async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const menu = vi.fn();
  const parent = vi.fn();
  try {
    await act(async () => root.render(
      <div onKeyDown={parent}>
        <Button onLongPress={menu} onKeyDown={(e) => {
          if (e.key === 'F10' || e.key === 'ContextMenu') e.preventDefault();
        }}>Send</Button>
        <Button onLongPress={menu}>Share</Button>
      </div>,
    ));
    const [send, share] = host.querySelectorAll('button');
    const press = (button: HTMLButtonElement, key: string) => {
      for (const type of ['keydown', 'keyup']) {
        button.dispatchEvent(new KeyboardEvent(type, { key, shiftKey: key === 'F10', bubbles: true, cancelable: true }));
      }
    };
    press(send!, 'F10');
    press(send!, 'ContextMenu');
    press(send!, 'Escape');
    expect(menu).not.toHaveBeenCalled();
    expect(parent).not.toHaveBeenCalled();
    press(share!, 'Escape');
    expect(parent).toHaveBeenCalledTimes(1);
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

test.each(['blur', 'visibilitychange', 'timeout'])('releases native menus on %s without F10 keyup', async (reason) => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const menu = vi.fn();
  try {
    await act(async () => root.render(<Button onLongPress={menu}>Send</Button>));
    vi.useFakeTimers();
    const key = new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true });
    act(() => { host.querySelector('button')!.dispatchEvent(key); });
    expect(menu).toHaveBeenCalledTimes(1);
    if (reason === 'blur') window.dispatchEvent(new Event('blur'));
    if (reason === 'visibilitychange') document.dispatchEvent(new Event('visibilitychange'));
    if (reason === 'timeout') vi.advanceTimersByTime(1000);
    const unrelated = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    expect(document.body.dispatchEvent(unrelated)).toBe(true);
  } finally {
    vi.useRealTimers();
    act(() => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
