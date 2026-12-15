import { ImageResponse } from 'next/og';
import { buildTokens } from '@able.online/design';
import { kits } from '@/lib/kits';

export const alt = 'Tarnwell: know before it spoils';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** The image renderer knows no custom properties, so it takes the light half of each token. */
const token = (name: string) => buildTokens(kits.friendly).vars[`--able-color-${name}`]!.replace(/^light-dark\((#\w+),.*$/, '$1');

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 80, background: token('window-background'), color: token('label') }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 40 }}>
          <svg width="44" height="44" viewBox="0 0 18 18"><path d="M1 2.5h16v2.4H1zM1 7.4h16a8 8 0 0 1-16 0z" fill={token('accent')} /></svg>
          Tarnwell
        </div>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 128, letterSpacing: -5, lineHeight: 1 }}>Know before</div>
          <div style={{ fontSize: 128, letterSpacing: -5, lineHeight: 1.05 }}>it spoils.</div>
        </div>
        <div style={{ fontSize: 34, color: token('secondary-label') }}>Cold storage that reports for itself.</div>
      </div>
    ),
    size,
  );
}
