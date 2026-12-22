'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Stack } from '../layout/Layout';
import { Text } from '../text/Text';
import { Breadcrumbs, Breadcrumb, Link, type BreadcrumbsProps } from '../overlays';

export default { title: 'Components/Breadcrumbs', component: Breadcrumbs } satisfies Meta<typeof Breadcrumbs>;
type Story = StoryObj<typeof Breadcrumbs>;

function Trail(props: Omit<BreadcrumbsProps, 'children'>) {
  return (
    <Breadcrumbs aria-label="Project path" {...props}>
      <Breadcrumb><Link href="#projects">Projects</Link></Breadcrumb>
      <Breadcrumb><Link href="#pier">North Pier</Link></Breadcrumb>
      <Breadcrumb><Link>Lighting</Link></Breadcrumb>
    </Breadcrumbs>
  );
}

/** Five levels of a file path: long enough to fold in a narrow pane. */
function FilePath(props: Omit<BreadcrumbsProps, 'children'>) {
  return (
    <Breadcrumbs aria-label="File path" {...props}>
      <Breadcrumb><Link href="#projects">Projects</Link></Breadcrumb>
      <Breadcrumb><Link href="#pier">North Pier redevelopment</Link></Breadcrumb>
      <Breadcrumb><Link href="#drawings">Drawings</Link></Breadcrumb>
      <Breadcrumb><Link href="#electrical">Electrical</Link></Breadcrumb>
      <Breadcrumb><Link>Lighting layout, level 2.pdf</Link></Breadcrumb>
    </Breadcrumbs>
  );
}

const label = (text: string) => <Text role="footnote" tone="secondary">{text}</Text>;

/** The kit decides: pills in friendly kits, chevrons in technical ones. */
export const Default: Story = { render: () => <Trail /> };

export const Chevron: Story = { render: () => <Trail variant="chevron" /> };

export const Buttons: Story = { render: () => <Trail variant="button" /> };

export const Pills: Story = { render: () => <Trail variant="pill" /> };

export const Comparison: Story = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      {label('Chevron')}
      <Trail variant="chevron" aria-label="Project path, chevrons" />
      {label('Buttons')}
      <Trail variant="button" aria-label="Project path, buttons" />
      {label('Pills')}
      <Trail variant="pill" aria-label="Project path, pills" />
    </Stack>
  ),
};

/** Too long for its container: the levels after the root fold into a menu, nearest ancestors kept first. */
export const LongTrail: Story = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      {label('Full width')}
      <FilePath aria-label="File path, full width" />
      {label('20rem pane')}
      <div style={{ inlineSize: '100%', maxInlineSize: '20rem' }}><FilePath aria-label="File path, narrow pane" /></div>
      {label('12rem pane')}
      <div style={{ inlineSize: '100%', maxInlineSize: '12rem' }}><FilePath aria-label="File path, very narrow pane" /></div>
    </Stack>
  ),
};

/** `maxVisible` caps the levels shown whatever the width: the root, a menu, and the nearest levels. */
export const MaxVisible: Story = {
  render: () => (
    <Stack style={{ inlineSize: '100%' }}>
      <FilePath maxVisible={3} aria-label="File path, three levels" />
      <FilePath maxVisible={3} variant="chevron" aria-label="File path, three levels, chevrons" />
    </Stack>
  ),
};

export const Disabled: Story = { render: () => <Trail isDisabled /> };

/** Short enough to keep the root at 320 px, so the journey is the same at every width. */
function ShortPath() {
  return (
    <Breadcrumbs aria-label="File path" maxVisible={2}>
      <Breadcrumb><Link href="#projects">Projects</Link></Breadcrumb>
      <Breadcrumb><Link href="#pier">North Pier redevelopment</Link></Breadcrumb>
      <Breadcrumb><Link href="#drawings">Drawings</Link></Breadcrumb>
      <Breadcrumb><Link href="#electrical">Electrical</Link></Breadcrumb>
      <Breadcrumb><Link>Level 2.pdf</Link></Breadcrumb>
    </Breadcrumbs>
  );
}

export const Keyboard: Story = {
  render: () => <ShortPath />,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const nav = canvas.getByRole('navigation', { name: 'File path' });
    await expect(within(nav).getByRole('list')).toBeInTheDocument();
    await userEvent.tab();
    await expect(canvas.getByRole('link', { name: 'Projects' })).toHaveFocus();
    await userEvent.tab();
    const more = canvas.getByRole('button', { name: 'Show 3 more levels' });
    await expect(more).toHaveFocus();
    // The current page is text, not a stop: Tab leaves the trail.
    await expect(canvas.getByText('Level 2.pdf')).toHaveAttribute('aria-current', 'page');
    await expect(canvas.queryByRole('link', { name: 'Level 2.pdf' })).toBeNull();
    await userEvent.keyboard('{Enter}');
    const menu = await within(document.body).findByRole('menu');
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: 'North Pier redevelopment' })).toHaveFocus());
    await userEvent.keyboard('{ArrowDown}');
    await expect(within(menu).getByRole('menuitem', { name: 'Drawings' })).toHaveFocus();
    await expect(within(menu).getByRole('menuitem', { name: 'Electrical' })).toHaveAttribute('href', '#electrical');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(more).toHaveFocus());
  },
};
