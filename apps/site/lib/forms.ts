/** Shared by the browser and the server, so a field is judged by the same words in both. */
export type Errors<Name extends string> = Partial<Record<Name, string>>;

export type DemoField = 'name' | 'email' | 'company' | 'units';
export type DemoValues = Record<DemoField | 'notes', string>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function checkEmail(value: string): string | undefined {
  if (!value.trim()) return 'Enter your email address.';
  if (!EMAIL.test(value.trim())) return 'Enter an email address like name@example.com.';
  return undefined;
}

export const demoChecks: Record<DemoField, (value: string) => string | undefined> = {
  name: (value) => (value.trim() ? undefined : 'Enter your name.'),
  email: checkEmail,
  company: (value) => (value.trim() ? undefined : 'Enter the name of your company or site.'),
  units: (value) => (value ? undefined : 'Choose how many units you have. A guess is fine.'),
};

export const demoLabels: Record<DemoField, string> = { name: 'Full name', email: 'Work email', company: 'Company', units: 'How many units' };

export function demoValues(form: FormData): DemoValues {
  const read = (name: string) => String(form.get(name) ?? '').slice(0, 2000);
  return { name: read('name'), email: read('email'), company: read('company'), units: read('units'), notes: read('notes') };
}

export function checkDemo(values: DemoValues): Errors<DemoField> {
  const errors: Errors<DemoField> = {};
  for (const name of Object.keys(demoChecks) as DemoField[]) {
    const message = demoChecks[name](values[name]);
    if (message) errors[name] = message;
  }
  return errors;
}
