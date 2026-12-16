'use client';

import { StableLabel } from '../layout/StableLabel';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../button/Button';
import { Stack } from '../layout/Layout';
import { Banner } from '../overlays';

export default { title: 'Components/Banner', component: Banner } satisfies Meta<typeof Banner>;
type Story = StoryObj<typeof Banner>;

function WorkflowExample() {
  const [updated, setUpdated] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  // Bringing the banner back unmounts the button that was pressed, so focus
  // goes to the banner's action: the next thing a person is likely to want.
  const action = useRef<HTMLButtonElement>(null);
  const [returning, setReturning] = useState(false);
  useEffect(() => {
    if (!dismissed && returning) {
      action.current?.focus();
      setReturning(false);
    }
  }, [dismissed, returning]);
  if (dismissed) {
    return <Button autoFocus onPress={() => { setReturning(true); setDismissed(false); }}>Show connection status</Button>;
  }
  return (
    <Banner tone={updated ? 'success' : 'warning'} title={updated ? 'Connected' : 'Offline'}
      onDismiss={() => setDismissed(true)} dismissLabel="Dismiss connection status"
      action={<Button ref={action} size="small" onPress={() => setUpdated(!updated)}><StableLabel alternate={updated ? 'Reconnect' : 'Disconnect'}>{updated ? 'Disconnect' : 'Reconnect'}</StableLabel></Button>}>
      <StableLabel alternate={updated ? 'Edits will sync when you reconnect.' : 'All changes saved.'}>
        {updated ? 'All changes saved.' : 'Edits will sync when you reconnect.'}
      </StableLabel>
    </Banner>
  );
}

export const Default: Story = { args: { title: 'Maintenance scheduled', children: 'Exports pause at midnight.' } };
export const Tones: Story = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      <Banner>Updates are ready to install.</Banner>
      <Banner tone="success">All changes saved.</Banner>
      <Banner tone="warning" title="Storage almost full">Only 320 MB remain.</Banner>
      <Banner tone="danger" title="Upload failed">Reconnect and try again.</Banner>
    </Stack>
  ),
};

/** The action sits on the trailing side while it fits beside the message. With or without one, the text lines up the same way. */
export const WithAction: Story = {
  play: async ({ canvasElement }) => {
    await expect(measureBanners(canvasElement)).toEqual([]);
  },
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      <Banner onDismiss={() => {}}>Version 4.2 is ready to install.</Banner>
      <Banner onDismiss={() => {}} action={<Button size="small">Restart now</Button>}>Version 4.2 is ready to install.</Banner>
      <Banner tone="danger" action={<Button size="small">Retry upload</Button>}>
        Site plan revision C.pdf could not be uploaded because the connection dropped part way through.
      </Banner>
    </Stack>
  ),
};

export const TitleAndAction: Story = {
  play: async ({ canvasElement }) => {
    await expect(measureBanners(canvasElement)).toEqual([]);
  },
  render: () => (
    <Banner tone="warning" title="Storage almost full" onDismiss={() => {}}
      action={<Button size="small">Manage storage</Button>}>
      Only 320 MB remain. New uploads stop when the workspace is full.
    </Banner>
  ),
};

/**
 * In a narrow column the action moves under the message, in line with the
 * text, and the dismiss button comes down with it: the two always share a
 * line. The glyph stays with the first line of text.
 */
export const Narrow: Story = {
  play: async ({ canvasElement }) => {
    await expect(measureBanners(canvasElement)).toEqual([]);
  },
  render: () => (
    <Stack style={{ inlineSize: '100%', maxInlineSize: '18rem' }}>
      <Banner tone="warning" title="Offline" onDismiss={() => {}} action={<Button size="small">Reconnect</Button>}>
        Edits will sync when you reconnect.
      </Banner>
      <Banner onDismiss={() => {}} action={<Button size="small">Restart now</Button>}>Version 4.2 is ready to install.</Banner>
    </Stack>
  ),
};

/** Centre of a box on the block axis. */
const middle = (el: Element) => {
  const box = el.getBoundingClientRect();
  return box.top + box.height / 2;
};

/** Checks the alignment rule in every banner on the canvas, in whatever kit it is drawn. */
function measureBanners(canvasElement: HTMLElement) {
  const report: string[] = [];
  for (const banner of canvasElement.querySelectorAll<HTMLElement>('.able-Banner')) {
    const icon = banner.querySelector('.able-Banner-icon')!;
    const body = banner.querySelector('.able-Banner-body')!;
    // Where the first line's capitals sit: its baseline, less half the height of a capital in its font.
    const first = (body.querySelector('.able-Banner-title') ?? body) as HTMLElement;
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;inline-size:0;block-size:0';
    first.prepend(probe);
    const baseline = probe.getBoundingClientRect().bottom;
    probe.remove();
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = getComputedStyle(first).font;
    const cap = context.measureText('H').actualBoundingBoxAscent;
    const line = baseline - cap / 2;
    // The glyph centres on the middle of the first line's capitals.
    if (Math.abs(middle(icon) - line) > 0.5) report.push(`glyph ${(middle(icon) - line).toFixed(2)}`);
    const action = banner.querySelector('.able-Banner-action');
    const dismiss = banner.querySelector('.able-Banner-dismiss');
    // The action and the dismiss button share one, wherever they are.
    if (action && dismiss && Math.abs(middle(action) - middle(dismiss)) > 0.5) report.push(`controls ${middle(action) - middle(dismiss)}`);
    const own = banner.getBoundingClientRect();
    const content = [...banner.querySelectorAll('.able-Banner-lead, .able-Banner-body, .able-Banner-controls, .able-Banner > .able-Banner-dismiss')]
      .map((el) => el.getBoundingClientRect());
    const top = Math.min(...content.map((r) => r.top)) - own.top;
    const bottom = own.bottom - Math.max(...content.map((r) => r.bottom));
    // Equal room above and below whatever the banner holds.
    if (Math.abs(top - bottom) > 0.5) report.push(`padding ${top} ${bottom}`);
  }
  return report;
}

export const Workflow: Story = { render: () => <WorkflowExample /> };

export const Keyboard: Story = {
  ...Workflow,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    // The action comes first, then the dismiss button.
    await userEvent.tab();
    const action = canvas.getByRole('button', { name: 'Reconnect' });
    await expect(action).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.getByRole('status')).toHaveTextContent('Connected');
    await expect(action).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Dismiss connection status' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(canvas.queryByRole('status')).toBeNull();
    await expect(canvas.getByRole('button', { name: 'Show connection status' })).toHaveFocus();
    // Bringing the banner back lands on its action, never on its close button.
    await userEvent.keyboard('{Enter}');
    await expect(await canvas.findByRole('button', { name: 'Disconnect' })).toHaveFocus();
  },
};
