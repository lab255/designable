import type { Metadata } from 'next';
import { ButtonLink, Link } from '@able.online/design/react';
import { Section, SectionHeader } from '@able.online/design/marketing';
import { Tag } from '@/components/art/Tag';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <Section className="tw-NotFound">
      <div className="tw-NotFound-layout">
        <SectionHeader
          level={1}
          size="display2"
          overline="404"
          title="Nothing on this shelf"
          lead="The page has moved, or it was never here. The address may have a typing mistake in it."
          actions={<><ButtonLink href="/" variant="solid" size="large">Go to the home page</ButtonLink><Link href="/docs">Browse the docs</Link></>}
        />
        <Tag reading="--" />
      </div>
    </Section>
  );
}
