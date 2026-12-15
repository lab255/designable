'use client';

import { useActionState, useEffect, useRef, useState, type FormEvent } from 'react';
import { Banner, Button, Form, Heading, Link, Stack, Text, TextField } from '@able.online/design/react';
import { checkEmail } from '@/lib/forms';
import { sendLink, type SignInState } from './actions';

/** One field and no password: nothing to remember, transcribe or solve. */
export function SignIn() {
  const [posted, action] = useActionState<SignInState, FormData>(sendLink, { status: 'idle' });
  const [local, setLocal] = useState<SignInState | null>(null);
  const [pending, setPending] = useState(false);
  const [again, setAgain] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const state = local ?? posted;

  useEffect(() => {
    if (local?.status === 'sent') heading.current?.focus();
    if (local?.status === 'invalid') field.current?.querySelector('input')?.focus();
  }, [local]);

  async function send(email: string): Promise<SignInState> {
    const form = new FormData();
    form.set('email', email);
    setPending(true);
    try {
      return await sendLink({ status: 'idle' }, form);
    } catch {
      return { status: 'failed', email };
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const email = String(new FormData(event.currentTarget).get('email') ?? '').trim();
    const error = checkEmail(email);
    setAgain(false);
    if (error) setLocal({ status: 'invalid', error, email });
    else setLocal(await send(email));
  }

  if (state.status === 'sent') {
    return (
      <Stack gap="xl">
        <Stack gap="md">
          <Heading ref={heading} tabIndex={-1} level={1} role="title1">Check your inbox</Heading>
          <Text as="p" tone="secondary">We have sent a link to <strong className="tw-Breakable">{state.email}</strong>. It works once, for the next 15 minutes.</Text>
        </Stack>
        <Stack gap="control">
          <Button fullWidth isPending={pending} onPress={async () => { const next = await send(state.email); if (next.status === 'sent') setAgain(true); else setLocal(next); }}>Send it again</Button>
          <Button variant="ghost" fullWidth onPress={() => { setAgain(false); setLocal({ status: 'idle' }); }}>Use a different address</Button>
        </Stack>
        <Text as="p" role="footnote" tone="secondary" aria-live="polite" className="tw-SignIn-status">{again ? 'Sent again. Use the newest link.' : 'Nothing there? Look in junk mail first.'}</Text>
      </Stack>
    );
  }

  return (
    <Stack gap="xl">
      <Stack gap="xs">
        <Heading level={1} role="title1">Sign in</Heading>
        <Text as="p" tone="secondary">We will email you a link. There is no password to remember.</Text>
      </Stack>
      <Form action={action} onSubmit={submit} validationBehavior="aria" aria-label="Sign in">
        {state.status === 'failed' && <Banner tone="danger" title="We could not send the link">Check your connection and try again.</Banner>}
        <div ref={field}>
          <TextField
            name="email"
            type="email"
            label="Work email"
            autoComplete="email"
            isRequired
            defaultValue={state.status === 'idle' ? '' : state.email}
            isInvalid={state.status === 'invalid'}
            errorMessage={state.status === 'invalid' ? state.error : undefined}
            onChange={() => state.status === 'invalid' && setLocal({ status: 'idle' })}
          />
        </div>
        <Button type="submit" variant="solid" fullWidth isPending={pending}>Email me a link</Button>
      </Form>
      <Text as="p" role="footnote" tone="secondary">New here? <Link href="/contact">Request a demo</Link>.</Text>
    </Stack>
  );
}
