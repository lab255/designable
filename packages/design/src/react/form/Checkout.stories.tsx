'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useRef, useState } from 'react';
import type { FieldErrorRenderProps } from 'react-aria-components';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { Checkbox } from '../checkbox/Checkbox';
import { ErrorSummary, useErrorSummary } from '../error-summary/ErrorSummary';
import { RequiredNote } from '../field/Field';
import { TextField } from '../field/TextField';
import { Divider, Grid, Inline, Stack } from '../layout/Layout';
import { ListBoxItem } from '../listbox/ListBox';
import { NumberField } from '../number-field/NumberField';
import { Radio, RadioGroup } from '../radio/Radio';
import { Select } from '../select/Select';
import { Heading, Text } from '../text/Text';
import { Form, FormActions, FormSection } from './Form';

export default { title: 'Journeys/Checkout', tags: ['!autodocs'] } satisfies Meta;

const unitPrice = 24.5;
const delivery = { standard: 0, express: 12 };
const money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
const digits = (value: string) => value.replace(/\D/g, '');

/** One message for an empty required field; the constraint's own message for anything else. */
const whenMissing = (message: string) => ({ validationDetails, validationErrors }: FieldErrorRenderProps) =>
  validationDetails.valueMissing ? message : validationErrors.join(' ');

function Line({ label, amount, total }: { label: string; amount: string; total?: boolean }) {
  return (
    <Inline justify="between" align="baseline" gap="md">
      <Text as="dt" role={total ? 'headline' : 'body'} tone={total ? 'primary' : 'secondary'}>{label}</Text>
      <Text as="dd" role={total ? 'title3' : 'body'} numeric>{amount}</Text>
    </Inline>
  );
}

function Checkout() {
  const [quantity, setQuantity] = useState(2);
  const [speed, setSpeed] = useState<keyof typeof delivery>('standard');
  const { errors, formProps } = useErrorSummary();
  const [receipt, setReceipt] = useState('');
  const confirmation = useRef<HTMLHeadingElement>(null);
  const total = money.format(quantity * unitPrice + delivery[speed]);

  // The form is gone once the order is placed, so focus goes to what replaced it.
  useEffect(() => {
    if (receipt) confirmation.current?.focus();
  }, [receipt]);

  if (receipt) {
    return (
      <Stack gap="xs" style={{ inlineSize: '100%', maxInlineSize: '30rem' }}>
        <Heading ref={confirmation} tabIndex={-1} level={1} role="title2">Order placed</Heading>
        <Text as="p" tone="secondary">
          {quantity} M6 brackets, {speed} delivery, {total} paid. We have sent a receipt to {receipt}.
        </Text>
      </Stack>
    );
  }

  return (
    <Stack gap="xl" style={{ inlineSize: '100%', maxInlineSize: '30rem' }}>
      <Stack gap="xxs">
        <Heading level={1} role="title2">Checkout</Heading>
        <Text as="p" tone="secondary">M6 bracket, anodised. {money.format(unitPrice)} each.</Text>
      </Stack>
      <Form
        aria-label="Checkout"
        {...formProps}
        onSubmit={(event) => {
          event.preventDefault();
          setReceipt(String(new FormData(event.currentTarget).get('email')));
        }}
      >
        <ErrorSummary errors={errors} />
        <RequiredNote />

        <FormSection title="Order">
          <NumberField name="quantity" label="Quantity" value={quantity} onChange={setQuantity} minValue={1} maxValue={12} description="Up to 12 per order." />
          <RadioGroup name="speed" label="Delivery" variant="card" value={speed} onChange={(value) => setSpeed(value as keyof typeof delivery)}>
            <Radio value="standard" description="3 to 5 working days. Free.">Standard</Radio>
            <Radio value="express" description={`Next working day. ${money.format(delivery.express)}.`}>Express</Radio>
          </RadioGroup>
        </FormSection>

        <FormSection title="Contact" description="Where we send the receipt and delivery updates.">
          <TextField
            name="email"
            type="email"
            label="Email"
            autoComplete="email"
            isRequired
            errorMessage={({ validationDetails }) =>
              validationDetails.valueMissing ? 'Enter your email address.' : 'Enter an email address like name@example.com.'}
          />
        </FormSection>

        <FormSection title="Delivery address">
          <TextField name="name" label="Full name" autoComplete="name" isRequired errorMessage="Enter the name of the person receiving the order." />
          <TextField name="street" label="Street address" autoComplete="address-line1" isRequired errorMessage="Enter the street address." />
          <Grid minColumnWidth="8rem" gap="control">
            <TextField name="city" label="Town or city" autoComplete="address-level2" isRequired errorMessage="Enter the town or city." />
            <TextField name="postcode" label="Postcode" autoComplete="postal-code" isRequired errorMessage="Enter the postcode." />
          </Grid>
          <Select name="country" label="Country" placeholder="Choose a country" autoComplete="country" isRequired errorMessage="Choose where we are delivering to.">
            <ListBoxItem id="DE">Germany</ListBoxItem>
            <ListBoxItem id="IE">Ireland</ListBoxItem>
            <ListBoxItem id="NL">Netherlands</ListBoxItem>
            <ListBoxItem id="GB">United Kingdom</ListBoxItem>
          </Select>
        </FormSection>

        <FormSection title="Payment">
          <TextField
            name="card"
            label="Card number"
            inputMode="numeric"
            autoComplete="cc-number"
            isRequired
            validate={(value) => (value && digits(value).length !== 16 ? 'Enter the 16 digits on the front of your card.' : null)}
            errorMessage={whenMissing('Enter your card number.')}
          />
          <Grid minColumnWidth="8rem" gap="control">
            <TextField
              name="expiry"
              label="Expiry"
              placeholder="MM/YY"
              inputMode="numeric"
              autoComplete="cc-exp"
              isRequired
              validate={(value) => (value && !/^(0[1-9]|1[0-2])\s?\/\s?\d{2}$/.test(value) ? 'Enter the expiry as month and year, like 09/29.' : null)}
              errorMessage={whenMissing('Enter the expiry date.')}
            />
            <TextField
              name="cvc"
              label="Security code"
              inputMode="numeric"
              autoComplete="cc-csc"
              isRequired
              validate={(value) => (value && !/^\d{3,4}$/.test(value) ? 'Enter the 3 or 4 digits on the back of your card.' : null)}
              errorMessage={whenMissing('Enter the security code.')}
            />
          </Grid>
        </FormSection>

        <Checkbox name="terms" value="agreed" isRequired errorMessage="Agree to the terms of sale to place the order.">
          I agree to the terms of sale
        </Checkbox>
        {/* What it comes to, directly above the button that spends it. */}
        <Divider />
        <Stack as="dl" gap="xs" style={{ margin: 0 }}>
          <Line label={`${quantity} M6 brackets`} amount={money.format(quantity * unitPrice)} />
          <Line label={speed === 'express' ? 'Express delivery' : 'Standard delivery'} amount={delivery[speed] ? money.format(delivery[speed]) : 'Free'} />
          <Line label="Total" amount={total} total />
        </Stack>
        <FormActions align="fill">
          <Button type="submit" variant="solid" size="large">Pay {total}</Button>
        </FormActions>
      </Form>
    </Stack>
  );
}

/**
 * A checkout completed without touching the mouse. Four things go wrong: a
 * mistyped email, a skipped country, a card number cut short and the terms
 * left unticked. Each failed attempt lands on a summary that counts what is
 * left and links to it; following a link puts focus in the field, where its
 * message is read out with its label.
 */
export const PayByKeyboard: StoryObj = {
  render: () => <Checkout />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);
    const email = await canvas.findByRole('textbox', { name: /Email/ });
    const country = canvas.getByRole('button', { name: /Country/ });
    const card = canvas.getByRole('textbox', { name: /Card number/ });
    const terms = canvas.getByRole('checkbox', { name: /terms of sale/ });
    const pay = canvas.getByRole('button', { name: /^Pay/ });

    // The order: one more bracket, sent express. The price on the button follows.
    await userEvent.tab();
    await expect(canvas.getByRole('textbox', { name: 'Quantity' })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Standard' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(canvas.getByRole('radio', { name: 'Express' })).toBeChecked();
    await expect(pay).toHaveAccessibleName('Pay £85.50');

    // Filling in, with the mistakes.
    await userEvent.tab();
    await expect(email).toHaveFocus();
    await userEvent.keyboard('ada.example.com');
    await userEvent.tab();
    await userEvent.keyboard('Ada Okafor');
    await userEvent.tab();
    await userEvent.keyboard('14 Foundry Lane');
    await userEvent.tab();
    await userEvent.keyboard('Sheffield');
    await userEvent.tab();
    await userEvent.keyboard('S3 8DT');
    await userEvent.tab();
    await expect(country).toHaveFocus();
    await userEvent.tab();
    await expect(card).toHaveFocus();
    await userEvent.keyboard('4242 4242 4242');
    await userEvent.tab();
    await userEvent.keyboard('09/29');
    await userEvent.tab();
    await userEvent.keyboard('314{Enter}');

    // Refused: focus is on the summary, and its first link leads to the first problem.
    const refused = async (title: string) => waitFor(() => expect(canvas.getByRole('group', { name: title })).toHaveFocus());
    await refused('Fix 4 problems to continue');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(email).toHaveFocus());
    await expect(email).toBeInvalid();
    await expect(email).toHaveAccessibleDescription('Enter an email address like name@example.com.');

    // Fix it and try again: on to the next one.
    await userEvent.keyboard('{Control>}a{/Control}ada@example.com{Enter}');
    await refused('Fix 3 problems to continue');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(country).toHaveFocus());
    await expect(email).toBeValid();
    await expect(email).not.toHaveAccessibleDescription();
    await expect(country).toHaveAccessibleDescription('Choose where we are delivering to.');

    await userEvent.keyboard('{Enter}');
    const list = await page.findByRole('listbox', { name: /Country/ });
    await waitFor(() => expect(within(list).getByRole('option', { name: 'Germany' })).toHaveFocus());
    await userEvent.keyboard('u');
    await expect(within(list).getByRole('option', { name: 'United Kingdom' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(page.queryByRole('listbox')).not.toBeInTheDocument());
    // Focus comes back a frame after the list has gone.
    await waitFor(() => expect(country).toHaveFocus());
    await expect(country).toHaveTextContent('United Kingdom');

    await userEvent.tab();
    await expect(card).toHaveFocus();
    await expect(card).toHaveAccessibleDescription('Enter the 16 digits on the front of your card.');
    await userEvent.keyboard('{End} 4242{Enter}');

    // One left, and it is not a text field: focus still finds it.
    await refused('Fix 1 problem to continue');
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(terms).toHaveFocus());
    await expect(terms).toHaveAccessibleDescription('Agree to the terms of sale to place the order.');
    await userEvent.keyboard(' ');
    await expect(terms).toBeChecked();
    await userEvent.tab();
    await expect(pay).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    // Paid: the form is replaced, and focus moves to the confirmation so it is the next thing read.
    const done = await canvas.findByRole('heading', { name: 'Order placed' });
    await waitFor(() => expect(done).toHaveFocus());
    await expect(canvas.getByText(/3 M6 brackets, express delivery, £85\.50 paid/)).toHaveTextContent('ada@example.com');
    await expect(canvas.queryByRole('group', { name: /to continue/ })).not.toBeInTheDocument();
  },
};
