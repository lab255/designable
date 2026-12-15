import { describe, expect, it } from 'vitest';
import { machineNumbers, measure, scale } from './shared';
import { series } from './series';

describe('process values', () => {
  it('preserves controller precision, incomplete drafts and local digits', () => {
    const de = machineNumbers('de-DE');
    expect(de.display('0012.50')).toBe('0012,50');
    expect(de.parse('-0,')).toBe('-0.');
    expect(machineNumbers('en-US').display('1209.00')).toBe('1209.00');
    const ar = machineNumbers('ar-EG');
    expect(ar.display('12.5')).toBe('١٢٫٥');
    expect(ar.parse('١٢٫٥')).toBe('12.5');
  });

  it('never presents a failed channel as live', () => {
    for (const value of [NaN, Infinity, null]) {
      expect(measure(value)).toEqual({ bad: true, display: '—', issue: 'badQuality' });
    }
    expect(measure(45, 'bad').display).toBe('—');
    expect(measure(45, 'stale', [0, 30])).toMatchObject({ display: '45', issue: 'stale' });
  });

  it('compares the raw value before display rounding and includes both boundaries', () => {
    expect(measure(0, 'good', [0, 1]).issue).toBe('');
    expect(measure(1, 'good', [0, 1]).issue).toBe('');
    expect(measure(1.002, 'good', [0, 1], 1)).toMatchObject({ display: '1.0', issue: 'aboveLimit' });
    expect(measure(-0.001, 'good', [0, 1]).issue).toBe('belowLimit');
  });

  it('clips only the geometry of out-of-scale values', () => {
    const fraction = scale(-20, 20);
    expect([-30, -20, 0, 20, 30].map(fraction)).toEqual([0, 0, 0.5, 1, 1]);
    expect(measure(30, 'good', [-20, 20]).display).toBe('30');
  });
});

describe('time series', () => {
  it('preserves elapsed time and breaks the trace across missing readings', () => {
    const data = series([[0, 1], [100, 2], [250, null], [900, 3], [1000, 4]]);
    expect(data?.points.map(p => p?.x)).toEqual([0, 10, undefined, 90, 100]);
    expect(data?.path.match(/[ML]/g)).toEqual(['M', 'L', 'M', 'L']);
    expect(data?.count).toBe(4);
    expect(data?.gaps).toEqual([{ from: 10, to: 90 }]);
    expect(series([[0, 1], [1, null], [2, null]])?.gaps).toEqual([{ from: 0, to: 100 }]);
  });

  it('handles absent, single and flat series', () => {
    expect(series([])).toBeNull();
    expect(series([[1, null], [2, NaN]])).toBeNull();
    expect(series([[1, 0]])?.points[0]).toMatchObject({ x: 50, y: 50 });
    expect(series([[0, -2], [1, -2]])?.path).not.toMatch(/NaN|Infinity/);
  });

  it('includes both limits on the scale without reporting them as actual extrema', () => {
    const data = series([[0, 9], [1, 11]], [5, 15])!;
    expect(data.ticks).toEqual([17.5, 15, 12.5, 10, 7.5, 5, 2.5]);
    expect(data.min).toBeLessThan(5);
    expect(data.max).toBeGreaterThan(15);
    expect([data.low, data.high]).toEqual([9, 11]);
  });
});
