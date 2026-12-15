import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { createKit } from '../../index';
import { useState, type ReactNode } from 'react';
import { Breadcrumb, Breadcrumbs } from '../../react/breadcrumbs/Breadcrumbs';
import { ButtonLink } from '../../react/button/Button';
import { Icon } from '../../react/icon/Icon';
import { Container } from '../../react/layout/Layout';
import { Link } from '../../react/link/Link';
import { DesignProvider } from '../../react/provider/DesignProvider';
import {
  Article,
  Artwork,
  Bento,
  BentoCell,
  Callout,
  ChangelogEntry,
  CodeBlock,
  ComparisonTable,
  Contents,
  CTA,
  DeviceFrame,
  FAQ,
  FAQItem,
  Feature,
  FeatureGrid,
  FeatureStory,
  Footnote,
  FootnoteRef,
  Footnotes,
  Hero,
  LogoCloud,
  MediaFrame,
  PrevNext,
  PricingTable,
  Prose,
  ProseHeading,
  ProseTable,
  Quote,
  ScrollProgress,
  SiteFooter,
  SiteHeader,
  Stat,
  StatBand,
  StoryChapter,
  Testimonial,
  Testimonials,
  Tilt,
  type BillingPeriod,
} from '../index';
import { meridian, MeridianMark, tandem, TandemMark } from '../__fixtures__/brands';
import { HaldenLogo, meridianLogos, tandemLogos } from '../__fixtures__/logos';

const meta = {
  title: 'Marketing/Pages',
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const arrow = <Icon name="arrow-right" data-flip="" />;

function MeridianPage() {
  const [period, setPeriod] = useState<BillingPeriod>('yearly');
  return (
    <>
      <ScrollProgress />
      <SiteHeader
        brand={<MeridianMark />}
        brandLabel="Meridian home"
        brandHref="#"
        skipTo="#main"
        items={meridian.nav}
        actions={
          <>
            <ButtonLink href="#signin" variant="ghost" size="small">Sign in</ButtonLink>
            <ButtonLink href="#start" variant="solid" size="small">Start building</ButtonLink>
          </>
        }
      />
      <main id="main">
        <Hero
          layout="zoom"
          overline="Meridian Runtime 4"
          title={['Motion control,', 'to the microsecond.']}
          lead="A deterministic runtime for machine builders. Plan the move once, and every axis arrives together, on every machine you ship."
          actions={
            <>
              <ButtonLink href="#start" variant="solid" size="large" iconEnd={arrow}>Start building</ButtonLink>
              <ButtonLink href="#docs" variant="outline" size="large">Read the docs</ButtonLink>
            </>
          }
          mediaRatio={1.62}
          media={
            <MediaFrame chrome="browser" title="meridian.example/fleet" ratio="16 / 9" elevation="floating" label="The Meridian fleet view: every axis on one timeline">
              <Artwork kind="dashboard" fill />
            </MediaFrame>
          }
        />
        <LogoCloud title="Running on production lines at">
          {meridianLogos}
        </LogoCloud>
        <FeatureGrid
          id="platform"
          index="01"
          overline="Runtime"
          title="Built to keep its deadline"
          lead="Every part of Meridian exists to make one promise true: the move you planned is the move the machine makes."
        >
          <Feature icon="clock" title="Hard real time">An 8 kHz loop with jitter under four microseconds, measured on the hardware you ship.</Feature>
          <Feature icon="chart" title="Planned ahead">Jerk-limited trajectories solved before the first step, with 512 segments of look-ahead.</Feature>
          <Feature icon="shield" title="Safe by construction">Safe torque off, safe stop and safely limited speed, certified to SIL 3.</Feature>
          <Feature icon="layers" title="One codebase">The same runtime on the bench controller and on the plant floor. Nothing is ported.</Feature>
          <Feature icon="globe" title="Fleet aware">Signed updates staged across a thousand machines, with a rollback that takes ninety seconds.</Feature>
          <Feature icon="code" title="Open interfaces">EtherCAT, CANopen and step/direction out of the box, and a C API for everything else.</Feature>
        </FeatureGrid>
        <FeatureStory index="02" overline="How it works" title="From a drawing to a moving machine">
          <StoryChapter
            overline="Plan"
            title="Describe the move, not the motors"
            points={['Jerk-limited, by default', 'Blends corners without stopping', 'Checks every limit before it runs']}
            action={<ButtonLink href="#planner" variant="link" iconEnd={arrow}>About the planner</ButtonLink>}
            media={<MediaFrame chrome="window" title="pick-and-place.mdn" ratio="4 / 3" label="A motion program in the editor"><Artwork kind="code" fill /></MediaFrame>}
          >
            Write where the tool should go and how fast. Meridian works out what each axis must do to get it there together.
          </StoryChapter>
          <StoryChapter
            overline="Run"
            title="Watch it hold the line"
            points={['Following error under 2 µm', 'Trace any signal at 1 kHz']}
            media={<MediaFrame chrome="window" title="axis-04 · following error" ratio="4 / 3" label="Following error over one cycle"><Artwork kind="chart" fill /></MediaFrame>}
          >
            The runtime executes the plan on a fixed clock and reports how closely each axis followed it, cycle by cycle.
          </StoryChapter>
        </FeatureStory>
        <StatBand tone="muted" label="Meridian in numbers">
          <Stat value={12480} label="Machines in production" description="Across 31 countries" />
          <Stat value={99.995} suffix="%" label="Runtime availability" description="Trailing twelve months" />
          <Stat value={4} prefix="< " suffix=" µs" label="Loop jitter" description="Worst case, measured" />
          <Stat value={90} suffix=" s" label="To roll back a release" description="Fleet-wide" />
        </StatBand>
        <Bento index="03" overline="Fleet" title="See every machine. Change any of them." lead="Telemetry, updates and diagnostics for the whole fleet, from one place.">
          <BentoCell span={4} overline="Telemetry" title="Every axis on one timeline" description="Position, torque and following error at a kilohertz, kept for thirteen months.">
            <MediaFrame chrome="window" title="line-3 · press-07" ratio="16 / 10" elevation="flat"><Artwork kind="dashboard" fill /></MediaFrame>
          </BentoCell>
          <BentoCell span={2} overline="Updates" title="Signed, staged, reversible" description="Roll out to one machine, then ten, then all of them.">
            <MediaFrame ratio="16 / 10" elevation="flat"><Artwork kind="rollout" fill /></MediaFrame>
          </BentoCell>
          <BentoCell span={2} overline="Diagnostics" title="The fault, and the second before it" description="A trace is captured around every fault, automatically.">
            <MediaFrame ratio="16 / 10" elevation="flat"><Artwork kind="chart" fill /></MediaFrame>
          </BentoCell>
          <BentoCell span={4} overline="Planning" title="Tune once, deploy everywhere" description="A tuning found on the bench is a file. Review it, version it, ship it to the fleet.">
            <MediaFrame ratio="16 / 10" elevation="flat"><Artwork kind="path" fill /></MediaFrame>
          </BentoCell>
        </Bento>
        <Testimonial author="Ingrid Solheim" role="Head of Controls" logo={<HaldenLogo />}>
          We replaced three controllers and a decade of ladder logic with Meridian. The line has not missed a cycle since March.
        </Testimonial>
        <PricingTable
          id="pricing"
          index="04"
          overline="Pricing"
          title="Pay for the axes you run"
          lead="Start on the bench for nothing. Move to a plan when the machine goes into production."
          plans={meridian.plans}
          onPeriodChange={setPeriod}
          labels={{ saving: 'Save 17%' }}
          note="Prices exclude tax. Billed in US dollars."
        />
        <ComparisonTable title="Compare the plans" caption="Meridian plans compared" padding="compact" period={period} {...meridian.compare} />
        <FAQ index="05" overline="FAQ" title="Questions, answered" lead="The things machine builders ask before they start." defaultExpanded={['hardware']}>
          <FAQItem id="hardware" question="Which hardware does Meridian run on?">
            Any controller with an ARM Cortex-A or x86‑64 processor and a real-time Linux kernel. We test every release on the twelve boards listed in the documentation.
          </FAQItem>
          <FAQItem id="existing" question="Can I keep my existing drives?">
            Yes. Meridian speaks EtherCAT, CANopen and step/direction, which covers most drives made in the last fifteen years.
          </FAQItem>
          <FAQItem id="offline" question="What happens if the network goes down?">
            Nothing. The runtime never depends on the network to move a machine. Telemetry is buffered and sent when the connection returns.
          </FAQItem>
          <FAQItem id="safety" question="Is it certified for safety functions?">
            The safety core is certified to IEC 61508 SIL 3. The Plant plan includes the evidence pack your assessor will ask for.
          </FAQItem>
        </FAQ>
        <CTA
          tone="inverse"
          align="start"
          overline="Get started"
          title="Put it on the bench this afternoon"
          lead="Flash a controller, wire one axis, and run your first planned move in under an hour."
          actions={
            <>
              <ButtonLink href="#start" variant="solid" size="large" iconEnd={arrow}>Start building</ButtonLink>
              <ButtonLink href="#contact" variant="outline" size="large">Talk to an engineer</ButtonLink>
            </>
          }
          note="Free for up to four axes."
        />
      </main>
      <SiteFooter
        brand={<MeridianMark />}
        tagline="Deterministic motion control for the people who build machines."
        groups={meridian.footer}
        legal="© 2026 Meridian Motion AS. Org. no. 912 345 678."
        legalLinks={[{ label: 'Privacy', href: '#privacy' }, { label: 'Terms', href: '#terms' }, { label: 'Security', href: '#security' }]}
      />
    </>
  );
}

function TandemPage() {
  return (
    <>
      <SiteHeader
        brand={<TandemMark />}
        brandLabel="Tandem home"
        brandHref="#"
        skipTo="#main"
        items={tandem.nav}
        actions={<ButtonLink href="#get" variant="solid" size="small">Get Tandem</ButtonLink>}
      />
      <main id="main">
        <Hero
          layout="split"
          overline="New: two homes, one week"
          title={['The calendar', 'your family', 'actually reads.']}
          lead="Pickups, practice, dinner at Gran’s. Tandem keeps the whole household in step, and tells the right person at the right time."
          actions={
            <>
              <ButtonLink href="#get" variant="solid" size="large">Get Tandem free</ButtonLink>
              <ButtonLink href="#how" variant="link" iconEnd={arrow}>See how it works</ButtonLink>
            </>
          }
          note="Free for one household, for good."
          media={
            <Tilt style={{ inlineSize: 'min(100%, 17rem)' }}>
              <DeviceFrame label="Tandem on a phone: this week at a glance"><Artwork kind="phone" /></DeviceFrame>
            </Tilt>
          }
        />
        <LogoCloud layout="marquee" title="Recommended by">
          {tandemLogos}
        </LogoCloud>
        <FeatureStory id="how" align="center" overline="How it works" title="Three small habits that change the week">
          <StoryChapter
            title="Put it in once"
            points={['Repeats, term dates and bank holidays', 'Add by typing, talking or forwarding an email']}
            media={<MediaFrame ratio="4 / 3" elevation="floating" label="A week across two homes"><Artwork kind="week" fill /></MediaFrame>}
          >
            Add swimming on Thursdays and everyone who needs to know, knows. No group chat required.
          </StoryChapter>
          <StoryChapter
            title="See who has got it"
            points={['Each pickup has a name on it', 'Swap with one tap']}
            media={<div style={{ display: 'grid', justifyItems: 'center' }}><DeviceFrame label="A pickup with a name on it" style={{ inlineSize: '15rem' }}><Artwork kind="handover" /></DeviceFrame></div>}
          >
            Every event has an owner. When plans change, hand it over and Tandem tells them.
          </StoryChapter>
          <StoryChapter
            title="Sunday night, sorted"
            media={<MediaFrame ratio="4 / 3" elevation="floating" label="The week ahead, summarised"><Artwork kind="digest" fill /></MediaFrame>}
          >
            A two-minute look at the week ahead, sent to everyone: who is where, what needs packing, and what is for dinner.
          </StoryChapter>
        </FeatureStory>
        <StatBand tone="muted" padding="regular" align="center" overline="A year of Tandem" title="Small numbers that add up to calmer weeks">
          <Stat value={38} suffix=" min" label="Saved each week" description="Per household, on average" />
          <Stat value={2.4} suffix="M" label="Pickups arranged" description="Without a single group chat" />
          <Stat value={4.9} label="App Store rating" description="From 41,000 families" />
        </StatBand>
        <FeatureGrid id="families" align="center" overline="Why families stay" title="Thoughtful where it matters">
          <Feature icon="lock" title="Private by default">Your calendar is yours. We never sell it and we cannot read it.</Feature>
          <Feature icon="calendar" title="Works with what you have">Brings in Google, Apple and Outlook calendars, and keeps them in step.</Feature>
          <Feature icon="heart" title="No adverts, ever">Tandem is paid for by the families who use it. Nobody else.</Feature>
        </FeatureGrid>
        <Testimonials align="center" overline="Families" title="Heard at the school gate">
          <Quote author="Amara Okafor" role="Mum of three, Leeds">I stopped being the family’s memory. That alone was worth it.</Quote>
          <Quote author="Tomás Rivera" role="Dad, two homes">Handover day used to mean six texts and one forgotten PE kit. Now it is just a day.</Quote>
          <Quote author="Priya Nair" role="Grandmother and Thursday pickup">It tells me when I am needed and where to stand. I have not been late once.</Quote>
        </Testimonials>
        <PricingTable
          id="pricing"
          align="center"
          width="narrow"
          overline="Pricing"
          title={'Free for your household. A\u00a0little more for everyone else.'}
          plans={tandem.plans}
          currency="GBP"
          labels={{ saving: '2 months free' }}
          note="Cancel whenever you like. Your calendar stays yours."
        />
        <FAQ id="help" align="center" width="narrow" title="Good questions">
          <FAQItem question="Does everyone need to install it?">
            No. Anyone can follow along from a link, and reminders arrive by text or email if they prefer.
          </FAQItem>
          <FAQItem question="Can children have their own view?">
            Yes. A child’s view shows only their own week, with pictures for younger readers.
          </FAQItem>
          <FAQItem question="What happens to our calendar if we stop paying?">
            It stays. You move back to the Home plan and keep everything you have added.
          </FAQItem>
        </FAQ>
        <CTA
          layout="panel"
          tone="inverse"
          title="A calmer week starts on Sunday night"
          lead="Set up your household in five minutes. Everyone else joins with a link."
          actions={<ButtonLink href="#get" variant="solid" size="large">Get Tandem free</ButtonLink>}
          note="Free for one household, for good."
        />
      </main>
      <SiteFooter
        brand={<TandemMark />}
        tagline="A shared calendar for busy households."
        groups={tandem.footer}
        legal="© 2026 Tandem Home Ltd."
        legalLinks={[{ label: 'Privacy', href: '#privacy' }, { label: 'Terms', href: '#terms' }]}
      />
    </>
  );
}

const landmarks: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  // One banner, one main, one page heading, and a footer: the page's skeleton.
  await expect(canvas.getByRole('banner')).toBeVisible();
  await expect(canvas.getByRole('main')).toBeVisible();
  await expect(canvas.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  await expect(canvas.getByRole('contentinfo')).toBeInTheDocument();
  await expect(canvas.getByRole('link', { name: 'Skip to content' })).toHaveAttribute('href', '#main');
};

/**
 * An engineering brand: Meridian, motion control for machine builders.
 * Pinned to the technical marketing kit, whatever the toolbar says, with
 * the toolbar's scheme.
 */
export const TechnicalBrand: Story = {
  render: (_args, { globals }) => (
    <DesignProvider kit={technical} scheme={globals.scheme === 'kit' ? undefined : globals.scheme} paint>
      <MeridianPage />
    </DesignProvider>
  ),
  play: landmarks,
};

/** A consumer brand: Tandem, a shared calendar for households. Pinned to the friendly marketing kit, in a warm accent. */
export const FriendlyBrand: Story = {
  render: (_args, { globals }) => (
    <DesignProvider kit={friendly} scheme={globals.scheme === 'kit' ? undefined : globals.scheme} paint>
      <TandemPage />
    </DesignProvider>
  ),
  play: landmarks,
};

/** The technical page under whatever kit the toolbar selects: the proof that the sections are parameterised, not themed. */
export const AnyKit: Story = {
  render: () => <MeridianPage />,
};


/* Articles ------------------------------------------------------------- */

function MeridianFrame({ current, children }: { current: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader
        brand={<MeridianMark />}
        brandLabel="Meridian home"
        brandHref="#"
        skipTo="#main"
        items={meridian.nav.map((item) => ({ ...item, current: item.label === current }))}
        actions={<ButtonLink href="#start" variant="solid" size="small">Start building</ButtonLink>}
      />
      <Container as="main" id="main">{children}</Container>
      <SiteFooter brand={<MeridianMark />} groups={meridian.footer} legal="© 2026 Meridian Motion AS." />
    </>
  );
}

function TandemFrame({ current, children }: { current?: string; children: ReactNode }) {
  return (
    <>
      <SiteHeader
        brand={<TandemMark />}
        brandLabel="Tandem home"
        brandHref="#"
        skipTo="#main"
        items={tandem.nav.map((item) => ({ ...item, current: item.label === current }))}
        actions={<ButtonLink href="#get" variant="solid" size="small">Get Tandem</ButtonLink>}
      />
      <Container as="main" id="main">{children}</Container>
      <SiteFooter brand={<TandemMark />} groups={tandem.footer} legal="© 2026 Tandem Home Ltd." />
    </>
  );
}

const k = (text: string) => ({ text, kind: 'keyword' as const });
const str = (text: string) => ({ text, kind: 'string' as const });
const num = (text: string) => ({ text, kind: 'number' as const });
const rem = (text: string) => ({ text, kind: 'comment' as const });

function MeridianDocs() {
  return (
    <MeridianFrame current="Docs">
      <Article
        overline={<Breadcrumbs aria-label="Breadcrumbs"><Breadcrumb><Link href="#docs">Docs</Link></Breadcrumb><Breadcrumb><Link href="#guides">Guides</Link></Breadcrumb><Breadcrumb><Link>Plan your first move</Link></Breadcrumb></Breadcrumbs>}
        title="Plan your first move"
        lead="Flash a controller, describe one axis, and run a planned move on the bench. Allow an hour."
        meta={<>Updated <time dateTime="2026-11-18">18 November 2026</time> for Runtime 4.2</>}
        contents={
          <Contents
            items={[
              { id: 'before', label: 'Before you start' },
              { id: 'install', label: 'Install the runtime' },
              { id: 'describe', label: 'Describe the axis' },
              { id: 'limits', label: 'Limits', level: 3 },
              { id: 'run', label: 'Run the move' },
              { id: 'wrong', label: 'If it does not move' },
            ]}
          />
        }
        footer={<PrevNext previous={{ title: 'What Meridian is', href: '#what' }} next={{ title: 'Tune an axis on the bench', href: '#tune' }} />}
      >
        <Prose>
          <p>
            A move in Meridian is a description of where the tool should go and how fast. The planner works out what the motor must do
            to get it there without ever exceeding a limit you have set. This guide takes one axis from a bare controller to a
            planned move you can trace.
          </p>
          <ProseHeading id="before">Before you start</ProseHeading>
          <p>You need three things on the bench:</p>
          <ul>
            <li>a controller from the <a href="#boards">list of tested boards</a>, with its power supply</li>
            <li>one drive and motor, wired but <strong>not coupled to a load</strong></li>
            <li>an emergency stop within reach, wired to the drive and not to the controller</li>
          </ul>
          <Callout tone="warning" title="The motor will turn">
            <p>Keep the shaft clear until the last step. A wrong scale can make a ten-millimetre move into ten metres.</p>
          </Callout>
          <ProseHeading id="install">Install the runtime</ProseHeading>
          <p>Write the image to the controller’s card from your own machine. The tool finds the card and asks before it erases anything.</p>
          <CodeBlock language="Shell" code={'curl -fsSL https://get.meridian.example | sh\nmeridian flash --board imx8 --card auto'} />
          <p>
            Put the card in, switch the controller on and wait for its light to turn steady. Press <span style={{ whiteSpace: 'nowrap' }}><kbd>Ctrl</kbd> + <kbd>C</kbd></span> to
            stop following the log.
          </p>
          <ProseHeading id="describe">Describe the axis</ProseHeading>
          <p>
            An axis is a file. Create <code>axis.toml</code> beside your project and set the three values that belong to your hardware:
            the drive’s address, the encoder’s resolution and the travel of one turn.
          </p>
          <CodeBlock
            title="axis.toml"
            language="TOML"
            lineNumbers
            highlight={[[3, 5]]}
            code={[
              [k('[axis.x]')],
              [rem('# The three values that belong to your hardware.')],
              ['drive       = ', str('"ethercat:1"')],
              ['resolution  = ', num('131072'), rem('      # counts per turn')],
              ['travel      = ', num('10.0'), rem('        # millimetres per turn')],
              '',
              [k('[axis.x.limits]')],
              ['velocity    = ', num('500.0'), rem('       # mm/s, at the tool and not at the motor shaft')],
              ['accel       = ', num('4000.0')],
              ['jerk        = ', num('60000.0')],
            ]}
          />
          <ProseHeading id="limits" level={3}>Limits</ProseHeading>
          <p>
            The planner treats limits as promises, not targets.<FootnoteRef id="fn-limits" number={1} /> Begin well inside what the
            mechanics allow; you can raise them once you have seen a trace.
          </p>
          <ProseTable caption="Safe limits to begin with">
            <thead>
              <tr><th scope="col">Mechanics</th><th scope="col">Velocity</th><th scope="col">Acceleration</th><th scope="col">Jerk</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row">Lead screw</th><td>100 mm/s</td><td>1,000 mm/s²</td><td>20,000 mm/s³</td></tr>
              <tr><th scope="row">Ball screw</th><td>500 mm/s</td><td>4,000 mm/s²</td><td>60,000 mm/s³</td></tr>
              <tr><th scope="row">Belt</th><td>1,200 mm/s</td><td>8,000 mm/s²</td><td>80,000 mm/s³</td></tr>
            </tbody>
          </ProseTable>
          <ProseHeading id="run">Run the move</ProseHeading>
          <ol>
            <li>Home the axis. It creeps until it finds the switch, then backs off.</li>
            <li>Ask for a plan without running it, and read the duration it prints.</li>
            <li>Run it, with your hand near the stop.</li>
          </ol>
          <CodeBlock
            title="first_move.py"
            language="Python"
            code={[
              [k('from'), ' meridian ', k('import'), ' Machine'],
              '',
              ['machine = Machine.connect(', str('"bench.local"'), ')'],
              ['machine.home(', str('"x"'), ')'],
              '',
              ['plan = machine.plan(x=', num('120.0'), ', velocity=', num('250.0'), ')  ', rem('# nothing moves yet')],
              ['print(plan.duration)'],
              ['machine.run(plan, trace=', str('"first-move.trace"'), ')'],
            ]}
          />
          <Callout tone="tip">
            <p>Add <code>trace=</code> to every run while you are learning the machine. A trace costs nothing and answers most questions.</p>
          </Callout>
          <ProseHeading id="wrong">If it does not move</ProseHeading>
          <p>Run <code>meridian doctor</code>. It checks the drive, the encoder and the limits in that order, and stops at the first thing it cannot explain.</p>
          <figure>
            <blockquote><p>Nine times in ten it is the enable line. The tenth time it is also the enable line.</p></blockquote>
            <figcaption>Ingrid Solheim, Head of Controls, Halden</figcaption>
          </figure>
          <Footnotes>
            <Footnote id="fn-limits">If a move cannot be made inside the limits, the plan is refused before anything turns. It is never clipped in silence.</Footnote>
          </Footnotes>
        </Prose>
      </Article>
    </MeridianFrame>
  );
}

function TandemHelp() {
  return (
    <TandemFrame current="Help">
      <Article
        overline="Getting started"
        title="Share one week between two homes"
        lead="Set up Tandem so both homes see the same week, and each only hears about its own days."
        meta="A four-minute read"
        contents={
          <Contents
            items={[
              { id: 'homes', label: 'Add the second home' },
              { id: 'days', label: 'Say who has which days' },
              { id: 'handover', label: 'Leave a handover note' },
              { id: 'private', label: 'What each home can see' },
            ]}
          />
        }
        footer={<PrevNext previous={{ title: 'Add the people in your household', href: '#people' }} next={{ title: 'Bring in the school calendar', href: '#school' }} />}
      >
        <Prose>
          <p>You set this up once, from either home. The other adults get a link, and nobody has to install anything to follow along.</p>
          <ProseHeading id="homes">Add the second home</ProseHeading>
          <ol>
            <li>Open <strong>Settings</strong> and choose <strong>Homes</strong>.</li>
            <li>Choose <strong>Add a home</strong> and give it the name the children use: “Dad’s” is better than an address.</li>
            <li>Send the link to one adult there. They can invite everyone else.</li>
          </ol>
          <Callout tone="note"><p>Two homes need the Together plan. Only one of you pays for it.</p></Callout>
          <ProseHeading id="days">Say who has which days</ProseHeading>
          <p>Choose a pattern to begin with. You can change any single day later without disturbing the rest.</p>
          <ProseTable caption="Patterns you can start from">
            <thead><tr><th scope="col">Pattern</th><th scope="col">How it runs</th><th scope="col">Handovers</th></tr></thead>
            <tbody>
              <tr><th scope="row">Week and week</th><td>Seven days in each home</td><td>1 a week</td></tr>
              <tr><th scope="row">2-2-3</th><td>Two days, two days, then a long weekend</td><td>3 a week</td></tr>
              <tr><th scope="row">Weekends</th><td>School week in one home, weekends in the other</td><td>2 a week</td></tr>
            </tbody>
          </ProseTable>
          <ProseHeading id="handover">Leave a handover note</ProseHeading>
          <p>On the last evening, Tandem asks if there is anything to pass on. Keep it to what the next home needs to know:</p>
          <ul>
            <li>what is in the bag, and what is still in the wash</li>
            <li>homework that is due, and how it is going</li>
            <li>anything that happened that they may want to talk about</li>
          </ul>
          <Callout tone="tip" title="Write it for a tired person"><p>Three lines read at eight in the evening beat a page nobody finishes.</p></Callout>
          <ProseHeading id="private">What each home can see</ProseHeading>
          <p>Both homes see the children’s week. Plans that only involve the adults stay in the home that made them.</p>
          <Callout tone="warning"><p>Removing a home also removes its handover notes. Save any you want to keep first.</p></Callout>
        </Prose>
      </Article>
    </TandemFrame>
  );
}

function MeridianChangelog() {
  return (
    <MeridianFrame current="Changelog">
      <Article width="wide" title="Changelog" lead="What changed in Meridian Runtime, newest first. Releases are signed and can be rolled back.">
        <ChangelogEntry
          id="v4-2-0"
          version="4.2.0"
          date="2026-11-18"
          title="Plans you can read before you run them"
          changes={[
            { kind: 'breaking', description: <><code>machine.move()</code> now refuses a move outside the axis limits. It used to clip it.</> },
            { kind: 'added', description: 'A plan prints its duration, its peak speed and the limit that held it back.' },
            { kind: 'added', description: 'Traces can be exported as CSV, with units in the header.' },
            { kind: 'changed', description: 'Homing creeps at a tenth of the limit by default, down from a quarter.' },
            { kind: 'fixed', description: 'An axis no longer reports “homed” if the switch was already closed at power-on.' },
          ]}
        >
          <Prose>
            <p>A plan used to be something the runtime kept to itself. Now you can ask for it, read it and keep it beside the code that made it.</p>
            <CodeBlock language="Shell" code={'$ meridian plan --x 120 --velocity 250\nduration 0.61 s   peak 250.0 mm/s   held back by: jerk'} />
          </Prose>
        </ChangelogEntry>
        <ChangelogEntry
          id="v4-1-3"
          version="4.1.3"
          date="2026-10-02"
          title="A security fix for the fleet agent"
          changes={[
            { kind: 'security', description: 'The agent checks an update’s signature again after a restart. Update controllers that can be reached from outside the plant.' },
            { kind: 'fixed', description: 'Telemetry buffered during a network fault is sent in order.' },
          ]}
        />
        <ChangelogEntry
          id="v4-1-0"
          version="4.1.0"
          date="2026-08-27"
          title="Coordinated robots"
          changes={[
            { kind: 'added', description: 'Up to four robots can share one timeline and one set of limits.' },
            { kind: 'removed', description: 'The serial console on port 4. Use the network console, which is encrypted.' },
          ]}
        />
      </Article>
    </MeridianFrame>
  );
}

function TandemChangelog() {
  return (
    <TandemFrame>
      <Article width="wide" title="What is new" lead="Small improvements to your week, as they arrive.">
        <ChangelogEntry
          id="november"
          date="2026-11-24"
          title="Two homes, one week"
          changes={[
            { kind: 'added', description: 'See both homes side by side, with handover days marked.' },
            { kind: 'added', description: 'Leave a note for the next home. They see it when the children arrive.' },
            { kind: 'fixed', description: 'Swapping a pickup now tells the school contact as well.' },
          ]}
        >
          <Prose><p>Thousands of you keep one calendar between two homes. It should not take two apps and a group chat.</p></Prose>
        </ChangelogEntry>
        <ChangelogEntry
          id="october"
          date="2026-10-13"
          title="Easier on the eyes at bedtime"
          changes={[
            { kind: 'changed', description: 'The week view dims after eight, and the text grows with your phone’s setting.' },
            { kind: 'removed', description: 'The weather strip. You told us you never looked at it.' },
          ]}
        />
      </Article>
    </TandemFrame>
  );
}

const pin = (kit: () => ReturnType<typeof createKit>, page: ReactNode): NonNullable<Story['render']> =>
  function Pinned(_args, { globals }) {
    return <DesignProvider kit={kit()} scheme={globals.scheme === 'kit' ? undefined : globals.scheme} paint>{page}</DesignProvider>;
  };

/** Documentation for an engineering product: code, reference tables, warnings and a way to the next page. */
export const DocsTechnical: Story = {
  render: pin(() => technical, <MeridianDocs />),
  play: async (context) => {
    await landmarks(context);
    const canvas = within(context.canvasElement);
    const contents = canvas.getByRole('navigation', { name: 'On this page' });
    // Every entry leads to a heading that exists.
    for (const link of within(contents).getAllByRole('link', { hidden: true })) {
      const id = link.getAttribute('href')!.slice(1);
      await expect(context.canvasElement.querySelector(`h2#${id}, h3#${id}`)).not.toBeNull();
    }
    await expect(canvas.getByRole('link', { name: /Next.*Tune an axis/ })).toBeInTheDocument();
  },
};

/** The same parts as a help article for families. */
export const DocsFriendly: Story = { render: pin(() => friendly, <TandemHelp />), play: landmarks };

/** Releases, each a heading that can be linked to and a list that can be scanned by kind. */
export const ChangelogTechnical: Story = {
  render: pin(() => technical, <MeridianChangelog />),
  play: async (context) => {
    await landmarks(context);
    const canvas = within(context.canvasElement);
    const entry = canvas.getByRole('article', { name: 'A security fix for the fleet agent' });
    await expect(within(entry).getByText('Security')).toBeVisible();
    await expect(within(entry).getAllByRole('listitem')).toHaveLength(2);
    const link = within(entry).getByRole('link', { name: 'Link to this section A security fix for the fleet agent' });
    link.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(link.ownerDocument.location.hash).toBe('#v4-1-3'));
  },
};

/** “What is new”, for people who did not ask for a version number. */
export const ChangelogFriendly: Story = { render: pin(() => friendly, <TandemChangelog />), play: landmarks };

/** The docs article under whatever kit the toolbar selects. */
export const DocsAnyKit: Story = { render: () => <MeridianDocs /> };

const technical = createKit({ language: 'technical', purpose: 'marketing' });
const friendly = createKit({ language: 'friendly', purpose: 'marketing', accent: '#E8590C' });
