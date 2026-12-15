import type { ReactNode } from 'react';
import { Section } from '@able.online/design/marketing';
import { DocsNav } from '@/components/DocsNav';
import { groups } from '@/lib/docs';

export default function DocsLayout({ children }: { children: ReactNode }) {
  return (
    <Section width="wide" padding="none" className="tw-Docs">
      <div className="tw-Docs-layout">
        <DocsNav groups={groups.map(({ name, docs }) => ({ name, docs: docs.map(({ slug, title }) => ({ slug, title })) }))} />
        {children}
      </div>
    </Section>
  );
}
