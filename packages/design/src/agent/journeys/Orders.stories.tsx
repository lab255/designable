'use client';

import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Dispatch, prompts, type Flow } from './__fixtures__/dispatch';
import { frames, keyboard, liveDemo, Stage, type Story } from './__fixtures__/stage';

export default { title: 'Agent/Journeys/Orders', globals: { purpose: 'product', language: 'technical' } };
function journey(flow: Flow): Story {
  const compare = flow === 'compare' || flow === 'apply';
  const auto = flow === 'auto' || flow === 'closed';
  return {
    ...frames(...(compare ? [1,2,3,4,flow === 'apply' ? 6 : 5] : [1,2,3,4,5,6,7,8])),
    render: ({ frame }) => <Stage frame={frame}>{live => <Dispatch {...{ flow, live, frame }} />}</Stage>,
    play: async ({ canvasElement, globals, args }) => {
      if (args.frame || globals.kits === 'all' || globals.purpose !== 'product') return;
      const { press, enter, advance, body } = keyboard(canvasElement);
      if (auto) {
        const radio = body.queryByRole('radio', { name: 'Assist' });
        if (radio) { radio.focus(); await userEvent.keyboard('{ArrowRight}'); }
        else {
          await press('Assist');
          await enter(await body.findByRole('menuitemradio', { name: /Auto/ }));
        }
        await waitFor(() => expect(body.getByRole('button', { name: 'Cancel' })).toHaveFocus());
        await press('Turn on Auto');
        const composer = await body.findByRole('textbox', { name: 'Message Assistant' });
        await waitFor(() => expect(body.queryByRole('alertdialog')).toBeNull());
        composer.focus();
        await userEvent.paste(prompts.auto);
        await userEvent.keyboard('{Enter}');
        if (flow === 'closed') { await press('Close assistant'); await advance(); await press('Assistant'); }
        await advance(flow === 'closed' ? 3 : 4);
        if (flow === 'auto' && !liveDemo()) {
          // Simulate a slow runner. The fifth write must wait for advance() before reaching MP-58190.
          await new Promise(resolve => setTimeout(resolve, 3000));
          await expect(canvasElement.querySelector('[data-agent-target="orders/MP-58160/promised"]'))
            .toHaveAttribute('data-agent-state', 'applying');
        }
        await press('Pause');
        await advance();
        await press('Move MP-58190 to 15 Nov');
        await press('Resume');
        await advance(7);
        const field = await body.findByRole('textbox', { name: 'Message Assistant' });
        field.focus();
        await userEvent.paste("Not yet. I'll send these after the 15:00 sailing is confirmed.");
        await userEvent.keyboard('{Enter}');
        await advance();
        await body.findByText(/No emails were sent/);
        await press('Undo all');
        await expect(canvasElement.querySelector('[data-stage]')).toHaveAttribute('data-writes', '11');
        return;
      }
      await press(compare ? prompts.compare : prompts.assist);
      await advance(8);
      if (compare) {
        const option = await body.findByRole('radio', { name: /Express/ });
        option.focus();
        await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
        await expect(body.getByRole('radio', { name: 'Current' })).toBeChecked();
        if (flow === 'apply') {
          await userEvent.keyboard('{ArrowRight}{ArrowRight}');
          await press('Apply Express · Thu');
          await advance(2);
          await enter(within(canvasElement).getAllByRole('button', { name: 'Undo' })[0]!);
        } else {
          await press('Dismiss');
          await advance();
          await body.findByText(/Nothing changed/);
          await expect(canvasElement.querySelector('[data-stage]')).toHaveAttribute('data-writes', '0');
        }
        return;
      }
      const dock = within(canvasElement.querySelector<HTMLElement>('.able-AgentDock')!);
      const rows = await dock.findAllByRole('row');
      rows[0]!.focus();
      await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
      const cell = canvasElement.querySelector('[data-agent-target="orders/MP-58231/service"]')!;
      await waitFor(() => expect(cell.closest('[data-grid-column]') ?? cell).toHaveFocus());
      await userEvent.keyboard('{Shift>}{F10}{/Shift}');
      const tether = within(await body.findByRole('dialog'));
      await enter(tether.getByRole('button', { name: 'Skip' }));
      await userEvent.keyboard('{F6}');
      await press('Approve 2');
      await advance(3);
      await body.findByText(/stays on Standard/);
      await press('Undo');
      await waitFor(() => expect(canvasElement.querySelector('[data-agent-state=changed]')).toBeNull());
    },
  };
}
export const ReplanLateOrders = journey('assist');
export const ComparePlans = journey('compare');
export const ApplyOption = journey('apply');
export const AutonomousRun = journey('auto');
export const PaneClosed = journey('closed');
