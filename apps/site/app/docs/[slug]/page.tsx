import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { Breadcrumb, Breadcrumbs, Link } from '@able.online/design/react';
import { Article, Contents, PrevNext, Prose, ProseHeading } from '@able.online/design/marketing';
import { Updated } from '@/components/Article';
import { docs } from '@/lib/docs';

interface Props { params: Promise<{ slug: string }> }

export const dynamicParams = false;
export const generateStaticParams = () => docs.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const doc = docs.find((item) => item.slug === slug);
  return { title: doc && `${doc.title} · Docs`, description: doc?.summary, alternates: { canonical: `/docs/${slug}` }, openGraph: { type: 'article', modifiedTime: doc?.updated[0] } };
}

const step = (doc: (typeof docs)[number] | undefined) => doc && { href: `/docs/${doc.slug}`, title: doc.title };

export default async function DocPage({ params }: Props) {
  const { slug } = await params;
  const at = docs.findIndex((item) => item.slug === slug);
  const doc = docs[at];
  if (!doc) notFound();
  return (
    <Article
      overline={
        <Breadcrumbs>
          <Breadcrumb><Link href="/docs">Docs</Link></Breadcrumb>
          <Breadcrumb><Link>{doc.title}</Link></Breadcrumb>
        </Breadcrumbs>
      }
      title={doc.title}
      lead={doc.summary}
      meta={<Updated date={doc.updated[0]}>{doc.updated[1]}</Updated>}
      contents={<Contents items={doc.sections.map(({ id, title }) => ({ id, label: title }))} />}
      footer={<PrevNext label="Previous and next article" previous={step(docs[at - 1])} next={step(docs[at + 1])} />}
    >
      <Prose>
        {doc.sections.map((section) => (
          <Fragment key={section.id}>
            <ProseHeading id={section.id}>{section.title}</ProseHeading>
            {section.body}
          </Fragment>
        ))}
      </Prose>
    </Article>
  );
}
