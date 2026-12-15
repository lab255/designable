/**
 * Invented customers for the stories, each with a mark and lettering of its
 * own: a row of real logos never shares a typeface, and neither should this.
 */
import type { CSSProperties, ReactNode } from 'react';
import { Wordmark } from '../logo-cloud/LogoCloud';

const draw = (children: ReactNode) => <svg viewBox="0 0 24 24" fill="currentColor" focusable="false">{children}</svg>;

const caps: CSSProperties = { fontSize: '0.86em', fontWeight: 700, letterSpacing: '0.16em', textTransform: 'uppercase' };
const serif: CSSProperties = { fontFamily: 'Georgia, "Times New Roman", serif', fontSize: '1.14em', fontWeight: 400, letterSpacing: '-0.01em' };
const heavy: CSSProperties = { fontSize: '1.08em', fontWeight: 800, letterSpacing: '-0.045em' };
const light: CSSProperties = { fontSize: '1.1em', fontWeight: 350, letterSpacing: '0.01em' };
const mono: CSSProperties = { fontFamily: 'var(--able-font-mono)', fontSize: '0.96em', fontWeight: 500, letterSpacing: '-0.03em' };
const round: CSSProperties = { fontFamily: 'ui-rounded, "Arial Rounded MT Bold", var(--able-font-display)', fontSize: '1.06em', fontWeight: 700, letterSpacing: '-0.01em' };

type Logo = readonly [name: string, mark: ReactNode, style: CSSProperties];

const set = (logos: readonly Logo[]) => logos.map(([name, mark, style]) => <Wordmark key={name} mark={draw(mark)} style={style}>{name}</Wordmark>);

/** Two posts and the beam between them. */
const haldenMark = <path d="M3 2h5.5v8L15.5 7V2H21v20h-5.5v-8l-7 3v5H3z" />;

export function HaldenLogo() {
  return <Wordmark mark={draw(haldenMark)} style={caps}>Halden</Wordmark>;
}

export const meridianLogos = set([
  ['Halden', haldenMark, caps],
  ['Norrvik', <path key="m" d="M1 21 6.5 9H11L5.5 21zM7.5 21 15 4h4.5L12 21zM14 21l4.4-10h4.5L18.5 21z" />, heavy],
  ['Ostra Robotics', <path key="m" d="M11 2v5.1a5 5 0 1 0 5.9 5.9H22A10 10 0 1 1 11 2zM14 2h8v8h-8z" />, light],
  ['Kepler Works', <><circle key="p" cx="12" cy="12" r="4.4" /><ellipse key="o" cx="12" cy="12" rx="11" ry="4.6" transform="rotate(-32 12 12)" fill="none" stroke="currentColor" strokeWidth="1.8" /></>, mono],
  ['Fjord', <path key="m" d="M1 15 8.2 3l4.4 7.2L15 7l8 8zM1 17.5h22V20H1z" />, serif],
  ['Tessel', <><path key="t" d="M12 1.5 21.5 7 12 12.5 2.5 7z" /><path key="l" d="M1.5 8.8 11 14.3V23l-9.5-5.5z" opacity="0.7" /><path key="r" d="M22.5 8.8 13 14.300V23l9.5-5.500z" opacity="0.45" /></>, { ...caps, fontWeight: 500 }],
]);

export const tandemLogos = set([
  ['Hearth', <path key="m" d="M2 22V12a10 10 0 0 1 20 0v10h-5.500c1-5-1.5-7-4.5-11-3 4-5.5 6-4.5 11z" />, round],
  ['Little Oak', <path key="m" d="M11 1.500h2V5c5 .3 8 2.6 8.5 6h-19C3 7.6 6 5.3 11 5zM4 12.800h16c-.4 4.6-3.4 8-8 10.2-4.6-2.2-7.6-5.6-8-10.200z" />, serif],
  ['Sundial', <><path key="s" d="M5 18a7 7 0 0 1 14 0z" /><path key="r" d="M12 3v4M3.5 8.500l2.7 2.700M20.5 8.500l-2.7 2.700M1 21h22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>, { ...caps, fontWeight: 600 }],
  ['Paper Boat', <><path key="h" d="M1 14h22l-4.5 7h-13z" /><path key="a" d="M11.2 2v10.500H4z" /><path key="b" d="M12.8 2v10.500H20z" opacity="0.55" /></>, light],
  ['Marigold', <>{[0, 45, 90, 135, 180, 225, 270, 315].map((turn) => <ellipse key={turn} cx="12" cy="5.6" rx="2.7" ry="4.6" transform={`rotate(${turn} 12 12)`} />)}</>, { ...serif, fontStyle: 'italic' }],
  ['Kindred', <><path key="a" d="M11.3 21.5 2.8 13a6 6 0 0 1 8.5-8.500z" /><path key="b" d="M12.7 21.5 21.2 13a6 6 0 0 0-8.5-8.500z" opacity="0.55" /></>, heavy],
]);
