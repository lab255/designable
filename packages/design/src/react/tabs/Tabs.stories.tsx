'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Tabs, TabList, Tab, TabPanel } from '../overlays';

export default { title: 'Components/Tabs', component: Tabs } satisfies Meta<typeof Tabs>;
type Story = StoryObj<typeof Tabs>;

function Account({ vertical, manual }: { vertical?: boolean; manual?: boolean }) {
  return (
    <Tabs orientation={vertical ? 'vertical' : 'horizontal'} keyboardActivation={manual ? 'manual' : 'automatic'}>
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
