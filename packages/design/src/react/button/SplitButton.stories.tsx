import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Inline, Stack } from '../layout/Layout';
import { MenuItem } from '../menu/Menu';
import { Text } from '../text/Text';
import { SplitButton } from './SplitButton';

const meta = {
  title: 'Components/SplitButton',
  component: SplitButton,
  args: { label: 'Send', children: null, onPress: fn(), onAction: fn() },
} satisfies Meta<typeof SplitButton>;

export default meta;
type Story = StoryObj<typeof meta>;

const ways = (
  <>
    <MenuItem id="later" iconStart={<Icon name="clock" />}>Send later…</MenuItem>
    <MenuItem id="draft" iconStart={<Icon name="file" />}>Save as draft</MenuItem>
    <MenuItem id="test" iconStart={<Icon name="message" />}>Send a test to myself</MenuItem>
  </>
);

/** One main action, with its alternatives behind the chevron. */
export const Default: Story = {
  render: (args) => <SplitButton {...args} variant="solid" menuLabel="More ways to send">{ways}</SplitButton>,
};

export const Variants: Story = {
  render: (args) => (
    <Stack gap="lg">
      <Inline gap="md">
        <SplitButton {...args} variant="solid" menuLabel="More ways to send">{ways}</SplitButton>
        <SplitButton {...args} variant="soft" menuLabel="More ways to send">{ways}</SplitButton>
        <SplitButton {...args} menuLabel="More ways to send">{ways}</SplitButton>
        <SplitButton {...args} variant="solid" tone="danger" label="Delete" menuLabel="Other ways to remove">
          <MenuItem id="archive">Archive instead</MenuItem>
          <MenuItem id="all">Delete all 12 versions</MenuItem>
        </SplitButton>
      </Inline>
      <Inline gap="md">
        <SplitButton {...args} variant="solid" size="small" iconStart={<Icon name="upload" />} label="Deploy" menuLabel="Other deploy targets">
          <MenuItem id="staging">Deploy to staging</MenuItem>
          <MenuItem id="preview">Create a preview</MenuItem>
        </SplitButton>
        <SplitButton {...args} size="large" menuLabel="More ways to send">{ways}</SplitButton>
        <SplitButton {...args} isDisabled menuLabel="More ways to send">{ways}</SplitButton>
      </Inline>
    </Stack>
  ),
};

/** The main button can show what became of the press, like any button. */
export const WithAction: Story = {
  render: (args) => (
    <SplitButton
      {...args}
      variant="solid"
      iconStart={<Icon name="upload" />}
      label="Publish"
      menuLabel="Other ways to publish"
      action={() => new Promise((resolve) => setTimeout(resolve, 1200))}
    >
      <MenuItem id="schedule">Schedule…</MenuItem>
      <MenuItem id="unlisted">Publish unlisted</MenuItem>
    </SplitButton>
  ),
};

/**
 * `longPress`: holding the main button opens the same menu. It is a shortcut
 * and never the only way: the chevron is always there, the context-menu key
 * or Shift + F10 does it from the keyboard, and the button's description
 * says so to assistive technology.
 */
export const LongPress: Story = {
  render: (args) => (
    <Stack gap="xs">
      <SplitButton {...args} variant="solid" longPress menuLabel="More ways to send">{ways}</SplitButton>
      <Text role="footnote" tone="secondary">Press to send. Hold, or use the chevron, for other ways.</Text>
    </Stack>
  ),
};

/**
 * Journey: Tab reaches the action, then the chevron. Enter on the action
 * acts; Enter on the chevron opens the menu; choosing returns focus to the
 * chevron.
 */
export const Keyboard: Story = {
  tags: ['!autodocs'],
  render: (args) => <SplitButton {...args} variant="solid" menuLabel="More ways to send">{ways}</SplitButton>,
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(document.body);
    const send = canvas.getByRole('button', { name: 'Send' });
    const more = canvas.getByRole('button', { name: 'More ways to send' });
    await userEvent.tab();
    await expect(send).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onPress).toHaveBeenCalledTimes(1);
    await userEvent.tab();
    await expect(more).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await page.findByRole('menu');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(args.onAction).toHaveBeenCalledWith('draft'));
    await waitFor(() => expect(more).toHaveFocus());
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};

/**
 * Journey: the keyboard's way of asking for the held press. Shift + F10 on
 * the main button opens the menu without sending, and the hint is in the
 * button's description.
 */
export const KeyboardLongPress: Story = {
  tags: ['!autodocs'],
  render: (args) => <SplitButton {...args} variant="solid" longPress menuLabel="More ways to send">{ways}</SplitButton>,
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const page = within(document.body);
    const send = within(canvasElement).getByRole('button', { name: 'Send' });
    await expect(send).toHaveAccessibleDescription(/Shift \+ F10/);
    await userEvent.tab();
    await expect(send).toHaveFocus();
    // What the browser dispatches for the context-menu key and for Shift + F10.
    send.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 0, detail: 0 }));
    const menu = await page.findByRole('menu');
    await expect(within(menu).getAllByRole('menuitem')).toHaveLength(3);
    await expect(args.onPress).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
  },
};

/**
 * Journey: a held pointer press opens the menu and does not send; a short
 * press sends.
 */
export const PointerLongPress: Story = {
  tags: ['!autodocs'],
  render: (args) => <SplitButton {...args} variant="solid" longPress menuLabel="More ways to send">{ways}</SplitButton>,
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const page = within(document.body);
    const send = within(canvasElement).getByRole('button', { name: 'Send' });
    const user = userEvent.setup();
    await user.pointer({ keys: '[MouseLeft>]', target: send });
    await page.findByRole('menu', {}, { timeout: 1500 });
    await user.pointer({ keys: '[/MouseLeft]', target: send });
    await expect(args.onPress).not.toHaveBeenCalled();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
    await user.click(send);
    await expect(args.onPress).toHaveBeenCalledTimes(1);
  },
};
