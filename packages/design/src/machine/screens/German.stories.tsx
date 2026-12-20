'use client';

import { useState } from 'react';
import { I18nProvider } from 'react-aria-components';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Stack } from '../../react/layout/Layout';
import { MessagesProvider } from '../../react/messages/Messages';
import type { Messages } from '../../react/messages/catalogue';
import { AlarmBanner, HoldToConfirm, Readout, SetpointEditor, SoftKeyBar, StatusBar, TrendChart } from '../index';

export default {
  title: 'Machine/Screens/Localisation',
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta;

const messages = {
  machineStatus: {
    status: 'Maschinenstatus', connected: 'Verbunden', operator: 'Bedienperson',
    running: 'In Betrieb', stopped: 'Gestoppt', manual: 'Handbetrieb',
  },
  machineAlarm: {
    medium: 'Mittel', acknowledge: 'Quittieren', acknowledged: 'Quittiert', unacknowledged: 'Nicht quittiert',
    shelve: (minutes, locale) => minutes.toLocaleString(locale) + ' Min. zurückstellen',
    unshelve: 'Zurückstellung aufheben',
    shelvedUntil: time => 'Zurückgestellt bis ' + time,
    actionName: (action, source, message) => action + ' · ' + source + ' · ' + message,
    shelfName: (action, source, message) => action + ' · ' + source + ' · ' + message,
  },
  machineValue: {
    aboveLimit: 'Obergrenze überschritten', belowLimit: 'Untergrenze unterschritten',
    limits: (low, high, unit) => 'Grenzwerte ' + low + ' – ' + high + (unit ? ' ' + unit : ''),
    set: (value, unit) => 'Sollwert ' + value + ' ' + unit,
    latest: (value, unit, outside) => value + ' ' + unit + (outside ? ', außerhalb der Grenzwerte' : ''),
    summary: (latest, low, high, count, total, locale) =>
      latest + ', Minimum ' + low + ', Maximum ' + high + ', ' +
      count.toLocaleString(locale) + ' von ' + total.toLocaleString(locale) + ' Messwerten',
    samples: (count, locale) => 'Messwerte (' + count.toLocaleString(locale) + ')',
    table: name => 'Messwerte für ' + name,
    timeUtc: 'Zeit in UTC', value: unit => 'Wert (' + unit + ')',
  },
  machineInput: {
    keypad: 'Ziffernblock', sign: 'Vorzeichen wechseln', decimal: 'Dezimalkomma',
    clear: 'Leeren', delete: 'Löschen', deleteDigit: 'Letzte Ziffer löschen',
    increase: 'Erhöhen', decrease: 'Verringern', cancel: 'Verwerfen', confirm: 'Bestätigen',
    current: (value, unit) => 'Aktuell ' + value + ' ' + unit,
    lower: (value, unit) => 'Untergrenze erreicht bei ' + value + ' ' + unit,
    upper: (value, unit) => 'Obergrenze erreicht bei ' + value + ' ' + unit,
    range: (low, high, unit) => 'Bereich ' + low + ' bis ' + high + ' ' + unit,
    invalid: (low, high, unit) => 'Wert zwischen ' + low + ' und ' + high + ' ' + unit + ' eingeben',
    draft: (value, unit) => 'Eingabe ' + (value ? value + ' ' + unit : 'leer'),
  },
  holdToConfirm: {
    hold: label => label + ' · gedrückt halten', cancel: 'Abbrechen',
    confirm: label => label + ' bestätigen', release: 'Zum Bestätigen loslassen',
    duration: (seconds, locale) => seconds.toLocaleString(locale) + ' s gedrückt halten',
    keyboard: 'Eingabetaste, dann Tab zum Bestätigen',
    armed: (seconds, locale) => 'Mit Tab innerhalb von ' + seconds.toLocaleString(locale) + ' s bestätigen oder mit Esc abbrechen',
  },
  softKeyBar: { label: 'Funktionstasten' },
} satisfies Messages;

const samples = [76, 75.5, 75.3, 76, 77, 78.1, 78, 78.7, 79.6, 79.4, 80.5, 81.2, 82.3]
  .map((value, i) => [52200000 + i * 10000, value] as const);

function Mixer() {
  const [acknowledged, acknowledge] = useState(false);
  const [shelved, shelve] = useState(false);
  const [speed, setSpeed] = useState(48.5);
  const [stopped, stop] = useState(false);
  const [page, setPage] = useState('Steuerung');
  return (
    <div className="able-MachineScreen" lang="de">
      <StatusBar machine="Mischer 02" state={stopped ? 'stopped' : 'running'} connected mode="manual" user="Jana Weber" clock="14:32:00" />
      <main aria-label={page} key={page}>
        <Stack>
          <AlarmBanner alarm={{
            id: 'A-02', source: 'TT-102', message: 'Lagertemperatur zu hoch', priority: 'medium',
            time: '14:31:40', acknowledged, shelvedUntil: shelved ? '14:42:00' : undefined,
          }} onAcknowledge={() => acknowledge(true)} onShelve={() => shelve(true)} onUnshelve={() => shelve(false)} />
          <div className={page === 'Steuerung' ? 'able-MachineScreen-detail' : undefined}>
            <Stack gap="lg">
              <div className="able-MachinePanel">
                <Readout label="Wellendrehzahl" value={stopped ? 0 : speed} unit="U/min" setpoint={speed} />
              </div>
              <TrendChart label="Lagertemperatur" unit="°C" precision={1} samples={samples} limits={[70, 80]} priority="medium" />
            </Stack>
            {page === 'Steuerung' && <Stack gap="lg">
              <SetpointEditor label="Solldrehzahl" unit="U/min" step={0.5} value={speed} min={10} max={75}
                keypad strings={{ confirm: 'Übernehmen' }} isDisabled={stopped} onConfirm={setSpeed} />
              <HoldToConfirm label="Mischer stoppen" isDisabled={stopped} onConfirm={() => stop(true)} />
            </Stack>}
          </div>
        </Stack>
      </main>
      <SoftKeyBar current={page} keys={['Übersicht', 'Steuerung'].map(label =>
        ({ id: label, label, onPress: () => setPage(label) }))} />
    </div>
  );
}

/** Controller values stay numeric while the operator reads and edits German decimal notation. */
export const GermanMixer: StoryObj = {
  render: () => <I18nProvider locale="de-DE"><MessagesProvider messages={messages}><Mixer /></MessagesProvider></I18nProvider>,
  play: async ({ canvasElement }) => {
    const panel = within(canvasElement);
    const keyboard = userEvent.setup();
    const ack = panel.getByRole('button', { name: /Quittieren/ });
    const shelf = panel.getByRole('button', { name: /10 Min. zurückstellen/ });
    const field = panel.getByRole('spinbutton', { name: /Solldrehzahl/ });
    await expect(panel.getByRole('button', { name: 'Übernehmen' })).toBeDisabled();
    await expect(field).toHaveValue('48,5');
    await expect(panel.getByRole('status', { name: 'Lagertemperatur' })).toHaveTextContent('82,3');
    await expect(panel.getByRole('button', { name: 'Dezimalkomma' })).toHaveTextContent(',');
    await canvasElement.ownerDocument.fonts.ready;
    const main = panel.getByRole('main');
    await expect(main.scrollWidth).toBeLessThanOrEqual(main.clientWidth);
    const position = () => [ack, shelf, field].map(key => {
      const rect = key.getBoundingClientRect();
      return [rect.left, rect.top + main.scrollTop, rect.width, rect.height];
    });
    const before = position();
    await keyboard.tab();
    await expect(ack).toHaveFocus();
    await keyboard.keyboard('{Enter}');
    await expect(ack).toHaveAccessibleName(/Quittiert/);
    await expect(position()).toEqual(before);
    await keyboard.tab();
    await keyboard.keyboard('{Enter}');
    await expect(panel.getByRole('group', { name: 'TT-102' })).toHaveTextContent('Zurückgestellt bis');
    await expect(position()).toEqual(before);
  },
};
