'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useRef, useState } from 'react';
import type { FieldErrorRenderProps } from 'react-aria-components';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { TextField } from '../field/TextField';
import { Form, FormActions } from '../form/Form';
import { ErrorSummary, PasswordField, PinInput, useErrorSummary } from '../inputs';
import { Stack } from '../layout/Layout';
import { Heading, Text } from '../text/Text';

export default { title: 'Journeys/Create account', tags: ['!autodocs'] } satisfies Meta;

const whenMissing = (message: string) => ({ validationDetails, validationErrors }: FieldErrorRenderProps) =>
  validationDetails.valueMissing ? message : validationErrors.join(' ');

const requirements = [
  { label: '12 characters or more', test: (value: string) => value.length >= 12 },
  { label: 'a number or a symbol', test: (value: string) => /[^a-z\s]/i.test(value) },
];

const CODE = '408219';

function CreateAccount({ start = 'details' }: { start?: 'details' | 'code' }) {
  const { errors, report, clear, formProps } = useErrorSummary();
  const [step, setStep] = useState<'details' | 'code' | 'done'>(start);
  const [name, setName] = useState(start === 'code' ? 'Ada Okafor' : '');
  const [email, setEmail] = useState(start === 'code' ? 'ada@example.com' : '');
  const [password, setPassword] = useState(start === 'code' ? 'brass lantern 42' : '');
  const [code, setCode] = useState('');
  const [wrongCode, setWrongCode] = useState(false);
  const [resent, setResent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  // Each step replaces the last, so focus goes to its heading: the next thing to read.
  useEffect(() => {
    if (first.current) first.current = false;
    else heading.current?.focus();
  }, [step]);

  const go = (next: typeof step) => {
    clear();
    setWrongCode(false);
    setResent(false);
    setStep(next);
  };

  const title = { details: 'Create your account', code: 'Check your email', done: 'You are in' }[step];
  return (
    <Stack gap="xl" style={{ inlineSize: '100%', maxInlineSize: '24rem' }}>
      <Stack gap="xxs">
        {step !== 'done' && <Text role="footnote" tone="secondary">Step {step === 'details' ? 1 : 2} of 2</Text>}
        <Heading ref={heading} tabIndex={-1} level={1} role="title2">{title}</Heading>
        <Text as="p" tone="secondary">
          {step === 'details' && 'One account for your machines, visits and invoices.'}
          {step === 'code' && <>We sent a 6-digit code to <strong>{email}</strong>. It works for 10 minutes.</>}
          {step === 'done' && `Welcome, ${name.split(' ')[0]}. Your account is ready.`}
        </Text>
      </Stack>

      {step === 'details' && (
        <Form key="details" {...formProps} aria-label="Your details" onSubmit={(event) => { event.preventDefault(); go('code'); }}>
          <ErrorSummary errors={errors} />
          <TextField name="name" label="Full name" autoComplete="name" value={name} onChange={setName} isRequired errorMessage="Enter your name." />
          <TextField
            name="email"
            type="email"
            label="Email"
            autoComplete="username"
            value={email}
            onChange={setEmail}
            isRequired
            errorMessage={({ validationDetails }) => (validationDetails.valueMissing ? 'Enter your email address.' : 'Enter an email address like name@example.com.')}
          />
          <PasswordField
            name="password"
            label="Password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            isRequired
            requirements={requirements}
            errorMessage={whenMissing('Choose a password.')}
          />
          <FormActions><Button type="submit" variant="solid">Continue</Button></FormActions>
        </Form>
      )}

      {step === 'code' && (
        <Form
          key="code"
          {...formProps}
          aria-label="Confirm your email"
          onSubmit={(event) => {
            event.preventDefault();
            if (code === CODE) return go('done');
            setWrongCode(true);
            report([{ field: 'code', message: 'That code is not right. Check the latest email, or send a new code.' }]);
          }}
        >
          <ErrorSummary errors={errors} />
          <PinInput
            name="code"
            label="Code"
            length={[3, 3]}
            value={code}
            onChange={(next) => { setCode(next); setWrongCode(false); }}
            isRequired
            isInvalid={wrongCode || undefined}
            errorMessage={wrongCode ? 'That code is not right. Check the latest email, or send a new code.' : whenMissing('Enter the code from the email.')}
            description="You can paste it."
          />
          <FormActions>
            <Button type="submit" variant="solid">Create account</Button>
            <Button variant="ghost" onPress={() => go('details')}>Back</Button>
          </FormActions>
          <div>
            <Button variant="link" onPress={() => { setResent(true); setCode(''); setWrongCode(false); clear(); }}>Send a new code</Button>
            <Text as="p" role="footnote" tone="secondary" aria-live="polite">{resent ? `A new code is on its way to ${email}.` : ''}</Text>
          </div>
        </Form>
      )}
    </Stack>
  );
}

export const Details: StoryObj = { render: () => <CreateAccount /> };
export const Code: StoryObj = { render: () => <CreateAccount start="code" /> };

/**
 * An account created without the mouse. The password is pasted and the code
 * is pasted (nothing to memorise or transcribe), going back keeps what was
 * entered (nothing is asked for twice), and a wrong code says what to do.
 */
export const CreateByKeyboard: StoryObj = {
  render: () => <CreateAccount />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const password = () => canvas.getByLabelText(/^Password/);

    await userEvent.tab();
    await userEvent.keyboard('Ada Okafor');
    await userEvent.tab();
    await userEvent.keyboard('ada@example.com');
    await userEvent.tab();
    await expect(password()).toHaveFocus();
    await expect(password()).toHaveAccessibleDescription(/12 characters or more\s*, not met yet.*a number or a symbol\s*, not met yet/);
    await userEvent.keyboard('lantern{Enter}');

    const summary = await canvas.findByRole('group', { name: 'Fix 1 problem to continue' });
    await waitFor(() => expect(summary).toHaveFocus());
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(password()).toHaveFocus());
    await expect(password()).toHaveAccessibleDescription(/Still needed: 12 characters or more, a number or a symbol\./);
    await userEvent.clear(password());
    await userEvent.paste('brass lantern 42');
    await userEvent.keyboard('{Enter}');

    // Step two: focus on its heading, and the address is shown, not asked for again.
    let heading = await canvas.findByRole('heading', { name: 'Check your email' });
    await waitFor(() => expect(heading).toHaveFocus());
    await expect(canvas.getByText('ada@example.com')).toBeVisible();

    // Back and forward again: everything is still there.
    const back = canvas.getByRole('button', { name: 'Back' });
    back.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'Create your account' })).toHaveFocus());
    await expect(canvas.getByRole('textbox', { name: /Email/ })).toHaveValue('ada@example.com');
    await expect(password()).toHaveValue('brass lantern 42');
    password().focus();
    await userEvent.keyboard('{Enter}');
    heading = await canvas.findByRole('heading', { name: 'Check your email' });
    await waitFor(() => expect(heading).toHaveFocus());

    // A wrong code, then the right one, pasted with the space it was sent with.
    await userEvent.tab();
    const code = canvas.getByRole('textbox', { name: /Code/ });
    await expect(code).toHaveFocus();
    await userEvent.keyboard('111111{Enter}');
    await waitFor(() => expect(canvas.getByRole('group', { name: 'Fix 1 problem to continue' })).toHaveFocus());
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(code).toHaveFocus());
    await expect(code).toHaveAccessibleDescription(/That code is not right/);
    (code as HTMLInputElement).select();
    await userEvent.paste('408 219');
    await expect(code).toHaveValue(CODE);
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(canvas.getByRole('heading', { name: 'You are in' })).toHaveFocus());
  },
};
