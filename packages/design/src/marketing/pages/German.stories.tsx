import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { ButtonLink } from '../../react/button/Button';
import { I18nProvider } from '../../react/inputs';
import { Container } from '../../react/layout/Layout';
import type { MessageCatalogue } from '../../react/messages/catalogue';
import { MessagesProvider } from '../../react/messages/Messages';
import { MeridianMark } from '../__fixtures__/brands';
import { meridianLogos } from '../__fixtures__/logos';
import {
  Article, Callout, ChangelogEntry, CodeBlock, ComparisonTable, Contents, Footnote, FootnoteRef, Footnotes, LogoCloud, PrevNext,
  PricingTable, Prose, ProseHeading, Quote, SiteFooter, SiteHeader, Stat, StatBand, Testimonial, Testimonials, type BillingPeriod,
} from '../index';

/** Everything the marketing family says itself. The type makes a missing key an error. */
const de = {
  callout: { note: 'Hinweis', tip: 'Tipp', warning: 'Warnung' },
  changelog: { added: 'Hinzugefügt', changed: 'Geändert', fixed: 'Behoben', removed: 'Entfernt', security: 'Sicherheit', breaking: 'Inkompatibel' },
  codeBlock: {
    block: 'Codebeispiel',
    blockIn: (language) => `Codebeispiel, ${language}`,
    copy: 'Kopieren',
    copied: 'In die Zwischenablage kopiert',
    failed: 'Der Browser hat das Kopieren nicht erlaubt. Der Code ist markiert, sodass Sie ihn selbst kopieren können.',
    highlighted: (lines) => `Hervorgehobene Zeilen: ${lines.join(', ')}`,
  },
  comparisonTable: { feature: 'Funktion', included: 'Enthalten', notIncluded: 'Nicht enthalten', switcher: 'Angezeigter Tarif' },
  contents: { label: 'Auf dieser Seite' },
  marquee: {
    pause: 'Anhalten',
    pauseHint: 'Zum Anhalten tippen oder die Leertaste drücken.',
    resumeHint: 'Angehalten. Zum Fortsetzen tippen oder die Leertaste drücken.',
  },
  prevNext: { label: 'Weitere Seiten', previous: 'Vorherige Seite', next: 'Nächste Seite' },
  pricingTable: { period: 'Abrechnungszeitraum', monthly: 'Monatlich', yearly: 'Jährlich' },
  prose: {
    linkToSection: 'Link zu diesem Abschnitt',
    footnote: (number, locale) => `Fußnote ${number.toLocaleString(locale)}`,
    footnotes: 'Fußnoten',
    backToText: 'Zurück zum Text',
  },
  siteHeader: { skip: 'Zum Hauptinhalt springen', nav: 'Hauptnavigation', menu: 'Menü', closeMenu: 'Menü schließen' },
  testimonial: { one: 'Kundenstimme', many: 'Kundenstimmen' },
} satisfies Pick<
  MessageCatalogue,
  'callout' | 'changelog' | 'codeBlock' | 'comparisonTable' | 'contents' | 'marquee' | 'prevNext' | 'pricingTable' | 'prose' | 'siteHeader' | 'testimonial'
>;

const meta = {
  title: 'Marketing/Pages/German',
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

function Pricing() {
  const [period, setPeriod] = useState<BillingPeriod>('yearly');
  return (
    <>
      <PricingTable
        title="Bezahlen Sie nur genutzte Achsen"
        currency="EUR"
        labels={{ saving: '17 % gespart' }}
        onPeriodChange={setPeriod}
        note="Alle Preise zuzüglich Umsatzsteuer."
        plans={[
          { id: 'werkbank', name: 'Werkbank', description: 'Für eine einzelne Maschine im Labor.', price: { monthly: 0, yearly: 0 }, unit: 'pro Achse / Monat', features: ['Bis zu 4 Achsen', 'Unterstützung durch die Community'], action: { label: 'Kostenlos beginnen', href: '#werkbank' } },
          { id: 'linie', name: 'Linie', description: 'Für Maschinen, die nicht stillstehen dürfen.', price: { monthly: 1800, yearly: 1500 }, unit: 'pro Achse / Monat', featuresLabel: 'Alles aus Werkbank und', features: ['Unbegrenzte Achsenanzahl', 'Signierte Fernaktualisierungen'], action: { label: '30 Tage unverbindlich testen', href: '#linie' }, featured: true, badge: 'Am beliebtesten' },
          { id: 'werk', name: 'Werk', description: 'Für regulierte Standorte und große Flotten.', price: 'Individuell', unit: 'Jahresvertrag', featuresLabel: 'Alles aus Linie und', features: ['Steuerungsebene im eigenen Rechenzentrum'], action: { label: 'Beratungsgespräch vereinbaren', href: '#werk' } },
        ]}
      />
      <ComparisonTable
        title="Tarife im Vergleich"
        caption="Vergleich der Meridian-Tarife"
        padding="compact"
        currency="EUR"
        period={period}
        stickyOffset="0px"
        plans={[
          { id: 'werkbank', name: 'Werkbank', price: { monthly: 0, yearly: 0 }, unit: 'pro Achse', action: { label: 'Beginnen', href: '#werkbank' } },
          { id: 'linie', name: 'Linie', price: { monthly: 1800, yearly: 1500 }, unit: 'pro Achse', action: { label: 'Testen', href: '#linie' }, featured: true, badge: 'Am beliebtesten' },
          { id: 'werk', name: 'Werk', price: 'Individuell', unit: 'Jahresvertrag', action: { label: 'Kontakt', href: '#werk' } },
        ]}
        groups={[{
          title: 'Betrieb',
          rows: [
            { feature: 'Geschwindigkeitsüberwachung', description: 'Mit 512 vorausberechneten Bahnsegmenten', values: { werkbank: true, linie: true, werk: true } },
            { feature: 'Fernaktualisierungen', values: { werkbank: false, linie: true, werk: true } },
            { feature: 'Reaktionszeit', values: { werkbank: 'Community', linie: 'Ein Arbeitstag', werk: 'Eine Stunde' } },
          ],
        }]}
      />
    </>
  );
}

function GermanPage() {
  return (
    <I18nProvider locale="de-DE">
      <MessagesProvider messages={de}>
        <div lang="de">
          <SiteHeader
            brand={<MeridianMark />}
            brandLabel="Meridian, Startseite"
            brandHref="#"
            skipTo="#main"
            items={[
              { label: 'Plattform', href: '#plattform' },
              { label: 'Dokumentation', href: '#doku', current: true },
              { label: 'Preise', href: '#preise' },
              { label: 'Änderungsprotokoll', href: '#protokoll' },
            ]}
            actions={<ButtonLink href="#start" variant="solid" size="small">Jetzt beginnen</ButtonLink>}
          />
          <main id="main">
            <Container>
              <Article
                title="Die erste Bewegung planen"
                lead="Steuerung aufspielen, eine Achse beschreiben und auf der Werkbank eine geplante Bewegung ausführen."
                contents={<Contents items={[{ id: 'de-vorher', label: 'Bevor Sie beginnen' }, { id: 'de-achse', label: 'Geschwindigkeitsbegrenzungen festlegen' }, { id: 'v4-2-0-de', label: 'Was sich geändert hat' }]} />}
                footer={<PrevNext previous={{ title: 'Was Meridian ist', href: '#was' }} next={{ title: 'Eine Achse abstimmen', href: '#abstimmen' }} />}
              >
                <Prose>
                  <ProseHeading id="de-vorher">Bevor Sie beginnen</ProseHeading>
                  <Callout tone="warning" title="Der Motor dreht sich"><p>Halten Sie die Welle bis zum letzten Schritt frei.</p></Callout>
                  <Callout tone="note"><p>Der Not-Halt ist mit dem Antrieb verdrahtet.</p></Callout>
                  <Callout tone="tip"><p>Zeichnen Sie anfangs jede Bewegung auf.</p></Callout>
                  <ProseHeading id="de-achse">Geschwindigkeitsbegrenzungen festlegen</ProseHeading>
                  <p>Grenzwerte sind Zusagen, keine Ziele.<FootnoteRef id="de-fn" number={1} /></p>
                  <CodeBlock language="TOML" lineNumbers highlight={[1, [2, 3]]} code={'[axis.x]\ndrive = "ethercat:1"\ntravel = 10.0'} />
                  <Footnotes><Footnote id="de-fn">Eine Bewegung außerhalb der Grenzwerte wird abgelehnt, bevor sich etwas dreht.</Footnote></Footnotes>
                </Prose>
                <ChangelogEntry
                  id="v4-2-0-de"
                  version="4.2.0"
                  date="2026-12-03"
                  title="Was sich geändert hat"
                  changes={[
                    { kind: 'breaking', description: 'Bewegungen außerhalb der Grenzwerte werden abgelehnt.' },
                    { kind: 'added', description: 'Aufzeichnungen lassen sich als CSV exportieren.' },
                    { kind: 'changed', description: 'Die Referenzfahrt ist langsamer.' },
                    { kind: 'fixed', description: 'Der Endschalter wird beim Einschalten richtig gelesen.' },
                    { kind: 'removed', description: 'Das alte Dateiformat wird nicht mehr gelesen.' },
                    { kind: 'security', description: 'Aktualisierungen werden vor der Installation geprüft.' },
                  ]}
                />
              </Article>
            </Container>
            <LogoCloud title="Im Einsatz auf Produktionslinien bei" layout="marquee">{meridianLogos}</LogoCloud>
            <StatBand>
              <Stat value={12480} label="Maschinen im Produktionsbetrieb" />
              <Stat value={99.995} suffix=" %" label="Verfügbarkeit der Laufzeitumgebung" />
            </StatBand>
            <Testimonial author="Ingrid Solheim" role="Leitung Steuerungstechnik">Seit März hat die Linie keinen Takt verpasst.</Testimonial>
            <Testimonials>
              {[
                <Quote key="a" author="Jonas Weber" role="Instandhaltung">Fehlersuche dauert jetzt Minuten statt Tage.</Quote>,
                <Quote key="b" author="Mara Lindt" role="Automatisierungstechnik">Wir aktualisieren alle Anlagen gemeinsam.</Quote>,
              ]}
            </Testimonials>
            <Pricing />
          </main>
          <SiteFooter brand={<MeridianMark />} groups={[{ title: 'Unternehmen', links: [{ label: 'Datenschutzerklärung', href: '#datenschutz' }, { label: 'Barrierefreiheit', href: '#barrierefreiheit' }] }]} legal="© 2026 Meridian Motion AS." />
        </div>
      </MessagesProvider>
    </I18nProvider>
  );
}

/** A whole page in German: the words from one catalogue, the dates, figures and prices from the locale. */
export const Translated: Story = {
  render: () => <GermanPage />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('link', { name: 'Zum Hauptinhalt springen' })).toBeInTheDocument();
    await expect(canvas.getByRole('navigation', { name: 'Auf dieser Seite' })).toBeInTheDocument();
    await expect(canvas.getByRole('navigation', { name: 'Weitere Seiten' })).toHaveTextContent(/Vorherige Seite.*Nächste Seite/);
    await expect(canvas.getByRole('link', { name: 'Link zu diesem Abschnitt Bevor Sie beginnen' })).toBeInTheDocument();
    for (const name of ['Hinweis', 'Tipp', 'Warnung']) await expect(canvas.getByRole('note', { name })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Fußnote 1' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Zurück zum Text' })).toBeVisible();
    await expect(canvas.getByRole('heading', { name: 'Fußnoten' })).toBeVisible();
    const code = canvas.getByRole('group', { name: 'Codebeispiel, TOML' });
    await expect(code).toHaveAccessibleDescription('Hervorgehobene Zeilen: 1, 2–3');
    await expect(canvas.getByText('3. Dezember 2026')).toBeVisible();
    for (const kind of Object.values(de.changelog)) await expect(canvas.getByText(kind)).toBeVisible();
    for (const name of ['Kundenstimme', 'Kundenstimmen']) await expect(canvas.getByRole('region', { name })).toBeInTheDocument();
    // Figures follow the locale: a point for thousands, a comma for decimals.
    await expect(canvas.getAllByText('12.480')[0]).toBeInTheDocument();
    await expect(canvasElement).toHaveTextContent('99,995');

    // The copy button holds room for its longer answer, so nothing moves when it changes.
    const copy = canvas.getByRole('button', { name: 'Kopieren' });
    const before = copy.getBoundingClientRect().width;
    const real = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async () => {} } });
    try {
      await userEvent.click(copy);
      await waitFor(() => expect(copy).toHaveAccessibleName('In die Zwischenablage kopiert'));
      await expect(copy.getBoundingClientRect().width).toBe(before);
    } finally {
      if (real) Object.defineProperty(navigator, 'clipboard', real);
      else delete (navigator as { clipboard?: unknown }).clipboard;
    }

    const period = canvas.getByRole('radiogroup', { name: 'Abrechnungszeitraum' });
    const width = period.getBoundingClientRect().width;
    await userEvent.click(within(period).getByRole('radio', { name: 'Monatlich' }));
    await expect(period.getBoundingClientRect().width).toBe(width);
    const table = canvas.getByRole('table', { name: 'Vergleich der Meridian-Tarife' });
    await expect(table).toHaveTextContent('1.800');
    await expect(within(table).getAllByRole('img', { name: 'Enthalten' }).length).toBeGreaterThan(0);

    const menu = canvas.queryByRole('button', { name: 'Menü' });
    if (menu) {
      await userEvent.click(menu);
      const body = within(canvasElement.ownerDocument.body);
      const dialog = await body.findByRole('dialog', { name: 'Menü' });
      await expect(within(dialog).getByRole('navigation', { name: 'Hauptnavigation' })).toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'Menü schließen' }));
      await waitFor(() => expect(body.queryByRole('dialog')).not.toBeInTheDocument());
    }
    // Leave the page as a reader finds it.
    (canvasElement.ownerDocument.activeElement as HTMLElement | null)?.blur();
    canvasElement.ownerDocument.defaultView?.scrollTo(0, 0);
  },
};
