import type { Metadata } from 'next';
import { ButtonLink, Link } from '@able.online/design/react';
import { FAQ, FAQItem } from '@able.online/design/marketing';
import { ClosingCTA } from '@/components/ClosingCTA';
import { PageHeader } from '@/components/PageHeader';
import { Plans } from '@/components/Plans';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Free for three tags. From £5 a tag each month after that, with calls, signed records and calibration included.',
  alternates: { canonical: '/pricing' },
};

export default function Pricing() {
  return (
    <>
      <PageHeader overline="Pricing" title="Less than one lost shelf" lead="You pay for the tags you run. Alerts, records and everyone on your team are part of the price." />
      <h2 id="plans" className="able-visually-hidden">Plans</h2>
      <Plans />
      <FAQ tone="muted" index="02" overline="Questions" title="Before you ask" lead={<>Something else? <Link href="/contact">Write to us</Link> and a person will answer.</>}>
        <FAQItem id="count" question="How many tags do I need?">One for each fridge or freezer. A walk-in room needs one for every bay and one by the door. If you are not sure, tell us what you have and we will count with you.</FAQItem>
        <FAQItem id="network" question="Do I need Wi-Fi?">No. Each tag has its own mobile connection, and it is included in the price on every plan.</FAQItem>
        <FAQItem id="stop" question="What happens to my records if I leave?">You keep them. Export everything as PDF and CSV at any time. We hold a copy for 90 days after you leave, then delete it.</FAQItem>
        <FAQItem id="inspector" question="Will an inspector accept the record?">The record lists every reading, the sensor’s certificate and who answered each alert, which is what most food and medicines inspections ask to see. Show yours a sample before you switch; we will send you one.</FAQItem>
        <FAQItem id="change" question="Can I change plan halfway through a year?">Yes. Moving up takes effect at once and you pay the difference. Moving down takes effect at your next renewal.</FAQItem>
      </FAQ>
      <ClosingCTA
        title="Start with three"
        lead="Put them in the units you worry about. You will know in a week."
        actions={<ButtonLink href="/contact" variant="solid" size="large">Request a demo</ButtonLink>}
      />
    </>
  );
}
