import type { Metadata } from 'next';
import { Section, SectionHeader } from '@able.online/design/marketing';
import { DemoForm } from './DemoForm';

export const metadata: Metadata = { title: 'Request a demo', description: 'Three tags, one week, in your worst fridge. Tell us where to bring them.', alternates: { canonical: '/contact' } };

const steps = [
  ['We write back', 'Within one working day, from a person who has stood in a cold room.'],
  ['We bring three tags', 'Or post them, if you would rather not have a visitor.'],
  ['You watch for a week', 'Then we look at the readings together. Keep the tags or send them back.'],
];

export default function Contact() {
  return (
    <Section className="tw-Contact">
      <div className="tw-Contact-layout">
        <div className="tw-Contact-about">
          <SectionHeader level={1} size="display2" overline="Request a demo" title="Bring us your worst fridge" lead="Tell us a little about what you keep cold, and we will do the rest." />
          <ol className="tw-Next" aria-label="What happens next">
            {steps.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}
          </ol>
        </div>
        <DemoForm />
      </div>
    </Section>
  );
}
