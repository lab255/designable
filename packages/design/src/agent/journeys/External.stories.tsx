'use client';

import { expect, userEvent, waitFor } from 'storybook/test';
import { Dispatch } from './__fixtures__/dispatch';
import { frames, keyboard, Stage, type Story } from './__fixtures__/stage';

export default { title: 'Agent/Journeys/External', globals: { purpose: 'product', language: 'friendly' } };
export const ClaudeDesktop: Story = {
  ...frames(1,2,3,4,5,6,7),
  render: ({ frame }) => <Stage frame={frame}>{live => <Dispatch flow="external" {...{ live, frame }} />}</Stage>,
  play: async ({ canvasElement, args, globals }) => {
    if (args.frame || globals.kits === 'all') return;
    const { advance, press, enter, body } = keyboard(canvasElement);
    await press('Connect Claude Desktop');
    await advance(2);
    await press('Review');
    // Review opens the pane, then locates the request on the next paint.
    await new Promise(requestAnimationFrame);
    await waitFor(() => expect(document.activeElement?.closest('.able-AgentDock-request')).toBeTruthy(), { timeout: 3500 });
    await press('Approval options');
    await enter(await body.findByRole('menuitem', { name: /Always allow.*Claude Desktop/ }, { timeout: 3500 }));
    await advance(7);
    await press('No');
    await press('Conversation options');
    await enter(await body.findByRole('menuitem', { name: 'Permissions' }));
    await press('Revoke');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.able-AgentPermissions')).toBeNull());
    // Wait for the closing popover to restore focus before sending Enter to Disconnect.
    await waitFor(() => expect(body.getByRole('button', { name: 'Conversation options' })).toHaveFocus());
    await press('Disconnect');
    await waitFor(() => expect(body.queryByRole('button', { name: 'Disconnect' })).toBeNull());
    await expect(canvasElement.querySelector('[data-stage]')).toHaveAttribute('data-writes', '2');
  },
};
