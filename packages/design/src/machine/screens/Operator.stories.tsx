'use client';

import { useEffect, useRef, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../../react/icon/Icon';
import { Grid, Stack } from '../../react/layout/Layout';
import { AlarmBanner, HoldToConfirm, Readout, SetpointEditor, SoftKeyBar, StatusBar } from '../index';

export default {
  title: 'Journeys/Machine',
  parameters: { layout: 'fullscreen' },
  tags: ['!autodocs'],
} satisfies Meta;

function Operator() {
  const [page, setPage] = useState('Control');
  const [alarm, setAlarm] = useState(false);
  const [acknowledged, acknowledge] = useState(false);
  const [speed, setSpeed] = useState(52);
  const [stopped, stop] = useState(false);
  const [changedAt, setChangedAt] = useState('14:31:00');
  const clock = stopped ? '14:32:12' : changedAt === '14:31:00' ? '14:32:09' : changedAt;
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => { if (stopped) result.current?.focus(); }, [stopped]);
  useEffect(() => {
    const timer = window.setTimeout(() => setAlarm(true), 350);
    return () => window.clearTimeout(timer);
  }, []);
  return (
    <div className="able-MachineScreen">
      <StatusBar machine="Mixer 02" connected state={stopped ? 'stopped' : 'running'} clock={clock} mode="manual" user="Mei Chen" />
      <main key={page} aria-label={page}>
        <Stack>
          <AlarmBanner inert={!alarm} style={{ visibility: alarm ? undefined : 'hidden' }} alarm={{
            id: 'A-02', priority: 'high', time: '14:32:09', source: 'TT-102', message: 'Bearing temperature high', acknowledged,
          }} onAcknowledge={() => acknowledge(true)} />
          <Grid minColumnWidth="17rem" align="start" style={{ maxInlineSize: '60rem', width: '100%', marginInline: 'auto' }}>
            {page === 'Control' && <SetpointEditor label="Shaft speed" value={speed} min={10} max={75} unit="rpm" keypad onConfirm={value => { setSpeed(value); setChangedAt('14:32:10'); }} isDisabled={stopped} />}
            <Stack gap="lg">
              <div className="able-MachinePanel">
                <Readout label="Actual speed" value={stopped ? 0 : speed} unit="rpm" setpoint={speed} />
              </div>
              {page === 'Control' && <HoldToConfirm label="stop mixer" onConfirm={() => stop(true)} isDisabled={stopped} />}
              <div className="able-MachineScreen-confirm" role="status" ref={result} tabIndex={-1} aria-label="Controller" aria-live="polite" aria-atomic="true">
                <Icon name="check" />
                {stopped ? 'Mixer stopped' : 'Speed set to ' + speed + ' rpm'}
                <time>{stopped ? clock : changedAt}</time>
              </div>
            </Stack>
          </Grid>
        </Stack>
      </main>
      <SoftKeyBar current={page} keys={['Overview', 'Control'].map(label =>
        ({ id: label, label, onPress: () => setPage(label) }))} />
    </div>
  );
}

/** Acknowledge the new alarm, use the keypad to change the requested speed and hold Space to stop. */
export const AlarmResponse: StoryObj = {
  render: () => <Operator />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const operator = userEvent.setup();
    const alert = await canvas.findByRole('alert');
    await expect(alert).toHaveTextContent('Bearing temperature high');
    await expect(alert).toHaveTextContent('Unacknowledged');
    await operator.tab();
    const ack = canvas.getByRole('button', { name: /Acknowledge TT-102/ });
    await expect(ack).toHaveFocus();
    await operator.keyboard('{Enter}');
    await expect(canvas.queryByRole('alert')).toBeNull();
    await expect(canvas.getByRole('group', { name: 'TT-102' })).toHaveTextContent('Acknowledged');
    await expect(ack).toHaveFocus();

    await operator.tab();
    const input = canvas.getByRole('spinbutton', { name: /Shaft speed/ });
    await expect(input).toHaveFocus();
    await operator.keyboard('{ArrowUp}');
    await operator.tab();
    await expect(canvas.getByRole('button', { name: 'Confirm' })).toHaveFocus();
    await operator.tab();
    await operator.tab();
    const keypad = within(canvas.getByRole('group', { name: 'Numeric keypad' }));
    await expect(keypad.getByRole('button', { name: '7' })).toHaveFocus();
    await operator.keyboard('{Delete}{ArrowDown}{Enter}{ArrowRight}{Enter}');
    await expect(input).toHaveValue('45');
    const controller = canvas.getByRole('status', { name: 'Controller' });
    await expect(controller).toHaveAttribute('aria-live', 'polite');
    await expect(controller).toHaveTextContent('Speed set to 52 rpm');
    await operator.tab({ shift: true });
    await operator.tab({ shift: true });
    await expect(canvas.getByRole('button', { name: 'Confirm' })).toHaveFocus();
    await operator.keyboard('{Enter}');
    await expect(controller).toHaveTextContent('Speed set to 45 rpm');
    await expect(input).toHaveFocus();

    for (let i = 0; i < 3; i++) await operator.tab();
    const hold = canvas.getByRole('button', { name: 'Hold to stop mixer' });
    await expect(hold).toHaveFocus();
    await operator.keyboard('[Space>]');
    await waitFor(() => expect(hold).toHaveAccessibleDescription('Release to confirm'), { timeout: 3500 });
    await expect(controller).toHaveTextContent('Speed set to 45 rpm');
    await operator.keyboard('[/Space]');
    await expect(controller).toHaveTextContent('Mixer stopped');
    await expect(controller).toHaveFocus();
    await expect(canvas.getByRole('status', { name: 'Actual speed' })).toHaveTextContent('0 rpm');
  },
};

export const TechnicalAlarmResponse: StoryObj = {
  ...AlarmResponse,
  globals: { language: 'technical', purpose: 'machine' },
};
