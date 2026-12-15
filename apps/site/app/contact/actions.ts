'use server';

import { checkDemo, demoValues, type DemoField, type DemoValues, type Errors } from '@/lib/forms';

export type DemoState =
  | { status: 'idle' }
  | { status: 'invalid'; errors: Errors<DemoField>; values: DemoValues }
  | { status: 'failed'; values: DemoValues }
  | { status: 'sent'; values: DemoValues };

/** Nothing is stored or sent: this is a sample. An address at `down.example` shows what a failure looks like. */
export async function requestDemo(_previous: DemoState, form: FormData): Promise<DemoState> {
  const values = demoValues(form);
  const errors = checkDemo(values);
  if (Object.keys(errors).length > 0) return { status: 'invalid', errors, values };
  await new Promise((done) => setTimeout(done, 500));
  return values.email.endsWith('@down.example') ? { status: 'failed', values } : { status: 'sent', values };
}
