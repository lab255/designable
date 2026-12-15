'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { Checkbox } from '../checkbox/Checkbox';
import { DatePicker } from '../date-picker/DatePicker';
import { TextField } from '../field/TextField';
import { Form, FormActions } from '../form/Form';
import { ErrorSummary, useErrorSummary } from './ErrorSummary';

const meta = {
  title: 'Components/ErrorSummary',
  component: ErrorSummary,
  args: {
    errors: [
      { field: 'email', message: 'Enter an email address like name@example.com.' },
      { field: 'day', message: 'Choose the day we should come.' },
    ],
  },
  decorators: [(Story) => <div style={{ inlineSize: 'min(26rem, 100vw - 5rem)' }}><Story /></div>],
} satisfies Meta<typeof ErrorSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const One: Story = { args: { errors: [{ field: 'email', message: 'Enter your email address.' }] } };

const onSubmit = fn((event: React.FormEvent) => event.preventDefault());

function Booking() {
  const { errors, formProps } = useErrorSummary();
  return (
    <Form {...formProps} aria-label="Booking" onSubmit={onSubmit}>
      <ErrorSummary errors={errors} />
      <TextField name="email" label="Email" isRequired errorMessage="Enter your email address." />
      <DatePicker name="day" label="Day" isRequired errorMessage="Choose the day we should come." />
      <Checkbox name="terms" isRequired errorMessage="Agree to the terms to book.">I agree to the terms</Checkbox>
      <FormActions><Button type="submit" variant="solid">Book</Button></FormActions>
    </Form>
  );
}

/** Journey: a failed submit lands on the summary, and each link lands in its field, whatever the control. With one problem left, it lands in that field. */
export const FromSummaryToField: Story = {
  tags: ['!autodocs'],
  render: () => <Booking />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    onSubmit.mockClear();
    const canvas = within(canvasElement);
    canvas.getByRole('button', { name: 'Book' }).focus();
    await userEvent.keyboard('{Enter}');
    const summary = await canvas.findByRole('group', { name: 'Fix 3 problems to continue' });
    await waitFor(() => expect(summary).toHaveFocus());
    const links = within(summary).getAllByRole('link');
    await expect(links.map((link) => link.textContent)).toEqual(['Enter your email address.', 'Choose the day we should come.', 'Agree to the terms to book.']);
    // Each link is a real one, to a field that exists, so it works without the script too.
    for (const link of links) await expect(document.getElementById(link.getAttribute('href')!.slice(1))).not.toBeNull();
    const { hash } = window.location;
    await userEvent.tab();
    await userEvent.tab();
    await expect(links[1]).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getAllByRole('spinbutton')[0]).toHaveFocus());
    links[2]!.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('checkbox')).toHaveFocus());
    await expect(window.location.hash).toBe(hash);
    await userEvent.keyboard(' ');
    links[0]!.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('textbox', { name: /Email/ })).toHaveFocus());
    await userEvent.keyboard('ada@example.com{Enter}');
    // One problem left: the summary still says so, but focus goes straight to the field.
    await expect(await canvas.findByRole('group', { name: 'Fix 1 problem to continue' })).toBeVisible();
    await waitFor(() => expect(canvas.getAllByRole('spinbutton')[0]).toHaveFocus());
    await expect(onSubmit).not.toHaveBeenCalled();
  },
};
