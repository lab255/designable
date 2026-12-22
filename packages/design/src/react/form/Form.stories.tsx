import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { Checkbox } from '../checkbox/Checkbox';
import { RequiredNote } from '../field/Field';
import { TextField } from '../field/TextField';
import { Grid } from '../layout/Layout';
import { ListBoxItem } from '../listbox/ListBox';
import { NumberField } from '../number-field/NumberField';
import { Radio, RadioGroup } from '../radio/Radio';
import { Select } from '../select/Select';
import { Slider } from '../slider/Slider';
import { Switch } from '../switch/Switch';
import { Fieldset, Form, FormActions, FormSection } from './Form';

const meta = {
  title: 'Components/Form',
  component: Form,
  argTypes: { layout: { control: 'inline-radio', options: ['stacked', 'label-column'] } },
  parameters: { width: '26rem' },
  decorators: [(Story, { parameters }) => <div style={{ boxSizing: 'border-box', inlineSize: '100%', maxInlineSize: parameters.width, marginInline: 'auto', padding: parameters.layout === 'fullscreen' ? 'var(--able-space-xl)' : undefined }}><Story /></div>],
} satisfies Meta<typeof Form>;

export default meta;
type Story = StoryObj<typeof meta>;

const fields = (
  <>
    <TextField name="name" label="Workspace name" defaultValue="Fabrication" isRequired />
    <Select name="region" label="Region" defaultValue="eu" description="Where your data is stored.">
      <ListBoxItem id="eu">Europe (Frankfurt)</ListBoxItem>
      <ListBoxItem id="us">United States (Oregon)</ListBoxItem>
      <ListBoxItem id="ap">Asia Pacific (Singapore)</ListBoxItem>
    </Select>
    <NumberField name="seats" label="Seats" defaultValue={8} minValue={1} />
    <RadioGroup name="digest" label="Digest" defaultValue="weekly">
      <Radio value="daily">Daily</Radio>
      <Radio value="weekly">Weekly</Radio>
      <Radio value="never">Never</Radio>
    </RadioGroup>
    <Slider label="Retention" defaultValue={90} minValue={30} maxValue={365} step={5} formatOptions={{ style: 'unit', unit: 'day', unitDisplay: 'long' }} />
    <Checkbox name="beta">Try new features before they ship</Checkbox>
  </>
);

/** Stacked: each label above its control, one rhythm between fields. */
export const Stacked: Story = {
  render: (args) => (
    <Form {...args} onSubmit={(e) => e.preventDefault()}>
      {fields}
      <FormActions>
        <Button type="submit" variant="solid">Save changes</Button>
        <Button type="reset" variant="ghost">Discard</Button>
      </FormActions>
    </Form>
  ),
};

/** Label column: all labels share one column and every control starts on the same edge. */
export const LabelColumn: Story = {
  args: { layout: 'label-column' },
  // Full screen shows one kit at a time, so the column has the width it needs.
  parameters: { layout: 'fullscreen', width: '44rem' },
  render: Stacked.render,
};

/** Sections name the parts of a long form; a fieldset pulls together the fields that answer one question. */
export const Sections: Story = {
  render: (args) => (
    <Form {...args} onSubmit={(e) => e.preventDefault()}>
      <RequiredNote />
      <FormSection title="Contact" description="Who we should reach about this order.">
        <TextField name="contact" label="Full name" autoComplete="name" isRequired />
        <TextField name="email" label="Email" type="email" autoComplete="email" isRequired />
      </FormSection>
      <FormSection title="Delivery">
        <Fieldset legend="Address">
          <TextField name="street" label="Street" autoComplete="address-line1" />
          <Grid minColumnWidth="8rem" gap="control">
            <TextField name="city" label="City" autoComplete="address-level2" />
            <TextField name="postcode" label="Postcode" autoComplete="postal-code" />
          </Grid>
        </Fieldset>
        <Switch name="signature">Signature on delivery</Switch>
      </FormSection>
      <FormActions>
        <Button type="submit" variant="solid">Save order</Button>
        <Button variant="ghost">Cancel</Button>
      </FormActions>
    </Form>
  ),
};

/** The one exception to submit at the start: a step in a wizard, where Back and Continue point the way they go. */
export const WizardStep: Story = {
  render: (args) => (
    <Form {...args} onSubmit={(e) => e.preventDefault()}>
      <FormSection title="Name this line" description="Operators see it on every screen.">
        <TextField name="line" label="Line name" defaultValue="North line" />
      </FormSection>
      <FormActions align="between">
        <Button variant="ghost">Back</Button>
        <Button type="submit" variant="solid">Continue</Button>
      </FormActions>
    </Form>
  ),
};

/** In a label column a section heading spans the form and a fieldset's legend becomes the label of its group. */
export const SectionsLabelColumn: Story = {
  args: { layout: 'label-column' },
  parameters: { layout: 'fullscreen', width: '44rem' },
  render: Sections.render,
};

function WorkspaceForm({ errorSummary, ...args }: { errorSummary?: boolean } & Record<string, unknown>) {
  const [saved, setSaved] = useState(false);
  return (
    <Form
      {...args}
      errorSummary={errorSummary}
      onSubmit={(e) => {
        e.preventDefault();
        setSaved(true);
      }}
    >
      <TextField name="name" label="Workspace name" isRequired />
      <TextField name="email" label="Billing email" type="email" isRequired description="Invoices go here." />
      <FormActions>
        <Button type="submit" variant="solid">Save changes</Button>
      </FormActions>
      <div role="status">{saved ? 'Saved.' : ''}</div>
    </Form>
  );
}

/**
 * Journey: submitting with two or more mistakes moves focus to the summary,
 * which says how many there are and links to each field. Every field also carries its
 * own message; fixing a field clears it, and the next submit goes through.
 */
export const Validation: Story = {
  tags: ['!autodocs'],
  render: (args) => <WorkspaceForm {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByRole('textbox', { name: /Workspace name/ });
    const email = canvas.getByRole('textbox', { name: /Billing email/ });
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('accounts');
    await userEvent.keyboard('{Enter}');
    // Focus goes to the summary: what happened, and how much there is to fix.
    const summary = await canvas.findByRole('group', { name: 'Fix 2 problems to continue' });
    await waitFor(() => expect(summary).toHaveFocus());
    await expect(within(summary).getAllByRole('link')).toHaveLength(2);
    await expect(name).toBeInvalid();
    await expect(name).toHaveAccessibleDescription();
    await expect(email).toBeInvalid();
    // The first link leads to the first problem.
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect(name).toHaveFocus();
    await userEvent.keyboard('Fabrication');
    await userEvent.tab();
    await expect(name).toBeValid();
    await userEvent.keyboard('{End}@example.com');
    // Leaving the field settles it, so the message goes before the form is sent.
    await userEvent.tab();
    await expect(email).toBeValid();
    await expect(email).not.toHaveAccessibleDescription(/@/);
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByText('Saved.')).toBeVisible();
    await expect(canvas.queryByRole('group', { name: /to continue/ })).toBeNull();
  },
};

/**
 * Journey: one thing wrong. The summary shows as always, and focus goes
 * straight to the field, where its message is read out with the label.
 */
export const ValidationOneProblem: Story = {
  tags: ['!autodocs'],
  render: (args) => <WorkspaceForm {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const email = canvas.getByRole('textbox', { name: /Billing email/ });
    await userEvent.tab();
    await userEvent.keyboard('Fabrication');
    await userEvent.tab();
    await userEvent.keyboard('accounts{Enter}');
    const summary = await canvas.findByRole('group', { name: 'Fix 1 problem to continue' });
    await expect(summary).toBeVisible();
    await waitFor(() => expect(email).toHaveFocus());
    await expect(email).toBeInvalid();
    await expect(email).toHaveAccessibleDescription();
    // The words in the summary are the field's own, and nothing announces them a second time.
    await expect(email).toHaveAccessibleDescription(expect.stringContaining(within(summary).getByRole('link').textContent!));
    await expect(summary.closest('[aria-live], [role="alert"], [role="status"]')).toBeNull();
  },
};

/**
 * Journey: `errorSummary={false}`. Focus goes straight to the first invalid
 * field, where its message is read with the label.
 */
export const ValidationWithoutSummary: Story = {
  tags: ['!autodocs'],
  render: (args) => <WorkspaceForm {...args} errorSummary={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByRole('textbox', { name: /Workspace name/ });
    const email = canvas.getByRole('textbox', { name: /Billing email/ });
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard('accounts');
    await userEvent.keyboard('{Enter}');
    // Focus goes to the first problem, not the last field touched.
    await expect(name).toHaveFocus();
    await expect(name).toBeInvalid();
    await expect(name).toHaveAccessibleDescription();
    await expect(email).toBeInvalid();
    await expect(canvas.queryByRole('group', { name: /to continue/ })).toBeNull();
  },
};

const asSubmitted = { name: 'Enter a name for the workspace.', email: 'Enter an email address like name@example.com.', plan: 'Choose a plan.', terms: 'Agree to the terms to continue.' };

/**
 * A refused submit, as `Form` handles it by default: the summary takes
 * focus, says how many problems there are and links to each one, and every
 * field carries its own message. The same words appear in both.
 */
export const SubmittedWithErrors: Story = {
  render: function SubmittedStory(args) {
    return (
      <Form {...args} onSubmit={(e) => e.preventDefault()}>
        <RequiredNote />
        <TextField name="name" label="Workspace name" isRequired errorMessage={asSubmitted.name} />
        <TextField name="email" label="Billing email" type="email" isRequired defaultValue="accounts" errorMessage={asSubmitted.email} />
        <RadioGroup name="plan" label="Plan" isRequired errorMessage={asSubmitted.plan}>
          <Radio value="solo">Solo</Radio>
          <Radio value="team">Team</Radio>
        </RadioGroup>
        <Checkbox name="terms" isRequired errorMessage={asSubmitted.terms}>I agree to the terms</Checkbox>
        <FormActions>
          <Button type="submit" variant="solid">Create workspace</Button>
        </FormActions>
      </Form>
    );
  },
  play: async ({ canvasElement }) => {
    const submits = within(canvasElement).getAllByRole('button', { name: 'Create workspace' });
    for (const submit of submits) await userEvent.click(submit);
    await waitFor(() => expect(within(canvasElement).getAllByRole('group', { name: 'Fix 4 problems to continue' })).toHaveLength(submits.length));
    await waitFor(() => expect(document.activeElement).toHaveAccessibleName('Fix 4 problems to continue'));
  },
};

/** Errors from a server are shown on the fields they belong to, listed in the summary, and clear when the field is edited. */
export const ServerErrors: Story = {
  render: (args) => (
    <Form
      {...args}
      validationErrors={{
        slug: { message: 'That address is taken.', suggestion: 'fabrication-uk' },
        email: { message: 'No mail server answers at exmaple.com.', suggestion: 'sam@example.com' },
      }}
      onSubmit={(e) => e.preventDefault()}
    >
      <TextField name="slug" label="Workspace address" defaultValue="fabrication" prefix="able.online/" />
      <TextField name="email" type="email" label="Owner’s email" defaultValue="sam@exmaple.com" />
      <FormActions>
        <Button type="submit" variant="solid">Claim address</Button>
      </FormActions>
    </Form>
  ),
};

/** Apply both corrections, leaving the Server Errors example ready to try by hand. */
export const ApplySuggestions: Story = {
  ...ServerErrors,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const email = canvas.getByRole('textbox', { name: 'Owner’s email' });
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    // The correction is a real button: by keyboard as by pointer.
    const use = canvas.getByRole('button', { name: 'Use sam@example.com' });
    use.focus();
    await userEvent.keyboard('{Enter}');
    await expect(email).toHaveValue('sam@example.com');
    await expect(email).toHaveFocus();
    await waitFor(() => expect(email).not.toHaveAttribute('aria-invalid'));
    await expect(canvas.queryByRole('button', { name: 'Use sam@example.com' })).toBeNull();
    await waitFor(() => expect(document.querySelector('[data-able-announcer="polite"]')).toHaveTextContent('Changed to sam@example.com'));
    // The other error and its correction stay until they are dealt with.
    const correction = canvas.getByRole('button', { name: 'Use fabrication-uk' });
    await expect(correction).toBeVisible();
    await userEvent.click(correction);
    const slug = canvas.getByRole('textbox', { name: 'Workspace address' });
    await expect(slug).toHaveValue('fabrication-uk');
    await expect(slug).toHaveFocus();
    await waitFor(() => expect(slug).not.toHaveAttribute('aria-invalid'));
    await expect(canvas.queryByText('That address is taken.')).toBeNull();
    await waitFor(() => expect(document.querySelector('[data-able-announcer="polite"]')).toHaveTextContent('Changed to fabrication-uk'));
  },
};
