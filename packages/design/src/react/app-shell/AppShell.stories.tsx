'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within, waitFor } from 'storybook/test';
import { useState } from 'react';
import { Button } from '../button/Button';
import { Stack, Inline, Divider } from '../layout/Layout';
import { Text, Heading } from '../text/Text';
import { AppShell, Sidebar, SidebarItem, Badge, Avatar, List, ListItem, Breadcrumbs, Breadcrumb, Link, DialogTrigger, Dialog } from '../overlays';

export default { title: 'Components/AppShell', component: AppShell } satisfies Meta<typeof AppShell>;
type Story = StoryObj<typeof AppShell>;

const plans = [
  { project: 'North Pier', owner: 'Casey Liu', files: ['Lighting plan', 'Deck elevations', 'Site survey'] },
  { project: 'East Depot', owner: 'June Park', files: ['Service routes', 'Loading bays', 'Access map'] },
  { project: 'Rail Park', owner: 'Kai Chen', files: ['Planting plan', 'Drainage study', 'Walkway details'] },
];

function Workspace({ compact, simple, fill }: { compact?: boolean; simple?: boolean; fill?: boolean }) {
  const [project, setProject] = useState(plans[0]!);
  const [browse, setBrowse] = useState(false);
  const [index, setIndex] = useState(0);
  const [approved, setApproved] = useState<string[]>([]);
  const file = project.files[index]!;
  const signed = approved.includes(file);
  return (
    <AppShell title="Plan review"
      style={{
        inlineSize: fill ? '100%' : compact ? 'min(24rem, 100%)' : 'min(76rem, 100%)',
        maxInlineSize: '100%',
        minBlockSize: fill ? '100dvh' : '16rem',
      }}
      sidebar={
        <Sidebar aria-label="Projects">
          <Text role="overline" tone="secondary" style={{ padding: 'var(--able-space-sm) var(--able-space-row-inset-x)' }}>
            Projects
          </Text>
          {plans.map(plan => (
            <SidebarItem key={plan.project} href={'#' + plan.project.toLowerCase().replace(' ', '-')}
              isCurrent={!browse && plan === project} onPress={() => { setBrowse(false); setProject(plan); setIndex(0); }}>
              {plan.project}
            </SidebarItem>
          ))}
        </Sidebar>
      }
      inspector={simple || browse ? null : (
        <Stack gap="group">
          <Stack gap="related">
            <Heading role="headline">Plan details</Heading>
            <Divider />
          </Stack>
          <Stack gap="related">
            <Text role="headline">{project.files[index]}</Text>
            <Text role="footnote" tone="secondary">Revision {4 - index} · PDF</Text>
          </Stack>
          <Stack gap="related">
            <Text role="overline" tone="secondary">Owner</Text>
            <Inline><Avatar name={project.owner} decorative size="small" />{project.owner}</Inline>
          </Stack>
        </Stack>
      )}>
      {browse ? (
        <Stack>
          <Heading level={1} role="title2">Projects</Heading>
          {plans.map(plan => (
            <Link key={plan.project} href={'#' + plan.project.toLowerCase().replace(' ', '-')}
              onPress={() => { setBrowse(false); setProject(plan); setIndex(0); }}>{plan.project}</Link>
          ))}
        </Stack>
      ) : (
        <Stack gap="group">
          <Stack gap="related">
            <Breadcrumbs aria-label="Project path">
              <Breadcrumb><Link href="#projects" onPress={() => setBrowse(true)}>Projects</Link></Breadcrumb>
              <Breadcrumb><Link>{project.project}</Link></Breadcrumb>
            </Breadcrumbs>
            <Inline justify="between">
              <Heading level={1} role="title2">{project.project}</Heading>
              <DialogTrigger>
                <Button variant={signed ? 'outline' : 'solid'}>{signed ? 'View approval' : 'Review plan'}</Button>
                <Dialog title={file} description={'Revision ' + (4 - index) + ' · Prepared by ' + project.owner}
                  actions={signed ? [{ label: 'Done', role: 'default' }] : [{ label: 'Cancel', role: 'cancel' }, {
                    label: 'Approve', role: 'default', onPress: () => setApproved(old => [...old, file]),
                  }]}>
                  {signed && <Badge tone="success">Approved</Badge>}
                </Dialog>
              </DialogTrigger>
            </Inline>
          </Stack>
          <List aria-label="Plans" style={{ minBlockSize: 'calc(3 * (max(var(--able-hit-target), var(--able-row-height), var(--able-text-headline-line) + var(--able-space-xxs) + var(--able-text-footnote-line) + 2 * var(--able-space-row-inset-y)) + var(--able-stroke-hairline)) + var(--able-stroke-hairline))' }} selectionMode="single" selectionBehavior="replace" disallowEmptySelection
            selectedKeys={[index]} onSelectionChange={keys => { if (keys !== 'all') setIndex(Number([...keys][0])); }}>
            {project.files.map((name, i) => (
              <ListItem key={name} id={i} textValue={name}>
                <Stack gap="xxs">
                  <Text role="headline" tone="inherit">{name}</Text>
                  <Text role="footnote" tone="inherit">Revision {4 - i} · PDF</Text>
                </Stack>
                {approved.includes(name) && <Badge tone="success">Approved</Badge>}
              </ListItem>
            ))}
          </List>
        </Stack>
      )}
    </AppShell>
  );
}

export const Default: Story = { render: () => <Workspace /> };
export const Desktop: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => <Workspace fill />,
};
export const WithoutInspector: Story = { render: () => <Workspace simple /> };
export const Compact: Story = { render: () => <Workspace compact /> };

export const Keyboard: Story = {
  ...Compact,
  play: async ({ canvasElement, globals }) => {
    if (globals.kits === 'all') return;
    const canvas = within(canvasElement);
    const opener = await canvas.findByRole('button', { name: 'Navigation' });
    await userEvent.tab();
    await expect(opener).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    const panel = await within(document.body).findByRole('dialog', { name: 'Navigation' });
    await waitFor(() => expect(panel.contains(document.activeElement)).toBe(true));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(opener).toHaveFocus());
  },
};
