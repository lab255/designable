/**
 * Story fixtures: two invented brands, used by every marketing story so the
 * sections are judged with real copy. Not part of the package's API.
 */
import type { ReactNode } from 'react';
import type { ComparisonGroup, ComparisonPlan, FooterGroup, PricingPlan, SiteNavItem } from '../index';

/** A full-width frame for a section story: stretches in the single view and in a cell of the six-kit matrix. */
export function Stage({ children }: { children: ReactNode }) {
  return <div style={{ inlineSize: '100%', alignSelf: 'start', justifySelf: 'stretch', minInlineSize: 0 }}>{children}</div>;
}

/** Room to scroll, for stories about what happens when you do. */
export function Spacer({ children, size = '70vh' }: { children?: ReactNode; size?: string }) {
  return (
    <div style={{ minBlockSize: size, display: 'grid', placeItems: 'center', padding: 'var(--able-space-xl)', textAlign: 'center', color: 'var(--able-color-secondary-label)', font: 'var(--able-text-callout)' }}>
      {children}
    </div>
  );
}

const mark = { inlineSize: '1.125em', blockSize: '1.125em', flex: 'none' } as const;

/** Meridian: motion control for machine builders. The technical brand. */
export function MeridianMark() {
  return (
    <>
      <svg viewBox="0 0 18 18" style={mark} aria-hidden="true" focusable="false">
        <path d="M1 17V1h3.4L9 9.4 13.6 1H17v16h-3.2V7.2L9 15.6 4.2 7.2V17H1z" fill="currentColor" />
      </svg>
      Meridian
    </>
  );
}

/** Tandem: a shared calendar for households. The friendly brand. */
export function TandemMark() {
  return (
    <>
      <svg viewBox="0 0 18 18" style={mark} aria-hidden="true" focusable="false">
        <circle cx="6.5" cy="9" r="5.5" fill="currentColor" opacity="0.55" />
        <circle cx="11.5" cy="9" r="5.5" fill="currentColor" />
      </svg>
      Tandem
    </>
  );
}

export const meridian = {
  nav: [
    { label: 'Platform', href: '#platform', current: true },
    { label: 'Drives', href: '#drives' },
    { label: 'Docs', href: '#docs' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'Changelog', href: '#changelog' },
  ] satisfies SiteNavItem[],
  plans: [
    {
      id: 'bench',
      name: 'Bench',
      description: 'For a single machine on the bench or in the lab.',
      price: { monthly: 0, yearly: 0 },
      unit: 'per axis / month',
      features: ['Up to 4 axes', '1 kHz control loop', 'Trajectory planner', 'Community support'],
      action: { label: 'Start building', href: '#bench' },
    },
    {
      id: 'line',
      name: 'Line',
      description: 'For machines in production that cannot stop.',
      price: { monthly: 18, yearly: 15 },
      unit: 'per axis / month',
      featuresLabel: 'Everything in Bench, and',
      features: ['Unlimited axes', '8 kHz control loop', 'Signed over-the-air updates', 'Fleet telemetry, 13 months', 'Support within one business day'],
      action: { label: 'Start a 30-day trial', href: '#line' },
      featured: true,
      badge: 'Most teams',
    },
    {
      id: 'plant',
      name: 'Plant',
      description: 'For regulated sites and fleets of a thousand machines or more.',
      price: 'Custom',
      unit: 'annual agreement',
      featuresLabel: 'Everything in Line, and',
      features: ['On-premises control plane', 'IEC 61508 evidence pack', 'Single sign-on and audit log', 'A named field engineer'],
      action: { label: 'Talk to an engineer', href: '#plant' },
    },
  ] satisfies PricingPlan[],
  compare: {
    plans: [
      { id: 'bench', name: 'Bench', price: { monthly: 0, yearly: 0 }, unit: 'per axis', action: { label: 'Start building', href: '#bench' } },
      { id: 'line', name: 'Line', price: { monthly: 18, yearly: 15 }, unit: 'per axis', action: { label: 'Start a trial', href: '#line' }, featured: true, badge: 'Most teams' },
      { id: 'plant', name: 'Plant', price: 'Custom', unit: 'annual agreement', action: { label: 'Talk to us', href: '#plant' } },
    ] satisfies ComparisonPlan[],
    groups: [
      {
        title: 'Motion',
        rows: [
          { feature: 'Axes', values: { bench: 'Up to 4', line: 'Unlimited', plant: 'Unlimited' } },
          { feature: 'Control loop', values: { bench: '1 kHz', line: '8 kHz', plant: '8 kHz' } },
          { feature: 'Trajectory planner', description: 'Jerk-limited, with 512 segments of look-ahead', values: { bench: true, line: true, plant: true } },
          { feature: 'Coordinated robots', values: { bench: false, line: true, plant: true } },
        ],
      },
      {
        title: 'Fleet',
        rows: [
          { feature: 'Signed updates over the air', values: { bench: false, line: true, plant: true } },
          { feature: 'Telemetry history', values: { bench: '7 days', line: '13 months', plant: 'As long as you need' } },
          { feature: 'Control plane on your premises', values: { bench: false, line: false, plant: true } },
        ],
      },
      {
        title: 'Support',
        rows: [
          { feature: 'Response time', values: { bench: 'Community', line: 'One business day', plant: 'One hour' } },
          { feature: 'IEC 61508 evidence pack', values: { bench: false, line: false, plant: true } },
          { feature: 'Single sign-on and audit log', values: { bench: false, line: false, plant: true } },
        ],
      },
    ] satisfies ComparisonGroup[],
  },
  footer: [
    { title: 'Platform', links: [{ label: 'Motion runtime', href: '#runtime' }, { label: 'Planner', href: '#planner' }, { label: 'Fleet', href: '#fleet' }, { label: 'Safety', href: '#safety' }] },
    { title: 'Developers', links: [{ label: 'Documentation', href: '#docs' }, { label: 'API reference', href: '#api' }, { label: 'Changelog', href: '#changelog' }, { label: 'Status', href: '#status' }] },
    { title: 'Company', links: [{ label: 'About', href: '#about' }, { label: 'Careers', href: '#careers' }, { label: 'Contact', href: '#contact' }] },
  ] satisfies FooterGroup[],
};

export const tandem = {
  nav: [
    { label: 'How it works', href: '#how', current: true },
    { label: 'Families', href: '#families' },
    { label: 'Pricing', href: '#pricing' },
    { label: 'Help', href: '#help' },
  ] satisfies SiteNavItem[],
  plans: [
    {
      id: 'home',
      name: 'Home',
      description: 'One household, everything you need to stay in step.',
      price: { monthly: 0, yearly: 0 },
      unit: 'free, for good',
      features: ['Up to 5 people', 'Shared calendar and lists', 'Reminders that reach everyone'],
      action: { label: 'Get Tandem', href: '#home' },
    },
    {
      id: 'together',
      name: 'Together',
      description: 'For two homes, grandparents, carers and everyone who helps.',
      price: { monthly: 6, yearly: 5 },
      unit: 'per household / month',
      featuresLabel: 'Everything in Home, and',
      features: ['Unlimited people', 'Two homes, one week view', 'School and club calendars', 'Handover notes'],
      action: { label: 'Try it free for a month', href: '#together' },
      featured: true,
      badge: 'Most loved',
    },
  ] satisfies PricingPlan[],
  compare: {
    plans: [
      { id: 'home', name: 'Home', price: 'Free', action: { label: 'Get Tandem', href: '#home' } },
      { id: 'together', name: 'Together', price: { monthly: 6, yearly: 5 }, unit: 'a month', action: { label: 'Try it free', href: '#together' }, featured: true },
    ] satisfies ComparisonPlan[],
    groups: [
      {
        title: 'People and homes',
        rows: [
          { feature: 'People', values: { home: 'Up to 5', together: 'As many as you like' } },
          { feature: 'Homes in one week view', values: { home: '1', together: '2' } },
          { feature: 'Handover notes', description: 'What was packed, what was said, what is left to do', values: { home: false, together: true } },
        ],
      },
      {
        title: 'Calendars',
        rows: [
          { feature: 'Google, Apple and Outlook', values: { home: true, together: true } },
          { feature: 'School and club calendars', values: { home: false, together: true } },
          { feature: 'Reminders by text', values: { home: true, together: true } },
        ],
      },
    ] satisfies ComparisonGroup[],
  },
  footer: [
    { title: 'Tandem', links: [{ label: 'How it works', href: '#how' }, { label: 'Pricing', href: '#pricing' }, { label: 'What is new', href: '#new' }] },
    { title: 'Help', links: [{ label: 'Getting started', href: '#start' }, { label: 'Contact us', href: '#contact' }, { label: 'Privacy', href: '#privacy' }] },
  ] satisfies FooterGroup[],
};
