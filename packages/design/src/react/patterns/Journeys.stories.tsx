'use client';
import type { StoryObj } from '@storybook/react-vite';
import { userEvent, expect, within, waitFor } from 'storybook/test';
import { Workspace } from './Workspace';
export default { title: 'Journeys/Dispatch', parameters: { layout: 'fullscreen' }, tags: ['!autodocs'] };
async function tabTo(target: HTMLElement, shift = false) {
  for (let i = 0; i < 40 && document.activeElement !== target; i++) await userEvent.tab({ shift });
  await expect(target).toHaveFocus();
}
export const TriageAnInbox: StoryObj = {
  render: () => <Workspace page="Inbox" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await tabTo(await c.findByRole('row', { name: /Change collection time/ }));
    await userEvent.keyboard('{ArrowDown}');
    await expect(c.getByRole('row', { name: /Confirm delivery address/ })).toHaveFocus();
    await expect(c.getByRole('heading', { name: 'Confirm delivery address' })).toBeVisible();
    await tabTo(c.getByRole('button', { name: 'Resolve' }));
    await userEvent.keyboard('{Enter}');
    await expect(await c.findByText(/Resolved · Confirm delivery address/)).toBeVisible();
    await expect(c.queryByRole('row', { name: /Confirm delivery address/ })).toBeNull();
    await waitFor(() =>
      expect(c.getByRole('row', { name: /Change collection time/, selected: true })).toHaveFocus(),
    );
    await expect(c.getByText(/23 open conversations/)).toBeVisible();
  },
};
export const BulkEditOrders: StoryObj = {
  render: () => <Workspace page="Collection" />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(await c.findByRole('button', { name: 'Remove Site: North Pier' })).toBeVisible();
    await expect(c.getByRole('button', { name: 'Remove Channel: Online' })).toBeVisible();
    await tabTo(await c.findByRole('button', { name: 'Delivery' }));
    await userEvent.keyboard('{ArrowDown}');
    const ready = await within(document.body).findByRole('menuitemradio', { name: 'Ready' });
    await waitFor(() => expect(ready).toHaveFocus());
    await userEvent.keyboard('{Enter}');
    await c.findByRole('button', { name: /Remove Delivery/ });
    await tabTo(await c.findByRole('row', { name: /4218/ }));
    await userEvent.keyboard(' {ArrowDown} ');
    await c.findByText('2 selected');
    await tabTo(c.getByRole('button', { name: 'Mark in transit' }), true);
    await userEvent.keyboard('{Enter}');
    const undo = await c.findByRole('button', { name: 'Undo' });
    await waitFor(() => expect(undo).toHaveFocus());
    await expect(c.queryByRole('row', { name: /4218/ })).toBeNull();
    await expect(c.getByText('2 marked in transit')).toBeVisible();
    await userEvent.keyboard('{Enter}');
    await expect(await c.findByText('Delivery restored')).toBeVisible();
    await expect(await c.findByRole('row', { name: /4218/ })).toBeVisible();
  },
};
export const FindAnything: StoryObj = {
  render: () => <Workspace page="Overview" />,
  play: async ({ canvasElement }) => {
    await userEvent.keyboard(/Mac|iPhone|iPad|iPod/.test(navigator.platform) ? '{Meta>}k{/Meta}' : '{Control>}k{/Control}');
    const dialog = await within(document.body).findByRole('dialog', { name: 'Command palette' });
    const input = within(dialog).getByRole('searchbox');
    await waitFor(() => expect(input).toHaveFocus());
    await userEvent.keyboard('4216');
    await within(dialog).findByText('1 result');
    await userEvent.keyboard('{Enter}');
    await expect(
      await within(canvasElement).findByRole('heading', { name: 'Order #4216', level: 1 }),
    ).toBeVisible();
    await waitFor(() => expect(canvasElement.querySelector('header.able-PageHeader')).toHaveFocus());
    const sidebar = within(canvasElement).queryByRole('navigation', { name: 'Harbour' });
    if (sidebar)
      await expect(within(sidebar).getByText('Order history').closest('[aria-current]')).toHaveAttribute(
        'aria-current',
        'page',
      );
    await expect(within(canvasElement).getByRole('tab', { name: 'Summary', selected: true })).toBeVisible();
  },
};
