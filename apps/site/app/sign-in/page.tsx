import type { Metadata } from 'next';
import { Surface } from '@able.online/design/react';
import { Section } from '@able.online/design/marketing';
import { SignIn } from './SignIn';

export const metadata: Metadata = { title: 'Sign in', description: 'Sign in to Tarnwell with a link sent to your email.', alternates: { canonical: '/sign-in' }, robots: { index: false } };

export default function Page() {
  return (
    <Section className="tw-SignIn">
      <Surface variant="raised" padding="xl" className="tw-SignIn-card"><SignIn /></Surface>
    </Section>
  );
}
