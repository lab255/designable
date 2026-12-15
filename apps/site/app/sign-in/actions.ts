'use server';

import { checkEmail } from '@/lib/forms';

export type SignInState = { status: 'idle' } | { status: 'invalid'; error: string; email: string } | { status: 'failed'; email: string } | { status: 'sent'; email: string };

/** A sample: no message is sent. An address at `down.example` shows a failure. */
export async function sendLink(_previous: SignInState, form: FormData): Promise<SignInState> {
  const email = String(form.get('email') ?? '').slice(0, 320).trim();
  const error = checkEmail(email);
  if (error) return { status: 'invalid', error, email };
  await new Promise((done) => setTimeout(done, 400));
  return email.endsWith('@down.example') ? { status: 'failed', email } : { status: 'sent', email };
}
