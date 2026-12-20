import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Article } from '../article/Article';
import { Container } from '../../react/layout/Layout';
import { Prose, ProseHeading } from '../prose/Prose';
import { Contents } from './Contents';

const sections = [
  { id: 'collect', label: 'What we collect', text: 'The events you add, who they are for, and a way to reach each person. We do not collect your location, your contacts or anything from the other apps on your phone.' },
  { id: 'use', label: 'What we use it for', text: 'To show the right week to the right person, and to send the reminders you asked for. We do not use it to sell anything, to train anything or to work out who you are.' },
  { id: 'share', label: 'Who we share it with', text: 'The people in your household, and nobody else. Two companies help us send texts and take payments. They see only what that takes, and are listed on our website.' },
  { id: 'keep', label: 'How long we keep it', text: 'For as long as you use Tandem, and for thirty days after you close your account in case you change your mind. Receipts are kept for seven years, because the law says so.' },
  { id: 'rights', label: 'What you can ask for', text: 'A copy of everything, a correction, or for all of it to be deleted. You do not need to give a reason, and we answer within five working days.' },
];

const meta = {
  title: 'Marketing/Article/Contents',
  component: Contents,
  args: { items: sections.map(({ id, label }) => ({ id, label })) },
  parameters: { layout: 'fullscreen' },
  render: (args) => (
    <Container as="main">
      <Article title="Privacy" lead="What Tandem keeps about your household, and why." contents={<Contents {...args} />}>
        <Prose>
          {sections.flatMap((section) => [
            <ProseHeading key={section.id} id={section.id}>{section.label}</ProseHeading>,
            <p key={`${section.id}-1`}>{section.text}</p>,
            <p key={`${section.id}-2`}>If anything here is unclear, write to us and a person will answer. If we change this section we will tell you before the change takes effect, not after, and show you what is different.</p>,
            <p key={`${section.id}-3`}>The same rule applies to both homes when a household has two, and to anyone you have invited for a single event.</p>,
          ])}
        </Prose>
      </Article>
    </Container>
  ),
} satisfies Meta<typeof Contents>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Scroll, and it marks the section you are reading. Choose one, and that is the one it marks, even when the page is too short to bring it to the top. */
export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const nav = canvas.getByRole('navigation', { name: 'On this page' });
    const toggle = within(nav).queryByRole('button', { name: 'On this page' });
    if (toggle) await userEvent.click(toggle);
    const last = within(nav).getByRole('link', { name: 'What you can ask for' });
    const entries = history.length;
    last.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(last).toHaveAttribute('aria-current', 'location'));
    await expect(canvas.getByRole('heading', { name: 'What you can ask for' })).toHaveFocus();
    await expect(location.hash).toBe('#rights');
    await expect(history.length).toBe(entries);
    await expect(nav.querySelectorAll('[aria-current]')).toHaveLength(1);
    if (toggle) await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
  },
};
