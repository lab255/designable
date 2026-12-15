import type { Metadata } from 'next';
import { Heading, Link, Text } from '@able.online/design/react';
import { Article } from '@able.online/design/marketing';
import { groups } from '@/lib/docs';

export const metadata: Metadata = { title: 'Docs', description: 'Place a tag, set up alerts, read your records and build on the API.', alternates: { canonical: '/docs' } };

export default function Docs() {
  return (
    <Article title="Documentation" lead="Short articles, written for whoever is standing at the fridge." className="tw-Docs-index">
      <div className="tw-Docs-groups">
      {groups.map((group) => (
        <section key={group.name} aria-labelledby={`group-${group.docs[0]!.slug}`}>
          <Heading level={2} role="headline" id={`group-${group.docs[0]!.slug}`}>{group.name}</Heading>
          <ul className="tw-DocList">
            {group.docs.map((doc) => (
              <li key={doc.slug}>
                <Link href={`/docs/${doc.slug}`}>{doc.title}</Link>
                <Text as="p" tone="secondary">{doc.summary}</Text>
              </li>
            ))}
          </ul>
        </section>
      ))}
      </div>
    </Article>
  );
}
