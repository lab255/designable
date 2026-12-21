// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { createAgentStore } from '../index';
import { setup } from './__fixtures__/dispatch';
import { liveDemo } from './__fixtures__/stage';

it('keeps the fifth write pending if the runner stalls for three seconds before Pause', async () => {
  vi.useFakeTimers();
  const sample = setup('auto', liveDemo());
  const store = createAgentStore({ purpose: 'product', tools: sample.tools, adapter: sample.adapter,
    policy: { auto: { scopes: ['orders'] } } });
  store.registry.scopes.set('orders', { read: sample.rows.read });
  try {
    store.setMode('auto');
    void store.send(sample.prompt);
    await vi.advanceTimersByTimeAsync(0);
    for (let i = 0; i < 4; i++) {
      sample.advance(1000);
      await vi.advanceTimersByTimeAsync(0);
    }
    expect(store.call('MP-58160')?.status).toBe('running');
    await vi.advanceTimersByTimeAsync(3000);
    expect(store.call('MP-58160')?.status).toBe('running');
    store.pause();
    sample.advance(1000);
    await vi.advanceTimersByTimeAsync(0);
    expect(store.call('MP-58160')?.status).toBe('done');
    expect(sample.runs()).toBe(5);
  } finally {
    store.stop();
    vi.useRealTimers();
  }
});
