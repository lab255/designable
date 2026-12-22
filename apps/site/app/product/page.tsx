import type { Metadata } from 'next';
import { ButtonLink, Heading, Icon, Text } from '@able.online/design/react';
import { Feature, FeatureGrid, FeatureStory, Hero, MediaFrame, ScrollZoom, Section, SectionHeader, StoryChapter, Tilt } from '@able.online/design/marketing';
import { ClosingCTA } from '@/components/ClosingCTA';
import { Exploded } from '@/components/art/Exploded';
import { Ladder, Route } from '@/components/art/Scenes';
import { Tag } from '@/components/art/Tag';
import { Watch } from '@/components/art/Watch';

export const metadata: Metadata = {
  title: 'Product',
  description: 'The Tarnwell tag and the app behind it: what is inside, what it measures and how it decides to wake you.',
  alternates: { canonical: '/product' },
};

const arrow = <Icon name="arrow-right" data-flip="" />;

const specification: Array<[group: string, rows: Array<[name: string, value: string]>]> = [
  ['Measurement', [['Range', '−30 to +40 °C'], ['Accuracy', '± 0.2 °C, certified at three points'], ['Interval', 'Every 5 minutes; every 30 seconds while a unit is warming'], ['Also measures', 'Door open or shut, relative humidity']]],
  ['Radio and memory', [['Reach', 'Through a steel cold-room door'], ['Connection', 'Built-in mobile network; no Wi-Fi needed'], ['Memory', '90 days of readings']]],
  ['Body', [['Size', '62 × 62 × 14 mm'], ['Weight', '58 g with cell'], ['Protection', 'IP67, food-safe gasket'], ['Battery', 'One CR2477, five years']]],
];

export default function Product() {
  return (
    <>
      <Hero
        layout="split"
        overline="The Tarnwell tag"
        title={['One small thing', 'on the shelf.']}
        lead="It reads the temperature every five minutes for five years. You will forget it is there, which is the point."
        actions={
          <>
            <ButtonLink href="/contact" variant="solid" size="large">Request a demo</ButtonLink>
            <ButtonLink href="/pricing" variant="ghost" size="large" iconEnd={arrow}>See pricing</ButtonLink>
          </>
        }
        note="From £39 a tag. Free to run for up to three."
        media={<Tilt className="tw-ProductShot"><Tag dimensions /></Tilt>}
      />

      <Section tone="muted" aria-labelledby="inside">
        <SectionHeader titleId="inside" index="01" overline="Inside" title="Five parts, all of them replaceable" lead="Nothing is glued. If something fails in year six, you change the part and keep the tag." />
        <Exploded />
      </Section>

      <Section aria-labelledby="app" className="tw-Showcase">
        <SectionHeader titleId="app" align="center" index="02" overline="The app" title="The whole estate, at a glance" lead="Every unit has one line. The one that needs you stands out." />
        <ScrollZoom timeline="view" from={0.86}>
          <MediaFrame chrome="window" title="Harbour Street" ratio="16 / 9.4" elevation="floating" label="The Tarnwell app: a list of units beside the temperature of one that is warming">
            <Watch />
          </MediaFrame>
        </ScrollZoom>
      </Section>

      <FeatureStory index="03" overline="When it matters" title="From drift to done">
        <StoryChapter
          overline="Tell"
          title="The right person, in the right order"
          points={['A notification first, then a phone call', 'Holidays and shifts are taken into account', 'Anyone can take it with one press']}
          action={<ButtonLink href="/docs/alerts" variant="link" iconEnd={arrow}>How alerts decide</ButtonLink>}
          media={<MediaFrame ratio="4 / 3" label="The order of people told: Priya at once, Sam after ten minutes, then whoever is on call"><Ladder /></MediaFrame>}
        >
          One person is told at a time, so there is never a group chat wondering who is dealing with it.
        </StoryChapter>
        <StoryChapter
          overline="Follow"
          title="From the cold room to the kerb"
          points={['Tags ride along with the stock', 'One record for the whole journey', 'A link for the person receiving it']}
          action={<ButtonLink href="/docs/records" variant="link" iconEnd={arrow}>What is in a record</ButtonLink>}
          media={<MediaFrame ratio="4 / 3" label="A delivery route with a temperature at each stop"><Route /></MediaFrame>}
        >
          Put a tag in the box and the temperature travels with it. Whoever signs for it can see where it has been.
        </StoryChapter>
      </FeatureStory>

      <FeatureGrid tone="muted" index="04" overline="Looked after" title="The parts you should not have to think about">
        <Feature icon="shield" title="Certified every year">A freshly calibrated tag arrives in the post before the old certificate runs out.</Feature>
        <Feature icon="lock" title="Yours to keep">Readings belong to you. Export all of them whenever you like, including on the day you leave.</Feature>
        <Feature icon="clock" title="Never a silent gap">If a tag stops reporting, that is an alert too. We would rather tell you twice than not at all.</Feature>
      </FeatureGrid>

      <Section id="specification" aria-labelledby="specification-title">
        <SectionHeader titleId="specification-title" index="05" overline="Specification" title="The small print, in full" />
        <div className="tw-Spec">
          {specification.map(([group, rows]) => (
            <section key={group} aria-labelledby={`spec-${group.split(" ")[0]}`}>
              <Heading level={3} role="headline" id={`spec-${group.split(" ")[0]}`}>{group}</Heading>
              <dl>{rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
            </section>
          ))}
        </div>
        <Text as="p" role="footnote" tone="secondary" className="tw-Spec-note">Battery life measured at 4 °C with one reading every five minutes.</Text>
      </Section>

      <ClosingCTA
        tone="inverse"
        title="Hold one in your hand"
        lead="We will bring three tags, put them in your worst fridge and leave them there for a week."
        actions={<ButtonLink href="/contact" variant="solid" size="large">Request a demo</ButtonLink>}
      />
    </>
  );
}
