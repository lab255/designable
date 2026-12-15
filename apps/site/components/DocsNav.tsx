'use client';

import { usePathname } from 'next/navigation';
import { useRef } from 'react';
import { Icon, Link } from '@able.online/design/react';

export interface DocsNavGroup { name: string; docs: Array<{ slug: string; title: string }> }

/** Every article, always in the same order. On a narrow screen it folds into one line above the article. */
export function DocsNav({ groups }: { groups: DocsNavGroup[] }) {
  const pathname = usePathname();
  const fold = useRef<HTMLDetailsElement>(null);
  const current = groups.flatMap((group) => group.docs).find((doc) => pathname === `/docs/${doc.slug}`);
  const list = (
    <div className="tw-DocsNav-groups">
      {groups.map((group) => (
        <div key={group.name}>
          <p className="tw-DocsNav-title" aria-hidden="true">{group.name}</p>
          <ul aria-label={group.name}>
            {group.docs.map((doc) => (
              <li key={doc.slug}>
                <Link href={`/docs/${doc.slug}`} tone="neutral" className="tw-DocsNav-link" aria-current={doc.slug === current?.slug ? 'page' : undefined} onPress={() => fold.current?.removeAttribute('open')}>{doc.title}</Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
  return (
    <nav aria-label="Documentation" className="tw-DocsNav">
      <div className="tw-DocsNav-wide">{list}</div>
      <details ref={fold} className="tw-DocsNav-fold">
        <summary><span>{current ? current.title : 'All articles'}</span><Icon name="chevron-down" /></summary>
        {list}
      </details>
    </nav>
  );
}
