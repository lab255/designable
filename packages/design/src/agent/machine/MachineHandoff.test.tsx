// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { AgentProvider } from '../core/AgentProvider';
import { createAgentStore } from '../core/store';
import type { AgentCallRecord } from '../core/types';
import { MachineHandoff } from './MachineHandoff';

afterEach(cleanup);

it('checks the target on a new plant revision and ignores unrelated renders', () => {
  const store = createAgentStore({ purpose: 'machine' });
  const refresh = vi.spyOn(store, 'refresh');
  const call: AgentCallRecord = {
    id: 'temp', sessionId: 'operator', turnId: '1', startedAt: 0, tool: 'setpoint', risk: 'physical',
    executes: 'app', source: { kind: 'app' }, status: 'handoff',
    changes: [{ id: '1', target: 'line/zone', label: 'Setpoint', before: { value: 215 }, after: { value: 205 } }],
  };
  let update: (tick: number) => void;
  function Plant() {
    const [tick, setTick] = useState(0);
    update = setTick;
    return <MachineHandoff call={call} plantRevision={Math.floor(tick / 2)} />;
  }
  render(<AgentProvider store={store}><Plant /></AgentProvider>);
  expect(refresh).toHaveBeenCalledWith('line/zone');
  refresh.mockClear();
  act(() => update(1));
  expect(refresh).not.toHaveBeenCalled();
  act(() => update(2));
  expect(refresh).toHaveBeenCalledWith('line/zone');
});
