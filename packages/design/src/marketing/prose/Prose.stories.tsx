import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { Stage } from '../__fixtures__/brands';
import { Footnote, FootnoteRef, Footnotes, Prose, ProseHeading, ProseTable } from './Prose';

const meta = {
  title: 'Marketing/Article/Prose',
  component: Prose,
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta<typeof Prose>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Every element it sets, in one piece of writing. */
export const Default: Story = {
  render: () => (
    <Prose>
      <p>This notice says what Tandem keeps about your household, why, and for how long. It is written to be read; the <a href="#legal">legal version</a> says the same things at greater length.</p>
      <ProseHeading id="keep">What we keep</ProseHeading>
      <p>Only what the calendar needs to work.<FootnoteRef id="keep-note" number={1} /> That comes to three things:</p>
      <ul>
        <li>the events you add, and who they are for</li>
        <li>a way to reach each person
          <ul><li>a phone number, or</li><li>an email address</li></ul>
        </li>
        <li>the date you last opened the app</li>
      </ul>
      <h3>Where it is kept</h3>
      <p>In two places in Ireland, encrypted with a key that <strong>only your household holds</strong>. In the app, press <kbd>⌘</kbd> <kbd>K</kbd> and type <code>export</code> to take a copy.</p>
      <figure>
        <blockquote><p>If we cannot read it, we cannot lose it, sell it or be made to hand it over.</p></blockquote>
        <figcaption>Priya Nair, founder</figcaption>
      </figure>
      <ProseHeading id="long">How long we keep it</ProseHeading>
      <ol>
        <li>While you use Tandem, everything.</li>
        <li>After you close your account, thirty days, in case you change your mind.</li>
        <li>Then nothing.</li>
      </ol>
      <ProseTable caption="Retention by kind">
        <thead><tr><th scope="col">Kind</th><th scope="col">While you use it</th><th scope="col">After you leave</th></tr></thead>
        <tbody>
          <tr><th scope="row">Events and notes</th><td>Until you delete them</td><td>30 days</td></tr>
          <tr><th scope="row">Contact details</th><td>Until you change them</td><td>30 days</td></tr>
          <tr><th scope="row">Receipts</th><td>7 years, by law</td><td>7 years, by law</td></tr>
        </tbody>
      </ProseTable>
      <h3>Words used here</h3>
      <dl>
        <dt>Household</dt><dd>Everyone who shares one calendar, in one home or two.</dd>
        <dt>Owner</dt><dd>The adult who set it up, and who can close it.</dd>
      </dl>
      <Footnotes>
        <Footnote id="keep-note">We do not collect location. A school’s address is text you typed, and we treat it as that.</Footnote>
      </Footnotes>
    </Prose>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    // The heading keeps its own name; the link beside it borrows it.
    await expect(canvas.getByRole('heading', { name: 'What we keep' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Link to this section What we keep' })).toHaveAttribute('href', '#keep');
    await expect(canvas.getByRole('link', { name: 'Footnote 1' })).toHaveAttribute('href', '#keep-note');
    await expect(canvas.getByRole('link', { name: 'Back to the text' })).toHaveAttribute('href', '#keep-note-ref');
    await expect(canvas.getByRole('table', { name: 'Retention by kind' })).toBeVisible();
  },
};

/** Short notes one under the other: each arrow has the kit's whole target, and none reaches into the next. */
export const ShortFootnotes: Story = {
  render: () => (
    <Prose>
      <p>A plan is refused<FootnoteRef id="short-1" number={1} /> before anything turns<FootnoteRef id="short-2" number={2} /> and the reason is kept.<FootnoteRef id="short-3" number={3} /></p>
      <Footnotes>
        <Footnote id="short-1">Never clipped.</Footnote>
        <Footnote id="short-2">Not even creep.</Footnote>
        <Footnote id="short-3">For thirteen months.</Footnote>
      </Footnotes>
    </Prose>
  ),
  play: async ({ canvasElement }) => {
    const arrows = [...canvasElement.querySelectorAll<HTMLElement>('.able-Footnote-back')].map((arrow) => {
      const box = arrow.getBoundingClientRect();
      const style = getComputedStyle(arrow);
      const size = parseFloat(getComputedStyle(arrow, '::before').blockSize);
      return { list: arrow.closest('ol'), middle: box.top + box.height / 2, size, wanted: parseFloat(style.getPropertyValue('--able-hit-target')) };
    });
    for (const [at, arrow] of arrows.entries()) {
      await expect(arrow.size).toBeGreaterThanOrEqual(arrow.wanted);
      const before = arrows[at - 1];
      if (before && before.list === arrow.list) await expect(arrow.middle - before.middle).toBeGreaterThanOrEqual(arrow.size - 0.5);
    }
  },
};
