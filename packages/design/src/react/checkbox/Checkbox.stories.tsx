import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Grid, Inline, Stack } from '../layout/Layout';
import { SettingList } from '../switch/SettingList';
import { Switch } from '../switch/Switch';
import { Heading } from '../text/Text';
import { Checkbox, CheckboxGroup } from './Checkbox';

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { children: 'Email me the weekly digest', onChange: fn() },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithDescription: Story = {
  args: { description: 'One message on Monday mornings. Nothing else.', defaultSelected: true },
};

/** Off, on and mixed, each at rest, disabled, invalid and read-only. */
export const States: Story = {
  render: (args) => (
    <Inline gap="xxl" align="start">
      <Stack gap="xs">
        <Checkbox {...args}>Off</Checkbox>
        <Checkbox {...args} defaultSelected>On</Checkbox>
        <Checkbox {...args} isIndeterminate>Mixed</Checkbox>
      </Stack>
      <Stack gap="xs">
        <Checkbox {...args} isDisabled>Disabled, off</Checkbox>
        <Checkbox {...args} isDisabled defaultSelected>Disabled, on</Checkbox>
        <Checkbox {...args} isDisabled isIndeterminate>Disabled, mixed</Checkbox>
      </Stack>
      <Stack gap="xs">
        <Checkbox {...args} isInvalid>Invalid, off</Checkbox>
        <Checkbox {...args} isInvalid defaultSelected>Invalid, on</Checkbox>
      </Stack>
      <Stack gap="xs">
        <Checkbox {...args} isReadOnly>Read only, off</Checkbox>
        <Checkbox {...args} isReadOnly defaultSelected>Read only, on</Checkbox>
      </Stack>
    </Inline>
  ),
};

/** A group produces a list of values and owns the label, help and error. */
export const Group: Story = {
  render: () => (
    <CheckboxGroup label="Notify me about" description="You can change these at any time." defaultValue={['mentions', 'outages']}>
      <Checkbox value="mentions">Mentions and replies</Checkbox>
      <Checkbox value="reviews">Review requests</Checkbox>
      <Checkbox value="outages" description="Sent to everyone on call, day or night.">Outages</Checkbox>
      <Checkbox value="billing" isDisabled description="Only workspace owners receive invoices.">Billing</Checkbox>
    </CheckboxGroup>
  ),
};

export const Horizontal: Story = {
  render: () => (
    <CheckboxGroup label="Working days" orientation="horizontal" defaultValue={['mon', 'tue', 'wed', 'thu', 'fri']}>
      <Checkbox value="mon">Mon</Checkbox>
      <Checkbox value="tue">Tue</Checkbox>
      <Checkbox value="wed">Wed</Checkbox>
      <Checkbox value="thu">Thu</Checkbox>
      <Checkbox value="fri">Fri</Checkbox>
      <Checkbox value="sat">Sat</Checkbox>
      <Checkbox value="sun">Sun</Checkbox>
    </CheckboxGroup>
  ),
};

/** Cards suit a few weighty options. The whole card is the target. */
export const Cards: Story = {
  render: () => (
    <CheckboxGroup label="Add to your plan" variant="card" defaultValue={['sso']} style={{ inlineSize: 'min(24rem, 88vw)' }}>
      <Checkbox value="sso" description="SAML and SCIM for your identity provider.">Single sign-on</Checkbox>
      <Checkbox value="audit" description="Every change, kept for seven years.">Audit log</Checkbox>
      <Checkbox value="residency" isDisabled description="Available on the Enterprise plan.">Data residency</Checkbox>
    </CheckboxGroup>
  ),
};

/** Cards with the box at the trailing edge, centred on the title and its help. */
export const CardsControlAtEnd: Story = {
  render: () => (
    <CheckboxGroup label="Add to your plan" variant="card" defaultValue={['sso']} style={{ inlineSize: '100%', maxInlineSize: '24rem' }}>
      <Checkbox value="sso" controlPosition="end" description="SAML and SCIM for your identity provider.">Single sign-on</Checkbox>
      <Checkbox value="audit" controlPosition="end" description="Every change, kept for seven years.">Audit log</Checkbox>
      <Checkbox value="support" controlPosition="end">Priority support</Checkbox>
    </CheckboxGroup>
  ),
};

/** A parent checkbox shows a dash while only some of its children are selected. */
export const SelectAll: Story = {
  render: function SelectAllStory() {
    const all = ['north', 'south', 'east'];
    const [value, setValue] = useState(['north']);
    return (
      <Stack gap="xs">
        <Checkbox
          isSelected={value.length === all.length}
          isIndeterminate={value.length > 0 && value.length < all.length}
          onChange={(on) => setValue(on ? all : [])}
        >
          All lines
        </Checkbox>
        <CheckboxGroup aria-label="Lines" value={value} onChange={setValue} style={{ paddingInlineStart: 'var(--able-space-xl)' }}>
          <Checkbox value="north">North line</Checkbox>
          <Checkbox value="south">South line</Checkbox>
          <Checkbox value="east">East line</Checkbox>
        </CheckboxGroup>
      </Stack>
    );
  },
};

export const GroupInvalid: Story = {
  render: () => (
    <CheckboxGroup label="Notify me about" isInvalid errorMessage="Choose at least one, or turn notifications off." isRequired>
      <Checkbox value="mentions">Mentions and replies</Checkbox>
      <Checkbox value="reviews">Review requests</Checkbox>
    </CheckboxGroup>
  ),
};

/** Keyboard focus rings the box; on a card it rings the whole card. */
export const Focus: Story = {
  render: (args) => (
    <Stack gap="lg">
      <Stack gap="xs">
        <Checkbox {...args}>Off</Checkbox>
        <Checkbox {...args} defaultSelected>On</Checkbox>
        <Checkbox {...args} isInvalid>Invalid</Checkbox>
      </Stack>
      <CheckboxGroup aria-label="Add-ons" variant="card" defaultValue={['sso']}>
        <Checkbox value="sso" description="SAML and SCIM for your identity provider.">Single sign-on</Checkbox>
      </CheckboxGroup>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    // Shows the state in every kit at once. The keyboard journeys test the real thing.
    canvasElement.querySelectorAll('.able-Checkbox-button').forEach((el) => el.setAttribute('data-focus-visible', 'true'));
  },
};

/**
 * In a wide column, the label and its help lead and the box sits at the far
 * edge, centred on both. The whole row is the target.
 */
export const ControlAtEnd: Story = {
  render: () => (
    <CheckboxGroup label="Email me when" defaultValue={['comments']} style={{ inlineSize: '100%', maxInlineSize: '30rem' }}>
      <Checkbox value="comments" controlPosition="end" description="Replies to your comments and posts that mention you.">Someone comments</Checkbox>
      <Checkbox value="follows" controlPosition="end">Someone follows you</Checkbox>
      <Checkbox value="digest" controlPosition="end" description="A summary of the week’s most-read posts, every Monday morning.">Weekly digest</Checkbox>
      <Checkbox value="product" controlPosition="end" isDisabled description="Required while your trial is active.">Product updates</Checkbox>
    </CheckboxGroup>
  ),
};

/**
 * A settings column mixing switches (take effect now) and checkboxes (wait
 * for Save). Every row is on one rhythm, and every control is centred on one
 * line at the trailing edge, whatever its width.
 */
export const SettingsColumn: Story = {
  render: () => (
    <Stack gap="sm" style={{ inlineSize: '100%', maxInlineSize: '30rem' }}>
      <Heading level={3} role="headline" id="notify-heading">Notifications</Heading>
      <SettingList aria-labelledby="notify-heading">
        <Switch controlPosition="end" defaultSelected description="Banners and sounds on this device.">Push notifications</Switch>
        <Checkbox controlPosition="end" defaultSelected>Include message previews</Checkbox>
        <Checkbox controlPosition="end" description="Off between 10 pm and 7 am, unless someone marks it urgent.">Quiet hours</Checkbox>
        <Switch controlPosition="end">Badge the app icon</Switch>
        <Checkbox controlPosition="end" isDisabled defaultSelected description="Managed by your organisation.">Security alerts</Checkbox>
      </SettingList>
    </Stack>
  ),
};

/**
 * The same choices with help under each option, and with the help in tips.
 * With tips every row is one height: the dense alternative for long lists.
 */
export const DescriptionsAsTips: Story = {
  render: () => {
    const options = (display: 'inline' | 'tip') => [
      <Checkbox key="analytics" value="analytics" descriptionDisplay={display} description="Pages you visit and features you use, without your name.">Usage analytics</Checkbox>,
      <Checkbox key="crash" value="crash" descriptionDisplay={display}>Crash reports</Checkbox>,
      <Checkbox key="personal" value="personal" descriptionDisplay={display} description="Suggestions based on what you have read and saved.">Personalised recommendations</Checkbox>,
      <Checkbox key="partners" value="partners" descriptionDisplay={display} description="Shared with advertising partners to measure campaigns.">Partner measurement</Checkbox>,
    ];
    return (
      <Grid minColumnWidth="15rem" gap="xl" style={{ inlineSize: '100%', maxInlineSize: '44rem' }}>
        <CheckboxGroup label="Help under each option" defaultValue={['crash']}>{options('inline')}</CheckboxGroup>
        <CheckboxGroup label="Help in tips" defaultValue={['crash']}>{options('tip')}</CheckboxGroup>
      </Grid>
    );
  },
};

/** A group's own help can live in a tip beside its label too. Errors always show in place. */
export const GroupTip: Story = {
  render: () => (
    <CheckboxGroup
      label="Share with"
      descriptionDisplay="tip"
      description="People you share with can see the file, comment and download a copy."
      isInvalid
      errorMessage="Choose at least one team."
      style={{ inlineSize: '100%', maxInlineSize: '24rem' }}
    >
      <Checkbox value="design">Design</Checkbox>
      <Checkbox value="research">Research</Checkbox>
    </CheckboxGroup>
  ),
};

/** Journey: a row with the box at the end is one tab stop; Space toggles it, and its help is its description. */
export const KeyboardControlAtEnd: Story = {
  args: { controlPosition: 'end', description: 'A summary of the week’s most-read posts, every Monday morning.', children: 'Weekly digest' },
  tags: ['!autodocs'],
  render: (args) => <div style={{ inlineSize: '100%', maxInlineSize: '30rem' }}><Checkbox {...args} /></div>,
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const box = within(canvasElement).getByRole('checkbox', { name: 'Weekly digest' });
    await expect(box).toHaveAccessibleDescription('A summary of the week’s most-read posts, every Monday morning.');
    await userEvent.tab();
    await expect(box).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(box).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith(true);
    // The help is part of the target: what a press on it lands on is the checkbox's label.
    const help = canvasElement.querySelector('.able-Checkbox-description')!.getBoundingClientRect();
    const hit = document.elementFromPoint(help.left + help.width / 2, help.top + help.height / 2) as HTMLElement;
    await expect(hit.closest('.able-Checkbox-button')).not.toBeNull();
    await userEvent.click(hit);
    await expect(box).not.toBeChecked();
  },
};

/** Journey: a tip is its own tab stop after the checkbox; pressing it shows the help and does not toggle the box. */
export const KeyboardTip: Story = {
  args: { descriptionDisplay: 'tip', description: 'Suggestions based on what you have read and saved.', children: 'Personalised recommendations' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const box = canvas.getByRole('checkbox', { name: 'Personalised recommendations' });
    await expect(box).toHaveAccessibleDescription('Suggestions based on what you have read and saved.');
    const tip = canvas.getByRole('button', { name: 'About Personalised recommendations' });
    await userEvent.tab();
    await expect(box).toHaveFocus();
    await userEvent.tab();
    await expect(tip).toHaveFocus();
    await within(document.body).findByRole('tooltip');
    await userEvent.click(tip);
    await expect(box).not.toBeChecked();
    await waitFor(() => expect(within(document.body).getByRole('tooltip')).toBeVisible());
  },
};

/**
 * Journey: point at a tip until it opens, then press it. The tip that is
 * already open stays open through the press, with no close and reopen, and is
 * pinned once the pointer leaves.
 */
export const HoverThenPressTip: Story = {
  args: { descriptionDisplay: 'tip', description: 'Pages you visit and features you use, without your name.', children: 'Usage analytics' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const body = within(document.body);
    const tip = within(canvasElement).getByRole('button', { name: 'About Usage analytics' });
    // Tooltips open on hover once the pointer is the way in use: a press on empty canvas says so.
    await userEvent.click(canvasElement);
    await userEvent.hover(tip);
    const bubble = await body.findByRole('tooltip', undefined, { timeout: 3000 });
    // The bubble starting to leave, or leaving the page, counts as a close.
    let closed = 0;
    const watch = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'attributes' && record.target === bubble && bubble.hasAttribute('data-exiting')) closed += 1;
        for (const node of record.removedNodes) {
          if (node === bubble || (node instanceof Element && node.contains(bubble))) closed += 1;
        }
      }
    });
    watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-exiting'] });
    await userEvent.click(tip);
    await new Promise((resolve) => setTimeout(resolve, 400));
    watch.disconnect();
    await expect(closed).toBe(0);
    await expect(body.getByRole('tooltip')).toBe(bubble);
    await userEvent.unhover(tip);
    await new Promise((resolve) => setTimeout(resolve, 600));
    await expect(body.getByRole('tooltip')).toBeVisible();
    // A second press puts it away.
    await userEvent.click(tip);
    await waitFor(() => expect(body.queryByRole('tooltip')).toBeNull());
  },
};

/**
 * Journey: a held box gives from its centre, in a settings column as
 * anywhere. Its centre stays put while it is held and after it is let go.
 */
export const PressFromCentre: Story = {
  ...SettingsColumn,
  tags: ['!autodocs'],
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const middle = (el: Element): [number, number] => {
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.top + r.height / 2];
    };
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    for (const row of canvasElement.querySelectorAll('.able-Checkbox:not([data-disabled])')) {
      const box = row.querySelector('.able-Checkbox-box')!;
      const rest = middle(box);
      const button = row.querySelector('.able-Checkbox-button')!;
      await userEvent.pointer({ keys: '[MouseLeft>]', target: button });
      for (let i = 0; i < 4; i += 1) {
        await frame();
        const [x, y] = middle(box);
        await expect(Math.abs(x - rest[0]) + Math.abs(y - rest[1])).toBeLessThan(0.05);
      }
      await userEvent.pointer({ keys: '[/MouseLeft]', target: button });
      for (let i = 0; i < 4; i += 1) {
        await frame();
        const [x, y] = middle(box);
        await expect(Math.abs(x - rest[0]) + Math.abs(y - rest[1])).toBeLessThan(0.05);
      }
    }
  },
};

/** Journey: reach it with Tab, toggle with Space, and the state is exposed as a checkbox. */
export const KeyboardToggle: Story = {
  args: { description: 'One message on Monday mornings. Nothing else.' },
  tags: ['!autodocs'],
  play: async ({ canvasElement, args }) => {
    const box = within(canvasElement).getByRole('checkbox', { name: 'Email me the weekly digest' });
    await expect(box).toHaveAccessibleDescription('One message on Monday mornings. Nothing else.');
    await userEvent.tab();
    await expect(box).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(box).toBeChecked();
    await expect(args.onChange).toHaveBeenLastCalledWith(true);
    await userEvent.keyboard(' ');
    await expect(box).not.toBeChecked();
    await userEvent.keyboard(' ');
  },
};

/** Journey: each checkbox in a group is its own tab stop and carries the group's name. */
export const KeyboardGroup: Story = {
  ...Group,
  tags: ['!autodocs'],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group', { name: 'Notify me about' });
    await expect(group).toHaveAccessibleDescription('You can change these at any time.');
    await userEvent.tab();
    await expect(canvas.getByRole('checkbox', { name: 'Mentions and replies' })).toHaveFocus();
    await userEvent.tab();
    const reviews = canvas.getByRole('checkbox', { name: 'Review requests' });
    await expect(reviews).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect(reviews).toBeChecked();
    await expect(canvas.getByRole('checkbox', { name: 'Billing' })).toBeDisabled();
  },
};
