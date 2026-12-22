import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Stack } from '../layout/Layout';
import { MenuItem } from '../menu/Menu';
import { Text } from '../text/Text';
import { Surface } from '../surface/Surface';
import { ToggleButton } from '../toggle-button/ToggleButton';
import { Button } from './Button';
import { ButtonGroup } from './ButtonGroup';
import { MenuButton } from './MenuButton';
import { SplitButton } from './SplitButton';

const meta = {
  title: 'Components/ButtonGroup',
  component: ButtonGroup,
  args: { children: null },
} satisfies Meta<typeof ButtonGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Apart, with the kit's button gap: a row of actions on the same thing. */
export const Default: Story = {
  render: () => (
    <ButtonGroup aria-label="Invoice">
      <Button variant="solid">Send invoice</Button>
      <Button>Save draft</Button>
      <Button variant="ghost">Discard</Button>
    </ButtonGroup>
  ),
};

/** `joined`: one piece with shared edges, for a tight set of commands. */
export const Joined: Story = {
  render: () => (
    <Stack gap="lg">
      <ButtonGroup joined aria-label="History">
        <Button iconStart={<Icon name="arrow-left" />}>Undo</Button>
        <Button iconEnd={<Icon name="arrow-right" />}>Redo</Button>
      </ButtonGroup>
      <ButtonGroup joined aria-label="Playback">
        <Button variant="soft" iconOnly aria-label="Previous"><Icon name="chevron-left" /></Button>
        <Button variant="soft" iconOnly aria-label="Pause"><Icon name="pause" /></Button>
        <Button variant="soft" iconOnly aria-label="Next"><Icon name="chevron-right" /></Button>
      </ButtonGroup>
      <ButtonGroup joined aria-label="Zoom">
        <Button variant="ghost">Fit</Button>
        <Button variant="ghost">Actual size</Button>
      </ButtonGroup>
      <ButtonGroup joined aria-label="Review">
        <Button variant="solid">Approve</Button>
        <Button variant="solid">Request changes</Button>
      </ButtonGroup>
      <Surface variant="raised" padding="md">
        <Stack gap="sm">
          <Text role="headline">Drawing scale</Text>
          <ButtonGroup joined aria-label="Drawing scale">
            <Button variant="soft">50%</Button>
            <Button variant="soft">100%</Button>
            <Button variant="soft">200%</Button>
          </ButtonGroup>
        </Stack>
      </Surface>
    </Stack>
  ),
  play: async ({ canvasElement }) => {
    for (const group of canvasElement.querySelectorAll('.able-ButtonGroup')) {
      for (const item of group.querySelectorAll('.able-ButtonGroup-item + .able-ButtonGroup-item')) {
        const key = item.querySelector<HTMLElement>('.able-Button')!;
        const face = getComputedStyle(key, '::after');
        const seam = getComputedStyle(item, '::before');
        if (key.dataset.variant === 'outline') {
          await expect(seam.content).toBe('none');
          await expect(face.borderInlineStartColor).not.toBe(face.backgroundColor);
        } else if (parseFloat(getComputedStyle(group).columnGap) > 0) {
          const previous = item.previousElementSibling!.getBoundingClientRect();
          const current = item.getBoundingClientRect();
          const gap = Math.max(previous.left, current.left) - Math.min(previous.right, current.right);
          await expect(gap).toBeCloseTo(parseFloat(getComputedStyle(group).columnGap), 1);
          await expect(seam.backgroundColor).toBe('rgba(0, 0, 0, 0)');
        } else {
          await expect(seam.content).not.toBe('none');
          await expect(parseFloat(seam.width)).toBeGreaterThan(0);
          await expect(seam.backgroundColor).not.toBe(face.backgroundColor);
          if (matchMedia('(forced-colors: active)').matches) {
            // ButtonFace on solid keys, ButtonText on the others.
            await expect(seam.backgroundColor).toBe(getComputedStyle(key).color);
          }
        }
      }
    }
  },
};

/** A joined set of drawing aids beside separate commands. Only the aids share seams. */
export const JoinedStates: Story = {
  render: () => (
    <Stack gap="lg">
      <ButtonGroup joined aria-label="Drawing aids">
        <ToggleButton variant="ghost" defaultSelected>Grid</ToggleButton>
        <ToggleButton variant="ghost">Axes</ToggleButton>
        <ToggleButton variant="ghost" isDisabled>Snap</ToggleButton>
      </ButtonGroup>
      <ButtonGroup aria-label="Drawing">
        <SplitButton variant="soft" label="Save" iconStart={<Icon name="check" />} menuLabel="Save options">
          <MenuItem id="copy">Save a copy</MenuItem>
        </SplitButton>
        <MenuButton label="Export">
          <MenuItem id="pdf">PDF</MenuItem>
          <MenuItem id="svg">SVG</MenuItem>
        </MenuButton>
      </ButtonGroup>
    </Stack>
  ),
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const user = userEvent.setup();
    const seams = () => Array.from(canvasElement.querySelectorAll('.able-ButtonGroup-item'))
      .filter((item) => getComputedStyle(item, '::before').content !== 'none')
      .map((item) => item.textContent);
    await expect(seams()).toEqual(['Axes', 'Snap']);
    await user.tab();
    await expect(canvas.getByRole('button', { name: 'Grid' })).toHaveFocus();
    await user.tab();
    const axes = canvas.getByRole('button', { name: 'Axes' });
    await expect(axes).toHaveFocus();
    await user.keyboard('[Space>]');
    await expect(axes).toHaveAttribute('data-pressed');
    await expect(seams()).toEqual(['Axes', 'Snap']);
    await user.keyboard('[/Space]');
    await expect(axes).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByRole('button', { name: 'Snap' })).toBeDisabled();
    await expect(seams()).toEqual(['Axes', 'Snap']);
  },
};

function DocumentActions({ onPress }: { onPress?: () => void }) {
  return (
    <ButtonGroup overflow="menu" aria-label="Document" moreLabel="More document actions">
      <Button variant="solid" priority={2} iconStart={<Icon name="upload" />} onPress={onPress}>Share</Button>
      <Button priority={1} iconStart={<Icon name="edit" />} onPress={onPress}>Rename</Button>
      <Button iconStart={<Icon name="copy" />} onPress={onPress}>Duplicate</Button>
      <Button iconStart={<Icon name="download" />} onPress={onPress}>Download</Button>
      <MenuButton label="Move to" iconStart={<Icon name="file" />} onAction={onPress}>
        <MenuItem id="archive">Archive</MenuItem>
        <MenuItem id="shared">Shared drive</MenuItem>
      </MenuButton>
      <Button tone="danger" iconStart={<Icon name="trash" />} onPress={onPress}>Delete</Button>
    </ButtonGroup>
  );
}

const widths = ['100%', '26rem', '17rem', '9rem'];

/**
 * `overflow="menu"`: the same six buttons in four widths of container. What
 * does not fit moves into the More menu, least important first: Share has
 * `priority={2}` and Rename `priority={1}`, so they are the last to go. The
 * group measures its container, not the screen.
 */
export const Overflow: Story = {
  render: () => (
    <Stack gap="lg" style={{ inlineSize: '100%' }}>
      {widths.map((width) => (
        <Stack key={width} gap="xs" style={{ inlineSize: '100%', maxInlineSize: width }}>
          <Text role="footnote" tone="secondary">{width === '100%' ? 'Full width' : width}</Text>
          <DocumentActions />
        </Stack>
      ))}
    </Stack>
  ),
};

/** Gathered at the end, as in a page header, and joined. The More button joins the piece. */
export const OverflowJoinedAtEnd: Story = {
  render: () => (
    <Stack gap="lg" style={{ inlineSize: '100%' }}>
      {['100%', '15rem'].map((width) => (
        <div key={width} style={{ inlineSize: '100%', maxInlineSize: width }}>
          <ButtonGroup overflow="menu" align="end" joined aria-label="Text style">
            <Button priority={1}>Bold</Button>
            <Button priority={1}>Italic</Button>
            <Button>Underline</Button>
            <Button>Strikethrough</Button>
            <Button>Code</Button>
          </ButtonGroup>
        </div>
      ))}
    </Stack>
  ),
};

/**
 * `collapseBelow` on a button moves it into the menu whenever the group is
 * narrower than that many pixels, even if it would fit: here Export and
 * Print leave below 480, so the row stays calm on a small pane.
 */
export const CollapseBelow: Story = {
  render: () => (
    <Stack gap="lg" style={{ inlineSize: '100%' }}>
      {['100%', '28rem'].map((width) => (
        <div key={width} style={{ inlineSize: '100%', maxInlineSize: width }}>
          <ButtonGroup overflow="menu" aria-label="Report">
            <Button variant="solid">Run report</Button>
            <Button collapseBelow={480} iconStart={<Icon name="download" />}>Export</Button>
            <Button collapseBelow={480} iconStart={<Icon name="file" />}>Print</Button>
          </ButtonGroup>
        </div>
      ))}
    </Stack>
  ),
};

/**
 * Journey: in a narrow container, Tab reaches the visible buttons and then
 * More; the hidden buttons are in its menu with their names, and choosing one
 * runs the same action.
 */
export const KeyboardOverflow: Story = {
  tags: ['!autodocs'],
  args: { onClick: fn() },
  render: (args) => (
    <div style={{ inlineSize: '100%', maxInlineSize: '17rem' }}>
      <DocumentActions onPress={args.onClick as () => void} />
    </div>
  ),
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const page = within(document.body);
    const more = await canvas.findByRole('button', { name: 'More document actions' });
    await expect(canvas.getByRole('button', { name: 'Share' })).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Delete' })).toBeNull();
    // Nothing spills out of the container.
    const group = canvas.getByRole('group', { name: 'Document' });
    await expect(more.getBoundingClientRect().right).toBeLessThanOrEqual(group.getBoundingClientRect().right + 0.5);

    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Share' })).toHaveFocus();
    more.focus();
    await userEvent.keyboard('{Enter}');
    const menu = await page.findByRole('menu');
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: 'Delete' })).toBeVisible());
    await expect(within(menu).getByRole('menuitem', { name: 'Move to' })).toHaveAttribute('aria-haspopup');
    await waitFor(() => expect(within(menu).getAllByRole('menuitem')[0]).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(args.onClick).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(more).toHaveFocus());
  },
};
