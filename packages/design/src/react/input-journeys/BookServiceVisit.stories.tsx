'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { DateFormatter, isWeekend, parseDate, Time, type CalendarDate } from '@internationalized/date';
import { useEffect, useRef, useState } from 'react';
import type { FieldErrorRenderProps } from 'react-aria-components';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { TextField } from '../field/TextField';
import { Form, FormActions, FormSection } from '../form/Form';
import { DateRangePicker, ErrorSummary, FileUpload, I18nProvider, TextArea, TimeField, useErrorSummary, useFileUpload, type DateRangeValue } from '../inputs';
import { Stack } from '../layout/Layout';
import { Heading, Text } from '../text/Text';

export default { title: 'Journeys/Book a service visit', tags: ['!autodocs'] } satisfies Meta;

// A fixed "today", so the story reads the same every day of the year.
const today = parseDate('2026-03-09');
const opens = new Time(8);
const closes = new Time(17);

const presets = [
  { label: 'This week', value: { start: today, end: today.add({ days: 4 }) } },
  { label: 'Next week', value: { start: today.add({ days: 7 }), end: today.add({ days: 11 }) } },
  { label: 'Any day this month', value: { start: today, end: parseDate('2026-03-31') } },
];

const whenMissing = (message: string) => ({ validationDetails, validationErrors }: FieldErrorRenderProps) =>
  validationDetails.valueMissing ? message : validationErrors.join(' ');

interface Booking { days: string; time: string; email: string }

function BookVisit() {
  const { errors, formProps } = useErrorSummary();
  const [days, setDays] = useState<DateRangeValue | null>(null);
  const [time, setTime] = useState<Time | null>(null);
  const [booking, setBooking] = useState<Booking | null>(null);
  const confirmation = useRef<HTMLHeadingElement>(null);
  const uploads = useFileUpload({
    upload: async (_file, { onProgress, signal }) => {
      for (let percent = 0; percent <= 100; percent += 20) {
        await new Promise((resolve) => setTimeout(resolve, 40));
        if (signal.aborted) return;
        onProgress(percent);
      }
    },
  });

  useEffect(() => { if (booking) confirmation.current?.focus(); }, [booking]);

  if (booking) {
    return (
      <Stack gap="xs" style={{ inlineSize: '100%', maxInlineSize: '32rem' }}>
        <Heading ref={confirmation} tabIndex={-1} level={1} role="title2">Visit requested</Heading>
        <Text as="p" tone="secondary">
          We will come on a day between {booking.days}, from {booking.time}. The exact day is on its way to {booking.email}.
        </Text>
      </Stack>
    );
  }

  return (
    <Stack gap="xl" style={{ inlineSize: '100%', maxInlineSize: '32rem' }}>
      <Stack gap="xxs">
        <Heading level={1} role="title2">Book a service visit</Heading>
        <Text as="p" tone="secondary">Conveyor C-14, Northfield. Covered by your service plan.</Text>
      </Stack>
      <Form
        {...formProps}
        aria-label="Book a service visit"
        onSubmit={(event) => {
          event.preventDefault();
          const format = new DateFormatter('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
          setBooking({
            days: format.formatRange((days!.start as CalendarDate).toDate('UTC'), (days!.end as CalendarDate).toDate('UTC')).replace(/\s*–\s*/, ' and '),
            time: time!.toString().slice(0, 5),
            email: String(new FormData(event.currentTarget).get('email')),
          });
        }}
      >
        <ErrorSummary errors={errors} />

        <FormSection title="When" description="Give us a few days to choose from and we will confirm one of them.">
          <DateRangePicker
            label="Days that suit you"
            description="At least two weekdays."
            startName="from"
            endName="to"
            value={days}
            onChange={setDays}
            presets={presets}
            minValue={today}
            maxValue={today.add({ months: 3 })}
            isRequired
            validate={(range) => {
              if (!range?.start || !range.end) return null;
              let weekdays = 0;
              for (let day = range.start; day.compare(range.end) <= 0; day = day.add({ days: 1 })) if (!isWeekend(day, 'en-GB')) weekdays += 1;
              return weekdays < 2 ? 'Choose a range with at least two weekdays in it.' : null;
            }}
            errorMessage={whenMissing('Choose the days we could come.')}
          />
          <TimeField
            name="time"
            label="Earliest time"
            description="Engineers are on the road from 08:00 to 17:00."
            value={time}
            onChange={setTime}
            minValue={opens}
            maxValue={closes}
            isRequired
            errorMessage={({ validationDetails }) => (validationDetails.valueMissing ? 'Enter the earliest time we can arrive.' : 'Enter a time from 08:00 to 17:00.')}
          />
        </FormSection>

        <FormSection title="What is wrong">
          <TextArea name="fault" label="Describe the fault" characterLimit={400} isRequired errorMessage={whenMissing('Describe what the machine is doing.')} />
          <FileUpload
            {...uploads}
            name="photos"
            label="Photo of the fault"
            description="JPG or PNG, up to 10 MB each. Up to 3."
            accept={['image/jpeg', 'image/png']}
            maxSize={10_000_000}
            maxFiles={3}
            isRequired
            errorMessage="Add a photo so the engineer brings the right parts."
          />
        </FormSection>

        <FormSection title="Contact">
          <TextField
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            isRequired
            errorMessage={({ validationDetails }) => (validationDetails.valueMissing ? 'Enter your email address.' : 'Enter an email address like name@example.com.')}
          />
        </FormSection>

        <FormActions>
          <Button type="submit" variant="solid">Request visit</Button>
        </FormActions>
      </Form>
    </Stack>
  );
}

const render = () => <I18nProvider locale="en-GB"><BookVisit /></I18nProvider>;

/** The form at rest. */
export const Start: StoryObj = { render };

/** A failed submit: the summary, and each field with the same message. */
export const WithProblems: StoryObj = {
  render,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    within(canvasElement).getByRole('button', { name: 'Request visit' }).focus();
    await userEvent.keyboard('{Enter}');
  },
};

/**
 * A visit booked without the mouse. The first attempt misses the time, the
 * photo and gets the email wrong. The summary takes focus, names each
 * problem, and its links lead to the field, whichever kind of control it is.
 */
export const BookByKeyboard: StoryObj = {
  render,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const active = () => canvasElement.ownerDocument.activeElement;

    // Days: typed, day first. Nothing has to be picked from a calendar.
    const days = canvas.getByRole('group', { name: /Days that suit you/ });
    await userEvent.tab();
    await expect(canvas.getByRole('spinbutton', { name: /day, Start Date, Days that suit you/i })).toHaveFocus();
    await userEvent.keyboard('1403202615032026');
    await expect(days).toHaveTextContent('14/03/2026–15/03/2026');
    await userEvent.tab();
    await expect(active()).toHaveAccessibleName(/Calendar.*Days that suit you/);

    // That is a weekend, and the field says so on leaving it.
    await userEvent.tab();
    await expect(await canvas.findByText('Choose a range with at least two weekdays in it.')).toBeVisible();

    // Skip the time, describe the fault, skip the photo, mistype the email.
    const fault = canvas.getByRole('textbox', { name: /Describe the fault/ });
    while (active() !== fault) await userEvent.tab();
    await userEvent.keyboard('The belt stops after about ten minutes and the drive shows E14.');
    const choose = canvas.getByRole('button', { name: 'Choose files' });
    await userEvent.tab();
    await expect(choose).toHaveFocus();
    const email = canvas.getByRole('textbox', { name: /Email/ });
    await userEvent.tab();
    await expect(email).toHaveFocus();
    await userEvent.keyboard('ada.example.com{Enter}');

    // Refused. Focus is on the summary, which lists four problems in page order.
    let summary = await canvas.findByRole('group', { name: 'Fix 4 problems to continue' });
    await waitFor(() => expect(summary).toHaveFocus());
    await expect(within(summary).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Choose a range with at least two weekdays in it.',
      'Enter the earliest time we can arrive.',
      'Add a photo so the engineer brings the right parts.',
      'Enter an email address like name@example.com.',
    ]);

    // First link: to the days. This time open the calendar and take a preset.
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(days.contains(active())).toBe(true));
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    const choices = await page.findByRole('radiogroup', { name: 'Suggested ranges' });
    await waitFor(() => expect(active()?.closest('[role="application"]')).not.toBeNull());
    while (!choices.contains(active())) await userEvent.tab({ shift: true });
    const nextWeek = within(choices).getByRole('radio', { name: 'Next week' });
    while (active() !== nextWeek) await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(page.queryByRole('dialog')).not.toBeInTheDocument());
    await expect(days).toHaveTextContent('16/03/2026–20/03/2026');

    // On to the time, then the photo. The file picker belongs to the browser, so the file is handed over here.
    const hour = canvas.getByRole('spinbutton', { name: /hour, Earliest time/ });
    while (active() !== hour) await userEvent.tab();
    await userEvent.keyboard('0930');
    await userEvent.upload(canvasElement.querySelector<HTMLInputElement>('input[type="file"]')!, new File([new Uint8Array(4000)], 'drive-display.jpg', { type: 'image/jpeg' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Remove drive-display.jpg' })).toBeVisible(), { timeout: 3000 });

    // One problem was left on purpose: the next attempt names only that one.
    const submit = canvas.getByRole('button', { name: 'Request visit' });
    while (active() !== submit) await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    summary = await canvas.findByRole('group', { name: 'Fix 1 problem to continue' });
    await waitFor(() => expect(summary).toHaveFocus());
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(email).toHaveFocus());
    await expect(email).toHaveValue('ada.example.com');
    await userEvent.keyboard('{Control>}a{/Control}ada@example.com{Enter}');

    const done = await canvas.findByRole('heading', { name: 'Visit requested' });
    await waitFor(() => expect(done).toHaveFocus());
    await expect(canvas.getByText(/16 and 20 March, from 09:30/)).toHaveTextContent('ada@example.com');
  },
};
