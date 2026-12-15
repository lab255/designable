import type { Metadata } from 'next';
import { Link } from '@able.online/design/react';
import { ChangelogEntry, Prose, Section, type ChangelogEntryProps } from '@able.online/design/marketing';
import { PageHeader } from '@/components/PageHeader';

export const metadata: Metadata = { title: 'Changelog', description: 'What has changed in Tarnwell, newest first.', alternates: { canonical: '/changelog' } };

const releases: ChangelogEntryProps[] = [
  {
    id: 'early-warning', date: '2026-12-02', title: 'A warning with time left on it',
    children: <p>Alerts now say how long you have. Tarnwell follows the slope of a reading and speaks up when it is on course to cross a limit within the hour. In testing across 2,100 units, the median warning came 38 minutes before the limit. <Link href="/docs/alerts">Read how it decides</Link>.</p>,
    changes: [
      { kind: 'added', description: 'Early warning, on for every Store and Estate site.' },
      { kind: 'changed', description: 'The notification leads with the time left, then the temperature.' },
    ],
  },
  {
    id: 'explanations', date: '2026-11-11', title: 'Explain an excursion from the notification',
    children: <p>Press and hold the alert and write what happened. You no longer need to open the app with a tray in one hand.</p>,
    changes: [
      { kind: 'added', description: 'The three reasons you use most are offered first.' },
      { kind: 'changed', description: 'An explanation appears in the record at once.' },
    ],
  },
  {
    id: 'received-times', date: '2026-10-29', title: 'Held readings show when they arrived',
    children: <p>Readings kept on a tag during an outage were sorted correctly but shown as if they had arrived on time. Records made since 1 July have been reissued. No temperature changed.</p>,
    changes: [
      { kind: 'fixed', description: 'Held readings carry both times, in the app and the export.' },
      { kind: 'added', description: <>The API returns <code>received</code> beside <code>at</code>.</> },
    ],
  },
  {
    id: 'vans', date: '2026-09-15', title: 'Vans',
    children: <p>A tag in a van now draws its route with the temperature along it, and the person receiving the delivery can open the journey from a link. No account is needed at their end.</p>,
    changes: [{ kind: 'added', description: 'Journeys, for any tag marked as travelling.' }],
  },
];

export default function Changelog() {
  return (
    <>
      <PageHeader overline="Changelog" title="What is new" lead="Changes to the tag, the app and the API. We write them down when you would notice." />
      <Section padding="none" className="tw-Log">
        {releases.map(({ children, ...release }) => (
          <ChangelogEntry key={release.id} {...release}><Prose>{children}</Prose></ChangelogEntry>
        ))}
      </Section>
    </>
  );
}
