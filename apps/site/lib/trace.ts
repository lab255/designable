/** The demonstration trace: one vaccine fridge over eight hours, in °C. Deterministic, so server and client agree. */
const LOW = 1;
const HIGH = 9;

/** A fridge breathing: the compressor cycles, a door opens now and then, and near the end one is left ajar. */
export function fridge(t: number): number {
  const cycle = 4.3 + 0.42 * Math.sin(t * 46) + 0.14 * Math.sin(t * 113 + 1);
  const door = (at: number, height: number) => (t < at ? 0 : height * Math.exp(-(t - at) * 34) * Math.min(1, (t - at) * 90));
  const ajar = t < 0.84 ? 0 : 2.55 * (1 - Math.exp(-(t - 0.84) * 11));
  return cycle * (t < 0.84 ? 1 : 1 - (t - 0.84) * 0.7) + door(0.18, 1.5) + door(0.47, 1.1) + ajar;
}

const y = (value: number, height: number) => ((HIGH - value) / (HIGH - LOW)) * height;

/** Where a temperature sits, as a share of the plot's height from the top. */
export const share = (value: number) => y(value, 100);

export function tracePath(width: number, height: number, until = 1, steps = 420): string {
  let d = '';
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    d += `${i ? 'L' : 'M'}${(t * until * width).toFixed(1)} ${y(fridge(t), height).toFixed(1)}`;
  }
  return d;
}

export const now = Math.round(fridge(1) * 10) / 10;
