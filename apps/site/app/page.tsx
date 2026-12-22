import type { Metadata } from 'next';
import { ButtonLink, Icon } from '@able.online/design/react';
import {
  Bento, BentoCell, DeviceFrame, FeatureStory, Hero, LogoCloud, MediaFrame, PinnedScene, Quote, SceneLayer, ScrollProgress,
  ScrollZoom, SectionHeader, Stat, StatBand, StoryChapter, Testimonials, Wordmark,
} from '@able.online/design/marketing';
import { ClosingCTA } from '@/components/ClosingCTA';
import { Alert, Backfill, Json, Ladder, Record, Route, Shelf } from '@/components/art/Scenes';
import { Wall } from '@/components/art/Wall';
import { Watch } from '@/components/art/Watch';

export const metadata: Metadata = { title: { absolute: 'Tarnwell: know before it spoils' }, alternates: { canonical: '/' } };

const arrow = <Icon name="arrow-right" data-flip="" />;

const customers = [['Ashgrove Pharmacies', 'ring'], ['Oru Kitchens', 'circle'], ['Maren Seafood', 'diamond'], ['Bellweather Labs', 'square'], ['Fold Dairy', 'bars']] as const;

export default function Home() {
  return (
    <>
      <Hero
        overline="Cold storage monitoring"
        title={['Know before', 'it spoils.']}
        lead="A small calibrated sensor in every fridge, freezer and van. Tarnwell warns the right person while there is still time to shut the door."
        actions={
          <>
            <ButtonLink href="/contact" variant="solid" size="large">Request a demo</ButtonLink>
            <ButtonLink href="/product" variant="ghost" size="large" iconEnd={arrow}>See how it works</ButtonLink>
          </>
        }
        media={
          <ScrollZoom timeline="view" from={0.88} className="tw-HeroShot"><MediaFrame chrome="window" title="Harbour Street" ratio="16 / 9.4" elevation="floating" label="The Tarnwell app. Vaccine fridge 2 is warming and will reach its 8 °C limit in about 42 minutes. Priya was told two minutes ago.">
            <Watch />
          </MediaFrame></ScrollZoom>
        }
      />

      <ScrollProgress />
      <LogoCloud title="Watching over the stock at">
        {customers.map(([name, mark]) => <Wordmark key={name} mark={mark}>{name}</Wordmark>)}
      </LogoCloud>

      <FeatureStory index="01" overline="How it works" title="Three things, done properly" lead="Most cold storage is checked twice a day with a clipboard. Most of it goes wrong at night.">
        <StoryChapter
          overline="Place"
          title="Put it on the shelf. That is the install."
          points={['No wiring, no drilling, no base station to site', 'Finds the network by itself, through a steel door', 'One battery lasts five years']}
          action={<ButtonLink href="/docs/first-tag" variant="link" iconEnd={arrow}>Place your first tag</ButtonLink>}
          media={<MediaFrame ratio="4 / 3" label="A Tarnwell tag among the boxes on a fridge shelf"><Shelf /></MediaFrame>}
        >
          Each tag arrives calibrated, with its certificate, and starts reading when you take it out of the box.
        </StoryChapter>
        <StoryChapter
          overline="Notice"
          title="A warning with time left on it"
          points={['Says how long you have, not only that something is wrong', 'Moves to the next person if nobody answers', 'Stays quiet through a normal delivery']}
          action={<ButtonLink href="/docs/alerts" variant="link" iconEnd={arrow}>How alerts decide</ButtonLink>}
          media={<div className="tw-Centre"><DeviceFrame label="An alert on a phone: Vaccine fridge 2 is warming and reaches 8 °C in about 42 minutes" className="tw-Phone"><Alert /></DeviceFrame></div>}
        >
          Tarnwell learns how each unit behaves, so it can tell a door left ajar from a busy morning, and say so early.
        </StoryChapter>
        <StoryChapter
          overline="Prove"
          title="The record writes itself"
          points={['A reading every five minutes, day and night', 'Every excursion has a name and a reason beside it', 'Export a year in one click']}
          action={<ButtonLink href="/docs/records" variant="link" iconEnd={arrow}>What is in a record</ButtonLink>}
          media={<MediaFrame ratio="4 / 3" label="A temperature record for November: 8,640 readings, none missing, in range on all 30 days"><Record /></MediaFrame>}
        >
          When the inspector asks for November, you open November. Nobody spends the evening before filling in boxes.
        </StoryChapter>
      </FeatureStory>

      <PinnedScene length={1.4} centered={false} className="able-Section tw-Estate" data-tone="inverse" data-padding="none" aria-labelledby="estate">
        <div className="tw-Estate-copy">
          <SectionHeader titleId="estate" align="center" overline="Across every site" title={<>Eighty-three are fine.<br />Look at this one.</>} />
        </div>
        <div className="tw-Estate-view" role="img" aria-label="A wall of 84 units. All are in range except one, which is marked as warming.">
          <ScrollZoom from={2.6} start={0.05} end={0.75} origin="var(--tw-focus)" className="tw-Estate-zoom"><Wall /></ScrollZoom>
        </div>
        <SceneLayer start={0.7} end={0.92} className="tw-Estate-note">
          <p>Colour only appears when something needs you. A good day is a quiet screen.</p>
        </SceneLayer>
      </PinnedScene>

      <StatBand label="Tarnwell in numbers" padding="regular">
        <Stat value={61400} label="Units watched" description="Fridges, freezers, rooms and vans" />
        <Stat value={38} suffix=" min" label="Median warning" description="Before a limit was crossed, last 12 months" />
        <Stat value={0.2} prefix="± " suffix=" °C" label="Accuracy" description="From −30 to +40 °C, certified" />
        <Stat value={99.98} suffix="%" label="Readings delivered" description="The rest were held and sent later" />
      </StatBand>

      <Bento index="02" overline="In the details" title="Made for the back of the shop" lead="Steel doors, patchy Wi-Fi, wet hands and a new starter every month.">
        <BentoCell span={4} overline="No network, no gap" title="Ninety days of memory in every tag" description="If the connection drops, the tag keeps reading. When it returns, the record fills in by itself, in order.">
          <Backfill />
        </BentoCell>
        <BentoCell span={2} overline="Escalation" title="Someone always answers" description="Set the order once. Holidays are handled.">
          <Ladder />
        </BentoCell>
        <BentoCell span={2} overline="On the road" title="Vans count as fridges" description="The same tag, the same record, from depot to door.">
          <Route />
        </BentoCell>
        <BentoCell span={4} overline="Open by default" title="Your readings, in your systems" description="A plain HTTP API and signed webhooks on every paid plan. No connector to buy.">
          <Json />
        </BentoCell>
      </Bento>

      <Testimonials index="03" overline="Customers" title="Heard in the cold room">
        <Quote author="Leila Haddad" role="Superintendent, Ashgrove Pharmacies">It rang at ten past four. A delivery crate had caught the door. We lost nothing, and I went back to sleep.</Quote>
        <Quote author="Tom Aldous" role="Head chef, Oru Kitchens">We used to find out from the smell. Now the fridge tells us, and it is polite about it.</Quote>
        <Quote author="Ines Carrow" role="Quality lead, Bellweather Labs">Our last audit asked for eighteen months of one freezer. I had it open before they had finished the sentence.</Quote>
      </Testimonials>

      <ClosingCTA
        tone="muted"
        title="Try it in your worst fridge"
        lead="We will send three tags and walk you through the first week. If nothing surprises you, send them back."
        actions={
          <>
            <ButtonLink href="/contact" variant="solid" size="large">Request a demo</ButtonLink>
            <ButtonLink href="/pricing" variant="outline" size="large">See pricing</ButtonLink>
          </>
        }
        note="Free for up to three tags, for as long as you like."
      />
    </>
  );
}
