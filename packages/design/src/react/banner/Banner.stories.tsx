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

/**
 * The action sits on the trailing side while it fits beside the message, and
 * under the text when the message wraps. The dismiss button always stays in
 * the top trailing corner, level with the first line.
 */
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
 * text. The glyph and the dismiss button stay on the first line, in the top
 * corners.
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

/** Checks the alignment rules in every banner on the canvas, in whatever kit it is drawn. */
function measureBanners(canvasElement: HTMLElement) {
  const report: string[] = [];
  const near = (a: number, b: number) => Math.abs(a - b) <= 0.5;
  for (const banner of canvasElement.querySelectorAll<HTMLElement>('.able-Banner')) {
    const own = banner.getBoundingClientRect();
    const rtl = getComputedStyle(banner).direction === 'rtl';
    const icon = banner.querySelector('.able-Banner-icon')!.getBoundingClientRect();
    const body = banner.querySelector<HTMLElement>('.able-Banner-body')!;
    const box = body.getBoundingClientRect();
    // The middle of the first line: the body's top, past its padding, plus half a line.
    const style = getComputedStyle(body.querySelector('.able-Banner-title') ?? body);
    const line = box.top + Number.parseFloat(getComputedStyle(body).paddingTop) + Number.parseFloat(style.lineHeight) / 2;
    const middle = (r: DOMRect) => r.top + r.height / 2;
    if (!near(middle(icon), line)) report.push(`glyph off the first line by ${(middle(icon) - line).toFixed(2)}`);
    // The glyph is as far from the start edge as from the top.
    const start = rtl ? own.right - icon.right : icon.left - own.left;
    if (!near(start, icon.top - own.top)) report.push(`glyph inset ${start.toFixed(2)} from the side, ${(icon.top - own.top).toFixed(2)} from the top`);
    const dismiss = banner.querySelector('.able-Banner-dismiss');
    if (dismiss) {
      // Top trailing corner, centred on the first line, its glyph inset alike from the end and the top.
      if (dismiss.parentElement !== banner) report.push('dismiss is not in the corner column');
      if (!near(middle(dismiss.getBoundingClientRect()), line)) report.push(`dismiss off the first line by ${(middle(dismiss.getBoundingClientRect()) - line).toFixed(2)}`);
      const glyph = dismiss.querySelector('svg')!.getBoundingClientRect();
      const end = rtl ? glyph.left - own.left : own.right - glyph.right;
      if (!near(end, glyph.top - own.top)) report.push(`close glyph inset ${end.toFixed(2)} from the side, ${(glyph.top - own.top).toFixed(2)} from the top`);
    }
    const action = banner.querySelector('.able-Banner-action');
    if (action) {
      const r = action.getBoundingClientRect();
      const beside = r.top < box.bottom - 0.5;
      // Beside the text it centres on the first line; under it, it lines up with the text.
      if (beside && !near(middle(r), line)) report.push(`action off the first line by ${(middle(r) - line).toFixed(2)}`);
      if (!beside && !near(rtl ? r.right : r.left, rtl ? box.right : box.left)) report.push('action not under the text');
    }
    const content = [...banner.querySelectorAll('.able-Banner-lead, .able-Banner-body, .able-Banner-action, .able-Banner-dismiss')]
      .map((el) => el.getBoundingClientRect());
    const top = Math.min(...content.map((r) => r.top)) - own.top;
    const bottom = own.bottom - Math.max(...content.map((r) => r.bottom));
    // Equal room above and below whatever the banner holds.
    if (!near(top, bottom)) report.push(`padding ${top} ${bottom}`);
  }
  return report;
}

export const Workflow: Story = {
  render: () => <WorkflowExample />,
  play: async ({ canvasElement }) => {
    await expect(measureBanners(canvasElement)).toEqual([]);
  },
};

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
    // Leave the original recovery action highlighted for keyboard review.
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('button', { name: 'Reconnect' })).toHaveFocus();
  },
};
