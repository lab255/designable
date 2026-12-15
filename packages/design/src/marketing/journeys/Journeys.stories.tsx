import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { ButtonLink } from '../../react/button/Button';
import { FAQ, FAQItem, PricingTable, SiteHeader } from '../index';
import { meridian, MeridianMark, Stage } from '../__fixtures__/brands';

const meta = {
  title: 'Journeys/Marketing',
  tags: ['!autodocs'],
  // Full width in the single view; still one cell each in the six-kit matrix.
  parameters: { layout: 'padded' },
  decorators: [(Story) => <Stage><Story /></Stage>],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const onPeriodChange = fn();

/**
 * The mobile menu, by keyboard alone: Tab to the menu button, open it with
 * Enter, find focus inside the menu, reach the navigation, close with
 * Escape, and land back on the button.
 */
export const MobileMenuByKeyboard: Story = {
  render: () => (
    // Narrow, so the header collapses whatever the window's width.
    <div style={{ inlineSize: 'min(100%, 24rem)', marginInline: 'auto' }}>
      <SiteHeader
        sticky={false}
        brand={<MeridianMark />}
        brandLabel="Meridian home"
        brandHref="#"
        items={meridian.nav}
        actions={
          <>
            <ButtonLink href="#signin" variant="ghost" size="small">Sign in</ButtonLink>
            <ButtonLink href="#start" variant="solid" size="small">Start building</ButtonLink>
          </>
        }
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    // Collapsed: no navigation in the bar, only the brand and the menu button.
    await expect(canvas.queryByRole('navigation', { name: 'Main' })).not.toBeInTheDocument();
    const toggle = canvas.getByRole('button', { name: 'Menu' });

    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Meridian home' })).toHaveFocus();
    await userEvent.tab();
    await expect(toggle).toHaveFocus();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');

    await userEvent.keyboard('{Enter}');
    const dialog = await body.findByRole('dialog', { name: 'Menu' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    // Focus has moved into the menu, onto the control that closes it.
    const menu = within(dialog);
    await waitFor(() => expect(menu.getByRole('button', { name: 'Close menu' })).toHaveFocus());

    // The navigation is in the menu now, with the current page marked.
    const nav = menu.getByRole('navigation', { name: 'Main' });
    const links = within(nav).getAllByRole('link');
    await expect(links).toHaveLength(meridian.nav.length);
    await expect(links[0]).toHaveAttribute('aria-current', 'page');
    await userEvent.tab();
    await expect(links[0]).toHaveFocus();

    // The actions came with it, once the sheet has faded in.
    await waitFor(() => expect(menu.getByRole('link', { name: 'Start building' })).toBeVisible());

    // Focus is held inside: Shift+Tab from the first control wraps to the last.
    await userEvent.tab({ shift: true });
    await userEvent.tab({ shift: true });
    await expect(dialog).toContainElement(dialog.ownerDocument.activeElement as HTMLElement);

    // Escape closes, and focus goes back to where it came from.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(body.queryByRole('dialog')).not.toBeInTheDocument());
    // It returns in the frame after the dialog has gone.
    await waitFor(() => expect(toggle).toHaveFocus());
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  },
};

/**
 * The billing period, by keyboard alone: Tab lands on the selected option
 * of a radio group, the arrow keys move the choice, and the prices follow.
 */
export const PricingToggleByKeyboard: Story = {
  render: () => (
    <PricingTable
      title="Pay for the axes you run"
      plans={meridian.plans}
      labels={{ saving: 'Save 17%' }}
      onPeriodChange={onPeriodChange}
    />
  ),
  play: async ({ canvasElement }) => {
    onPeriodChange.mockClear();
    const canvas = within(canvasElement);
    const group = canvas.getByRole('radiogroup', { name: 'Billing period' });
    const monthly = within(group).getByRole('radio', { name: 'Monthly' });
    const yearly = within(group).getByRole('radio', { name: /Yearly/ });
    const line = canvas.getByRole('article', { name: 'Line' });

    // Yearly to begin with, and the Line plan shows the yearly price.
    await expect(yearly).toBeChecked();
    await waitFor(() => expect(within(line).getByText('$15')).toBeVisible());

    // One Tab stop for the whole group: it lands on the selected option.
    await userEvent.tab();
    await expect(yearly).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');
    await expect(monthly).toBeChecked();
    await expect(monthly).toHaveFocus();
    // The new figure fades in, so it is visible a moment after it is in the document.
    await waitFor(() => expect(within(line).getByText('$18')).toBeVisible());
    await expect(onPeriodChange).toHaveBeenLastCalledWith('monthly');

    await userEvent.keyboard('{ArrowRight}');
    await expect(yearly).toBeChecked();
    await waitFor(() => expect(within(line).getByText('$15')).toBeVisible());

    // A plan with no figure does not change, and the free plan stays free.
    await expect(within(canvas.getByRole('article', { name: 'Plant' })).getByText('Custom')).toBeVisible();
    await expect(within(canvas.getByRole('article', { name: 'Bench' })).getByText('$0')).toBeVisible();

    // The next Tab leaves the group for the first plan's action, which is named with its plan.
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Start building' })).toHaveFocus();
    await expect(canvas.getByRole('link', { name: 'Start building' })).toHaveAccessibleDescription('Bench');
  },
};

/** Questions, by keyboard: Tab between them, Enter opens one, Space closes it, and focus never leaves the question. */
export const FAQByKeyboard: Story = {
  render: () => (
    <FAQ title="Questions, answered">
      <FAQItem question="Can I keep my existing drives?">
        Yes. Meridian speaks EtherCAT, CANopen and step/direction.
      </FAQItem>
      <FAQItem question="What happens if the network goes down?">
        Nothing. The runtime never depends on the network to move a machine.
      </FAQItem>
    </FAQ>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const first = canvas.getByRole('button', { name: 'Can I keep my existing drives?' });
    const second = canvas.getByRole('button', { name: 'What happens if the network goes down?' });

    // Each question is a heading, so the list can be navigated by headings.
    await expect(canvas.getAllByRole('heading', { level: 3 })).toHaveLength(2);

    await userEvent.tab();
    await expect(first).toHaveFocus();
    await expect(first).toHaveAttribute('aria-expanded', 'false');

    await userEvent.keyboard('{Enter}');
    await expect(first).toHaveAttribute('aria-expanded', 'true');
    await expect(first).toHaveFocus();
    await expect(canvas.getByText(/Meridian speaks EtherCAT/)).toBeVisible();

    await userEvent.tab();
    await expect(second).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(second).toHaveAttribute('aria-expanded', 'true');
    // Several answers can be open together.
    await expect(first).toHaveAttribute('aria-expanded', 'true');

    await userEvent.keyboard(' ');
    await expect(second).toHaveAttribute('aria-expanded', 'false');
  },
};
