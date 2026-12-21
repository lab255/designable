'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { type AgentTimeline, type AgentChange } from '../../index';

export type Story = StoryObj<{ frame: number }>;
// agent2-layout-policy.md §2 allows the transcript to grow and fold. Keep
// its scroll position, unchanged entry controls and the whole pane under test.
export const frames = (...agentStates: number[]) => ({
  args: { frame: 0 }, parameters: { layoutShift: { agentStates, flow: ['.able-AgentThread-body'] } },
});
export const turn = { type: 'turn.end', reason: 'tool_use' } as const;
export function call(id: string, tool: string, input: unknown, wait = 0): AgentTimeline {
  return [{ type: 'call.start', id, tool, executes: 'app' },
    { type: 'call.input', id, fragment: JSON.stringify(input) }, { wait },
    { type: 'call.ready', id, input }];
}
export const layout = {
  display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,26rem),1fr))',
  alignItems: 'start', gap: 'var(--able-space-xl)', inlineSize: '76rem', maxInlineSize: '100%',
};
export const pane = { minInlineSize: 0, blockSize: 'min(50rem, 90vh)' };

export function ledger(seed: Record<string, string> = {}) {
  const values = new Map(Object.entries(seed));
  const read = (id: string) => ({ value: values.get(id) ?? '' });
  function commit(changes: readonly AgentChange[], undo = false) {
    if (changes.some(c => read(c.target).value !== (undo ? c.after : c.before).value))
      throw Error('Check the latest values.');
    for (const c of changes) values.set(c.target, String((undo ? c.before : c.after).value));
  }
  return { read, values, commit };
}

const clocks = new WeakMap<Element, () => void>();
const tick = () => new Promise<void>(resolve => setTimeout(resolve, 0));
// The adapter, relay, writes and keyboard must all use the same clock.
export const liveDemo = () => typeof window !== 'undefined' && window.parent !== window &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches;

// One timeline for live demos, keyboard tests and stills. Keep the console mounted
// when stepping forward so the geometry probe can track the very same cells.
export function Stage({ frame, children }: { frame: number; children: (live: boolean) => ReactNode }) {
  const [last, setLast] = useState(frame);
  const [take, reset] = useState(0);
  if (frame !== last) {
    setLast(frame);
    if (frame < last || !last) reset(take + 1);
  }
  return <div key={take} style={{ inlineSize: 'min(100%, 76rem)' }}>{children(!frame && liveDemo())}</div>;
}

export function useFrame(frame: number, advance: (ms: number) => void, step: (n: number) => void, ticks?: (n: number) => number) {
  const root = useRef<HTMLDivElement>(null);
  const current = useRef(0);
  const latest = useRef(step);
  latest.current = step;
  useEffect(() => {
    const node = root.current!;
    clocks.set(node, () => advance(1000));
    let active = true;
    async function play() {
      while (active && current.current < frame) {
        latest.current(++current.current);
        await tick();
        for (let i = ticks?.(current.current) ?? 0; active && i > 0; i--) { advance(1000); await tick(); }
      }
    }
    void play();
    return () => { active = false; clocks.delete(node); };
  }, [frame, advance]);
  return root;
}

// A running write is deliberately visible, and can be frozen between frame
// captures. Tests release one write at a time, including while Auto is paused.
export function writes(live: boolean) {
  let next: (() => void) | undefined;
  return {
    wait: () => new Promise<void>(resolve => {
      const timer = live ? setTimeout(finish, 800) : undefined;
      function finish() { clearTimeout(timer); next = undefined; resolve(); }
      next = finish;
    }),
    advance: () => next?.(),
  };
}

interface JourneyKeyboard {
  body: ReturnType<typeof within>;
  press(name: string | RegExp): Promise<void>;
  advance(times?: number): Promise<void>;
  enter(node: HTMLElement): Promise<void>;
}
export function keyboard(canvas: HTMLElement): JourneyKeyboard {
  const body = within(document.body);
  const advance = async (times = 1) => {
    // Let people see each step in the Storybook manager. Standalone tests
    // and reduced motion play the same timeline on the virtual clock.
    if (liveDemo())
      return new Promise<void>(resolve => setTimeout(resolve, times * 1000));
    for (let i = 0; i < times; i++) {
      const node = canvas.querySelector('[data-stage]')!;
      clocks.get(node)?.();
      await tick();
    }
  };
  const enter = async (node: HTMLElement) => {
    node.focus();
    await expect(node).toHaveFocus();
    await userEvent.keyboard('{Enter}');
  };
  const press = async (name: string | RegExp) => enter(await body.findByRole('button', { name }, { timeout: 3500 }));
  return { advance, enter, press, body };
}
