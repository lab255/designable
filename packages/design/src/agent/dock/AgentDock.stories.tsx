'use client';

import type { StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { AgentDock, AgentThread, AgentComposer } from '../index';
import { group, press, Review } from '../thread/__fixtures__/Review';

export default { title: 'Agent/AgentDock', component: AgentDock };
export const Default: StoryObj<{ frame: number }> = {
  args: { frame: 2 }, parameters: { layoutShift: { agentStates: [1, 2, 3] } },
  render: ({ frame }) => <Review frame={frame}>
    <aside aria-label="Assistant" className="able-AgentPane">
      <AgentThread messages={[]} emptyState="The next sailing from Rotterdam is full." />
      <AgentDock />
      <div className="able-AgentPane-foot"><AgentComposer input="text" /></div>
    </aside>
  </Review>,
  play: async ({ canvasElement, globals, args }) => {
    if (globals.kits === 'all' || args.frame !== 2) return;
    const field = within(canvasElement).getByRole('textbox');
    field.focus();
    await userEvent.keyboard('Keep the current date.{Enter}');
    await expect(canvasElement.querySelector('.able-AgentDock-request')).toBeNull();
    await expect(field).toHaveFocus();
  },
};
export const TwoRequests: StoryObj = { render: () => <Review external="second" /> };
export const Tall: StoryObj = {
  render: () => <Review batch={group(8)} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose === 'machine') return;
    const panel = await within(canvasElement).findByRole('region', { name: 'Assistant needs you' });
    const heading = panel.querySelector('h3')!;
    const top = heading.getBoundingClientRect().top;
    panel.scrollTop = panel.scrollHeight;
    await expect(heading.getBoundingClientRect().top).toBeCloseTo(top, 0);
    const scroll = canvasElement.querySelector<HTMLElement>('.able-AgentThread-scroll')!;
    const body = scroll.querySelector<HTMLElement>('.able-AgentThread-body')!;
    const root = canvasElement.ownerDocument.documentElement.style;
    const previous = root.fontSize;
    const priority = root.getPropertyPriority('font-size');
    try {
      root.setProperty('font-size', '200%', 'important');
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
      await expect(scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight).toBeLessThanOrEqual(1);
      await expect(body.getBoundingClientRect().bottom).toBeLessThanOrEqual(panel.getBoundingClientRect().top);
    } finally {
      root.setProperty('font-size', previous, priority);
    }
  },
};
export const Auto: StoryObj = {
  render: () => <Review auto script={[{ type: 'note', text: 'Checking sailings…' }, { wait: 6000 }]} />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    await press(canvasElement, 'Pause');
    await press(canvasElement, 'Resume');
    await press(canvasElement, 'Stop');
    await within(canvasElement).findByText('Stopped', { selector: '.able-AgentMessage-note' });
  },
};

export const Editing: StoryObj = {
  render: () => <Review />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all' || globals.purpose !== 'product') return;
    const c = within(canvasElement);
    await c.findByRole('button', { name: 'Edit' });
    const panel = canvasElement.querySelector('.able-AgentDock-request')!;
    await Promise.allSettled(panel.getAnimations().map(animation => animation.finished));
    const before = panel.getBoundingClientRect().toJSON();
    await press(canvasElement, 'Edit');
    await c.findByRole('textbox', { name: 'Warehouse' });
    await expect(panel.getBoundingClientRect().toJSON()).toEqual(before);
    await press(canvasElement, 'Cancel');
    await c.findByRole('button', { name: 'Edit' });
    await expect(panel.getBoundingClientRect().toJSON()).toEqual(before);
  },
};
