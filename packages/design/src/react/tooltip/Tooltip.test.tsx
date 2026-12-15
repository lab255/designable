// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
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
