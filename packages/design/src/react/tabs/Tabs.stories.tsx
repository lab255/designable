'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Tabs, TabList, Tab, TabPanel, type TabsProps } from '../overlays';
import { Stack } from '../layout/Layout';

export default { title: 'Components/Tabs', component: Tabs } satisfies Meta<typeof Tabs>;
type Story = StoryObj<typeof Tabs>;

function Account({ vertical, manual, variant }: { vertical?: boolean; manual?: boolean; variant?: TabsProps['variant'] }) {
  return (
    <Tabs variant={variant} orientation={vertical ? 'vertical' : 'horizontal'} keyboardActivation={manual ? 'manual' : 'automatic'}>
      <TabList aria-label="Account">
        <Tab id="profile">Profile</Tab>
        <Tab id="security">Security</Tab>
        <Tab id="billing" isDisabled><Icon name="lock" size="small" />Billing</Tab>
      </TabList>
      <TabPanel id="profile">Casey Liu · Field engineer</TabPanel>
      <TabPanel id="security">Two devices signed in.</TabPanel>
      <TabPanel id="billing">Managed by finance.</TabPanel>
    </Tabs>
  );
}

export const Default: Story = { render: () => <Account /> };
export const Vertical: Story = { render: () => <Account vertical /> };
export const Manual: Story = { render: () => <Account manual /> };

/** `variant="pill"`: button tabs at the kit's control radius. The selected tab takes the selected-row tint. */
export const Pill: Story = { render: () => <Account variant="pill" /> };
export const PillVertical: Story = { render: () => <Account variant="pill" vertical /> };

/** `variant="attached"`: folder tabs, rounded on the outer edge and joined to a framed panel. */
export const Attached: Story = {
  render: () => (
    <Tabs variant="attached" style={{ maxInlineSize: '36rem' }}>
      <TabList aria-label="Install">
        <Tab id="npm">npm</Tab>
        <Tab id="bun">Bun</Tab>
        <Tab id="pnpm">pnpm</Tab>
      </TabList>
      <TabPanel id="npm">Run npm install @able.online/design, then import the stylesheet once at the root of the app.</TabPanel>
      <TabPanel id="bun">Run bun add @able.online/design, then import the stylesheet once at the root of the app.</TabPanel>
      <TabPanel id="pnpm">Run pnpm add @able.online/design, then import the stylesheet once at the root of the app.</TabPanel>
    </Tabs>
  ),
};
export const AttachedVertical: Story = { render: () => <Account variant="attached" vertical /> };

const sections = ['Summary', 'Items', 'Shipping', 'Payments', 'Returns', 'Notes', 'History'];

/**
 * Seven tabs in a narrow column. Every variant scrolls its tabs rather than
 * wrapping them, with no scrollbar: the side that hides tabs fades, and its
 * chevron scrolls by a page. The pill list uses manual activation so you
 * can browse with arrows before committing with Enter or Space.
 */
export const Overflow: Story = {
  render: () => (
    <Stack gap="xl" style={{ inlineSize: '20rem', maxInlineSize: '100%' }}>
      {(['underline', 'pill', 'attached'] as const).map((variant) => (
        <Tabs key={variant} variant={variant} keyboardActivation={variant === 'pill' ? 'manual' : 'automatic'}>
          <TabList aria-label={'Order 4417, ' + variant + ' tabs'}>
            {sections.map((name) => <Tab key={name} id={name}>{name}</Tab>)}
          </TabList>
          {sections.map((name) => (
            <TabPanel key={name} id={name}>{`Order 4417 · ${name}`}</TabPanel>
          ))}
        </Tabs>
      ))}
    </Stack>
  ),
};

export const Keyboard: Story = {
  ...Default,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await canvas.findAllByRole('tab');
    await userEvent.tab();
    await expect(canvas.getByRole('tab', { name: 'Profile' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    const next = canvas.getByRole('tab', { name: 'Security' });
    await expect(next).toHaveFocus();
    await expect(next).toHaveAttribute('aria-selected', 'true');
    await expect(canvas.getByRole('tabpanel', { name: 'Security' })).toHaveTextContent('Two devices');
  },
};

export const KeyboardPill: Story = {
  ...Pill,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await canvas.findAllByRole('tab');
    await userEvent.tab();
    await expect(canvas.getByRole('tab', { name: 'Profile' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tab', { name: 'Security' })).toHaveAttribute('aria-selected', 'true');
    // The disabled tab is skipped; focus wraps to the first.
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tab', { name: 'Profile' })).toHaveFocus();
  },
};

export const KeyboardAttachedVertical: Story = {
  ...AttachedVertical,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    await canvas.findAllByRole('tab');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    const next = canvas.getByRole('tab', { name: 'Security' });
    await expect(next).toHaveFocus();
    await expect(canvas.getByRole('tabpanel', { name: 'Security' })).toHaveTextContent('Two devices');
    await userEvent.tab();
    await expect(canvas.getByRole('tabpanel', { name: 'Security' })).toHaveFocus();
  },
};

/** The fade follows the scroll: at the start only the end fades; after End, only the start. */
export const OverflowKeyboard: Story = {
  ...Overflow,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const list = canvas.getByRole('tablist', { name: 'Order 4417, underline tabs' });
    const frame = list.parentElement!;
    await waitFor(() => expect(frame).toHaveAttribute('data-overflow-end'));
    await expect(frame).not.toHaveAttribute('data-overflow-start');
    await userEvent.tab();
    await expect(within(list).getByRole('tab', { name: 'Summary' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(canvas.getByRole('tabpanel', { name: 'Items' })).toHaveTextContent('Order 4417 · Items');
    await userEvent.keyboard('{Home}{Enter}');
    await expect(within(list).getByRole('tab', { selected: true })).toHaveTextContent('Summary');
    await userEvent.keyboard('{ArrowRight} ');
    await expect(within(list).getByRole('tab', { selected: true })).toHaveTextContent('Items');
    await userEvent.keyboard('{End}');
    const last = within(list).getByRole('tab', { name: 'History' });
    await expect(last).toHaveFocus();
    await waitFor(() => expect(frame).toHaveAttribute('data-overflow-start'));
    await waitFor(() => expect(frame).not.toHaveAttribute('data-overflow-end'));
    await userEvent.tab();
    const earlier = within(frame).getByRole('button', { name: 'Show earlier tabs' });
    await expect(earlier).toHaveFocus();
    const end = list.scrollLeft;
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(list.scrollLeft).toBeLessThan(end));
    await waitFor(() => expect(frame).toHaveAttribute('data-overflow-end'));
    const later = within(frame).getByRole('button', { name: 'Show later tabs' });
    if (document.activeElement === earlier) await userEvent.tab();
    await expect(later).toHaveFocus();
    await userEvent.keyboard(' ');
    await waitFor(() => expect(frame).not.toHaveAttribute('data-overflow-end'));
    await expect(earlier).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('tabpanel', { name: 'History' })).toHaveFocus();

    const manual = canvas.getByRole('tablist', { name: 'Order 4417, pill tabs' });
    await userEvent.tab();
    await expect(manual).toHaveAttribute('tabindex', '-1');
    await expect(within(manual).getByRole('tab', { name: 'Summary' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(canvas.getByRole('tabpanel', { name: 'History' })).toHaveFocus();
    // Simulate focus arriving on the scrolling surface from outside the list.
    manual.focus();
    await expect(within(manual).getByRole('tab', { name: 'Summary' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect(within(manual).getByRole('tab', { name: 'Items' })).toHaveFocus();
    await expect(within(manual).getByRole('tab', { selected: true })).toHaveTextContent('Summary');
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('tabpanel', { name: 'Items' })).toHaveTextContent('Order 4417 · Items');
    await userEvent.keyboard('{ArrowRight}');
    await expect(within(manual).getByRole('tab', { selected: true })).toHaveTextContent('Items');
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('tabpanel', { name: 'Shipping' })).toHaveTextContent('Order 4417 · Shipping');
    await userEvent.keyboard('{End}');
    await expect(within(manual).getByRole('tab', { name: 'History' })).toHaveFocus();
    await expect(within(manual).getByRole('tab', { selected: true })).toHaveTextContent('Shipping');
    await userEvent.keyboard('{Enter}{Home}');
    await expect(within(manual).getByRole('tab', { selected: true })).toHaveTextContent('History');
    await userEvent.keyboard(' ');
    await expect(within(manual).getByRole('tab', { selected: true })).toHaveTextContent('Summary');
  },
};
