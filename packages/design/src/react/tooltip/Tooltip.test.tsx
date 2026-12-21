// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
import { createKit } from '../../kit/kit';
import { DesignProvider } from '../provider/DesignProvider';
import { Button } from '../button/Button';
import { Tooltip, TooltipTrigger } from './Tooltip';

test('a tooltip takes its level from the kit, unless the caller sets one', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<>
    <TooltipTrigger defaultOpen><Button>Sync</Button><Tooltip>Synced a minute ago</Tooltip></TooltipTrigger>
    <TooltipTrigger defaultOpen><Button>Share</Button><Tooltip style={{ zIndex: 7 }}>Anyone with the link</Tooltip></TooltipTrigger>
  </>));
  expect([...document.querySelectorAll<HTMLElement>('.able-Tooltip')].map((tip) => tip.style.zIndex)).toEqual(['var(--able-layer-overlay)', '7']);
  act(() => root.unmount());
});

test('a cold hover waits for the nearest kit unless the trigger supplies a delay, including zero', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  const changed = vi.fn();
  function hint(name: string, delay?: number) {
    return (
      <TooltipTrigger delay={delay} isOpen={false} onOpenChange={changed}>
        <Button>{name}</Button><Tooltip>Manage access</Tooltip>
      </TooltipTrigger>
    );
  }

  vi.useFakeTimers();
  try {
    await act(async () => root.render(
      <DesignProvider>
        {hint('Workspace')}
        <DesignProvider kit={createKit({ tooltipDelay: 180 })}>
          {hint('Project')}
          {hint('File', 0)}
        </DesignProvider>
      </DesignProvider>
    ));
    // React Aria distinguishes moving the pointer from a trigger appearing under it.
    document.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse', bubbles: true }));
    const buttons = host.querySelectorAll('button');
    for (const [index, delay] of [700, 180, 0].entries()) {
      const button = buttons[index]!;
      changed.mockClear();
      act(() => { button.dispatchEvent(new PointerEvent('pointerover', { pointerType: 'mouse', bubbles: true })); });
      if (delay) {
        act(() => { vi.advanceTimersByTime(delay - 1); });
        expect(changed).not.toHaveBeenCalled();
        act(() => { vi.advanceTimersByTime(1); });
      }
      expect(changed).toHaveBeenCalledWith(true);
      act(() => { button.dispatchEvent(new PointerEvent('pointerout', { pointerType: 'mouse', bubbles: true })); });
      act(() => { vi.advanceTimersByTime(1000); });
    }
  } finally {
    act(() => root.unmount());
    host.remove();
    vi.useRealTimers();
  }
});
