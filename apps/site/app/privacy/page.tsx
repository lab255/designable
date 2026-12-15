import type { Metadata } from 'next';
import { Text } from '@able.online/design/react';
import { Prose, Section } from '@able.online/design/marketing';
import { Updated } from '@/components/Article';
import { PageHeader } from '@/components/PageHeader';

export const metadata: Metadata = { title: 'Privacy', description: 'What Tarnwell keeps about you, why, and for how long.', alternates: { canonical: '/privacy' } };

export default function Privacy() {
  return (
    <>
      <PageHeader overline="Privacy" title="We measure fridges, not people" />
      <Section padding="none" className="tw-Plain">
        <Prose>
          <Text as="div" role="footnote" tone="secondary"><Updated date="2026-08-03">3 August 2026</Updated></Text>
          <h2 id="site">On this site</h2><p>There are no trackers and no advertising. We store one preference in your browser: how you like the site to look. It never leaves your device.</p>
          <h2 id="demo">When you request a demo</h2><p>We use your name, email and company to arrange it. If we do not end up working together, we delete them after six months.</p>
          <h2 id="customers">When you are a customer</h2><p>We keep the names of the people who answer alerts, because the record needs them. You decide how long records are kept, and you can export or delete them at any time.</p>
        </Prose>
      </Section>
    </>
  );
}
