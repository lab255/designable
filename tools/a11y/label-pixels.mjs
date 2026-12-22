// A sparse pattern can miss every stroke of a short label. Repeat the pair
// with the mask open, keeping the actual fills and washes above the ink.
export async function measureLabels(page, textured, save) {
  const capture = async () => (await page.screenshot({ animations: 'disabled' })).toString('base64');
  async function measure(pass) {
    const ink = await capture();
    const hidden = await page.addStyleTag({
      content:
        '[data-ink]{forced-color-adjust:none!important;-webkit-text-fill-color:transparent!important;text-decoration-color:transparent!important}',
    });
    let backing;
    try {
      backing = await capture();
    } finally {
      await hidden.evaluate(el => el.remove());
    }
    save?.(pass, { ink, backing });
    return page.evaluate(labelPixels, [ink, backing]);
  }

  const drawn = await measure('drawn');
  if (!textured) return drawn;
  const style = await page.addStyleTag({
    content: '[data-able-paint][data-able-texture]::before { mask-image: none !important }',
  });
  try {
    const open = await measure('open');
    if (drawn.length !== open.length) throw Error('Label count changed with the mask open');
    return drawn.map((row, i) => {
      const other = open[i];
      // Zero samples must fail even if the other pass measures exactly 1.
      const useOpen = !other.samples || other.ratio < row.ratio;
      return { ...(useOpen ? other : row), pass: useOpen ? 'open' : 'drawn',
        drawnRatio: row.ratio, openRatio: other.ratio };
    });
  } finally {
    await style.evaluate(el => el.remove());
  }
}

// Runs inside Chromium on paired screenshots with and without label ink.
export async function labelPixels([ink, backing]) {
  const canvas = document.createElement('canvas');
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  async function decode(png) {
    const img = new Image();
    img.src = 'data:image/png;base64,' + png;
    await img.decode();
    ctx.drawImage(img, 0, 0);
    return ctx.getImageData(0, 0, innerWidth, innerHeight).data;
  }
  const actual = await decode(ink),
    plain = await decode(backing);
  const lum = (rgb) =>
    rgb.reduce((sum, v, i) => {
      const n = v / 255;
      return (
        sum +
        [0.2126, 0.7152, 0.0722][i] * (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
      );
    }, 0);
  return [...document.querySelectorAll('[data-test]')].map((b) => {
    const label = b.querySelector('[data-ink]');
    const r = label.getBoundingClientRect();
    if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight)
      throw Error('Clipped fixture');
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = getComputedStyle(label).color;
    ctx.fillRect(0, 0, 1, 1);
    const rgba = [...ctx.getImageData(0, 0, 1, 1).data];
    const alpha = rgba.pop() / 255;
    let min = Infinity,
      background,
      foreground,
      samples = 0,
      closestInkDelta = Infinity;
    for (let y = Math.floor(r.top); y < Math.ceil(r.bottom); y++)
      for (let x = Math.floor(r.left); x < Math.ceil(r.right); x++) {
        const i = (y * innerWidth + x) * 4;
        const bg = [...plain.slice(i, i + 3)];
        const diff = Math.max(...bg.map((v, j) => Math.abs(v - actual[i + j])));
        if (diff < 3) continue;
        samples++;
        const fg = rgba.map((n, j) => Math.round(n * alpha + bg[j] * (1 - alpha)));
        // Verify a solid stroke actually reached the specified ink colour.
        closestInkDelta = Math.min(
          closestInkDelta,
          Math.max(...fg.map((v, j) => Math.abs(v - actual[i + j]))),
        );
        const a = lum(fg),
          c = lum(bg);
        const ratio = (Math.max(a, c) + 0.05) / (Math.min(a, c) + 0.05);
        if (ratio < min) {
          min = ratio;
          background = bg;
          foreground = fg;
        }
      }
    const { variant, tone, test: state } = b.dataset;
    const component =
      b.dataset.component || (state.includes('selected') ? 'ToggleButton' : 'Button');
    const supported =
      component !== 'ToggleButton' ||
      (tone === 'neutral' && ['outline', 'ghost'].includes(variant));
    return {
      component,
      variant,
      tone,
      state,
      supported,
      samples,
      closestInkDelta,
      background,
      foreground,
      ratio: samples ? min : 1,
    };
  });
}

export function failsLabel(row) {
  return row.supported && !row.state.includes('disabled') && row.ratio < 4.5;
}
