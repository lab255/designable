import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { Icon } from '../icon/Icon';
import { Inline } from '../layout/Layout';
import { MenuItem, MenuSection, MenuSeparator } from '../menu/Menu';
import { MenuButton } from './MenuButton';

const meta = {
  title: 'Components/MenuButton',
  component: MenuButton,
  args: { label: 'Export', children: null, onAction: fn() },
} satisfies Meta<typeof MenuButton>;

export default meta;
type Story = StoryObj<typeof meta>;

const formats = (
  <>
    <MenuItem id="pdf" description="Fixed layout, for print">PDF</MenuItem>
    <MenuItem id="csv" description="Rows and columns, for a spreadsheet">CSV</MenuItem>
    <MenuItem id="json">JSON</MenuItem>
  </>
);

/** A button that opens a menu. The chevron says so before it is pressed. */
export const Default: Story = {
  render: (args) => <MenuButton {...args} iconStart={<Icon name="download" />}>{formats}</MenuButton>,
};

/** Every variant and size of Button. An icon-only menu button has no chevron, so its name says what it holds. */
export const Variants: Story = {
  render: (args) => (
    <Inline gap="md">
      <MenuButton {...args} variant="solid" label="New">
        <MenuItem id="project" iconStart={<Icon name="layers" />}>Project</MenuItem>
        <MenuItem id="folder" iconStart={<Icon name="file" />}>Folder</MenuItem>
        <MenuItem id="member" iconStart={<Icon name="user" />}>Team member</MenuItem>
      </MenuButton>
      <MenuButton {...args} variant="soft" size="small" label="Sort">
        <MenuItem id="recent">Most recent</MenuItem>
        <MenuItem id="name">Name</MenuItem>
      </MenuButton>
      <MenuButton {...args} variant="ghost" iconOnly aria-label="More actions for Q3 forecast" label={<Icon name="more" />} placement="bottom end">
        <MenuSection aria-label="Edit">
          <MenuItem id="rename">Rename</MenuItem>
          <MenuItem id="duplicate">Duplicate</MenuItem>
        </MenuSection>
        <MenuSeparator />
        <MenuItem id="delete" tone="danger">Delete</MenuItem>
      </MenuButton>
      <MenuButton {...args} isDisabled>{formats}</MenuButton>
    </Inline>
  ),
};

/** A menu that holds a choice: pass `selectionMode` through `menuProps`. */
export const Selection: Story = {
  render: (args) => (
    <MenuButton {...args} label="Density" menuProps={{ selectionMode: 'single', defaultSelectedKeys: ['regular'] }}>
      <MenuItem id="compact">Compact</MenuItem>
      <MenuItem id="regular">Regular</MenuItem>
      <MenuItem id="comfortable">Comfortable</MenuItem>
    </MenuButton>
  ),
};

/** Journey: open with Enter, move with the arrow keys, choose with Enter; focus returns to the button. Escape closes without choosing. */
export const Keyboard: Story = {
  tags: ['!autodocs'],
  render: (args) => <MenuButton {...args}>{formats}</MenuButton>,
  play: async ({ canvasElement, args, globals }) => {
    if (globals.kits === 'all') return;
    const page = within(document.body);
    const button = within(canvasElement).getByRole('button', { name: 'Export' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button).toHaveAttribute('aria-haspopup');
    await userEvent.keyboard('{Enter}');
    const menu = await page.findByRole('menu');
    await expect(menu).toHaveAccessibleName('Export');
    await userEvent.keyboard('{ArrowDown}');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(args.onAction).toHaveBeenCalledWith('csv'));
    await waitFor(() => expect(button).toHaveFocus());

    await userEvent.keyboard('{ArrowDown}');
    await page.findByRole('menu');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('menu')).toBeNull());
    await waitFor(() => expect(button).toHaveFocus());
    await expect(args.onAction).toHaveBeenCalledTimes(1);
  },
};
