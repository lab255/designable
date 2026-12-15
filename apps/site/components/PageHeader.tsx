import type { ReactNode } from 'react';
import { Section, SectionHeader } from '@able.online/design/marketing';

/** The opening of every page that is not a landing page: what it is, in one line. */
export function PageHeader({ overline, title, lead, align }: { overline?: ReactNode; title: ReactNode; lead?: ReactNode; align?: 'start' | 'center' }) {
  return (
    <Section className="tw-PageHeader">
      <SectionHeader level={1} size="display2" overline={overline} title={title} lead={lead} align={align} />
    </Section>
  );
}
