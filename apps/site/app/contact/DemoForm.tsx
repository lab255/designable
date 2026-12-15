'use client';

import { useActionState, useEffect, useRef, useState, type FormEvent } from 'react';
import { Banner, Button, ErrorSummary, Form, FormActions, Heading, Link, Radio, RadioGroup, Stack, Text, TextField, type FormProblem } from '@able.online/design/react';
import { checkDemo, demoChecks, demoValues, type DemoField, type Errors } from '@/lib/forms';
import { requestDemo, type DemoState } from './actions';

const order: DemoField[] = ['name', 'email', 'company', 'units'];
const noErrors: Errors<DemoField> = {};
const problems = (errors: Errors<DemoField>): FormProblem[] => order.flatMap((field) => (errors[field] ? [{ field, message: errors[field] }] : []));

/**
 * Works without a script: the form posts to the server action and comes
 * back with the same messages. With one, it is checked here first, focus
 * goes to the summary, and what was typed is never lost.
 */
export function DemoForm() {
  const [posted, action] = useActionState<DemoState, FormData>(requestDemo, { status: 'idle' });
  const [local, setLocal] = useState<DemoState | null>(null);
  const [pending, setPending] = useState(false);
  const [tried, setTried] = useState(false);
  const [errors, setErrors] = useState<Errors<DemoField>>(posted.status === 'invalid' ? posted.errors : noErrors);
  const [summary, setSummary] = useState(() => problems(errors));
  const done = useRef<HTMLHeadingElement>(null);
  const state = local ?? posted;
  const initial = posted.status === 'invalid' || posted.status === 'failed' ? posted.values : undefined;

  // The form is gone once it is sent, so focus goes to what replaced it.
  useEffect(() => {
    if (local?.status === 'sent') done.current?.focus();
  }, [local]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const values = demoValues(form);
    const found = checkDemo(values);
    setErrors(found);
    setSummary(problems(found)); // A new list each time, so focus returns to it.
    if (Object.keys(found).length > 0) {
      setLocal({ status: 'invalid', errors: found, values });
      setTried(true);
      return;
    }
    setLocal({ status: 'idle' });
    setPending(true);
    try {
      setLocal(await requestDemo({ status: 'idle' }, form));
    } catch {
      setLocal({ status: 'failed', values }); // Offline, or the server is down.
    } finally {
      setPending(false);
    }
  }

  if (state.status === 'sent') {
    return (
      <div className="tw-Form-done">
        <Stack gap="md">
          <Heading ref={done} tabIndex={-1} level={2} role="title1">Thank you, {state.values.name.trim().split(/\s+/)[0]}</Heading>
          <Text as="p" role="lead" tone="secondary">We will write to {state.values.email} within one working day to find a time.</Text>
          <Text as="p">While you wait, <Link href="/docs/first-tag">see how a tag is placed</Link>. It takes three minutes.</Text>
        </Stack>
      </div>
    );
  }

  // Judged when you leave a field, never while you type; a message goes as soon as you start to fix it.
  const bind = (name: DemoField) => ({
    id: name,
    name,
    isRequired: true,
    isInvalid: errors[name] !== undefined,
    errorMessage: errors[name],
  });
  const settle = (name: DemoField, value: string) => {
    if (value || tried) setErrors((now) => ({ ...now, [name]: demoChecks[name](value) }));
  };
  const clear = (name: DemoField) => setErrors((now) => (now[name] ? { ...now, [name]: undefined } : now));
  const text = (name: Exclude<DemoField, 'units'>) => ({
    ...bind(name),
    defaultValue: initial?.[name],
    onChange: () => clear(name),
    onBlur: (event: React.FocusEvent<Element>) => settle(name, (event.target as HTMLInputElement).value),
  });

  return (
    <Form action={action} onSubmit={submit} validationBehavior="aria" aria-label="Request a demo" className="tw-Form">
      {state.status === 'invalid' && <ErrorSummary errors={summary} />}
      {state.status === 'failed' && (
        <Banner tone="danger" title="Your request was not sent">
          Nothing is lost: everything you wrote is still here. Try again in a moment, or write to hello@tarnwell.example.
        </Banner>
      )}
      <TextField {...text('name')} label="Full name" autoComplete="name" />
      <TextField {...text('email')} label="Work email" type="email" autoComplete="email" description="Only used to arrange the demo." />
      <TextField {...text('company')} label="Company" autoComplete="organization" />
      <RadioGroup {...bind('units')} label="How many units do you have?" description="Fridges, freezers, cold rooms and vans. A guess is fine." defaultValue={initial?.units || null} onChange={() => clear('units')} className="tw-Form-units">
        <Radio value="1-10">1 to 10</Radio>
        <Radio value="11-50">11 to 50</Radio>
        <Radio value="51-250">51 to 250</Radio>
        <Radio value="250+">More than 250</Radio>
      </RadioGroup>
      <TextField id="notes" name="notes" label="What worries you most?" necessityIndicator="optional" rows={4} defaultValue={initial?.notes} />
      <FormActions>
        <Button type="submit" variant="solid" size="large" isPending={pending}>Request a demo</Button>
      </FormActions>
      <Text as="p" role="footnote" tone="secondary">Fields marked * are needed. See <Link href="/privacy">how we treat your details</Link>.</Text>
      <span role="status" className="able-visually-hidden">{pending ? 'Sending your request' : ''}</span>
    </Form>
  );
}
