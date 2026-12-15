'use client';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useRef, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Button } from '../button/Button';
import { TextField } from '../field/TextField';
import { Icon } from '../icon/Icon';
import { Inline, Stack } from '../layout/Layout';
import { SearchField } from '../search-field/SearchField';
import { Heading, Text } from '../text/Text';
import {
  AlertDialog, Cell, Column, Dialog, DialogTrigger, EmptyState, List, ListItem,
  Menu, MenuItem, MenuTrigger, Popover, Row, Table, TableBody, TableHeader, Toast, ToastQueue,
} from '../overlays';

export default {
  title: 'Journeys/Projects', tags: ['!autodocs'], parameters: { layout: 'fullscreen' },
} satisfies Meta;

const initial = [
  { name: 'North Pier', owner: 'Casey Liu' },
  { name: 'East Depot', owner: 'June Park' },
  { name: 'Rail Park', owner: 'Kai Chen' },
];
type Project = typeof initial[number];

function ProjectFiles() {
  const [queue] = useState(() => new ToastQueue());
  const [projects, setProjects] = useState(initial);
  const [draft, setDraft] = useState('');
  const [removed, setRemoved] = useState<string[]>([]);
  const [pending, setPending] = useState<Project>(initial[0]!);
  const [panel, setPanel] = useState<'details' | 'delete'>();
  const [query, setQuery] = useState(() => new URL(location.href).searchParams.get('projectFilter') ?? '');
  const [narrow, setNarrow] = useState(() => matchMedia('(width < 480px)').matches);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const heading = useRef<HTMLHeadingElement>(null);
  const restore = useRef<HTMLElement | null>(null);
  const active = projects.filter(p => !removed.includes(p.name));
  const visible = active.filter(p => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const duplicate = projects.some(p => p.name.toLowerCase() === draft.trim().toLowerCase());

  useEffect(() => {
    const small = matchMedia('(width < 480px)');
    const update = () => setNarrow(small.matches);
    small.addEventListener('change', update);
    return () => small.removeEventListener('change', update);
  }, []);

  function filter(value: string) {
    setQuery(value);
    const url = new URL(location.href);
    if (value) url.searchParams.set('projectFilter', value);
    else url.searchParams.delete('projectFilter');
    history.replaceState(history.state, '', url);
  }

  function create() {
    setProjects(old => [{ name: draft.trim(), owner: 'You' }, ...old]);
    setDraft('');
    filter('');
  }

  function confirm() {
    const index = visible.indexOf(pending);
    const neighbour = visible[index + 1] ?? visible[index - 1];
    restore.current = neighbour ? buttons.current.get(neighbour.name)! : heading.current;
    setRemoved(old => [...old, pending.name]);
    queue.add({
      title: pending.name + ' deleted',
      action: { label: 'Undo', onPress: () => setRemoved(old => old.filter(item => item !== pending.name)) },
    });
  }

  function actions(project: Project) {
    const { name } = project;
    function open(next: 'details' | 'delete') {
      restore.current = buttons.current.get(name) ?? null;
      setPending(project);
      setPanel(next);
    }
    return (
      <MenuTrigger>
        <Button iconOnly aria-label={'Actions for ' + name}
          ref={node => { if (node) buttons.current.set(name, node); else buttons.current.delete(name); }}>
          <Icon name="more" size="large" style={{ strokeWidth: 'calc(var(--able-icon-stroke) * 1.5)' }} />
        </Button>
        <Popover placement="bottom end">
          <Menu aria-label={name}>
            <MenuItem onAction={() => open('details')}>View details</MenuItem>
            <MenuItem tone="danger" onAction={() => open('delete')}>Delete</MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>
    );
  }

  return (
    <Stack gap="group" style={{ maxInlineSize: '54rem', marginInline: 'auto', padding: 'var(--able-space-window-margin)' }}>
      <Inline justify="between">
        <Heading level={1} ref={heading} tabIndex={-1} role="title1">Projects</Heading>
        <DialogTrigger>
          <Button variant="solid" iconStart={<Icon name="add" />}>New project</Button>
          <Dialog title="New project" actions={[
            { role: 'cancel', label: 'Cancel' },
            { role: 'default', label: 'Create', isDisabled: !draft.trim() || duplicate, onPress: create },
          ]}>
            <TextField label="Project name" autoFocus value={draft} onChange={setDraft}
              description={duplicate ? 'This name is already in use.' : undefined} />
          </Dialog>
        </DialogTrigger>
      </Inline>
      <SearchField aria-label="Filter projects" placeholder="Filter projects" value={query} onChange={filter} />
      {!visible.length ? (
        active.length ? (
          <EmptyState title="No matching projects" icon={<Icon name="search" />}
            action={<Button onPress={() => filter('')}>Clear filter</Button>}>
            Try a different project name.
          </EmptyState>
        ) : (
          <EmptyState title="No projects" icon={<Icon name="layers" />}>
            Choose New project to start sharing plans.
          </EmptyState>
        )
      ) : narrow ? (
        <List aria-label="Projects">
          {visible.map(p => (
            <ListItem focusMode="child" key={p.name} id={p.name} textValue={p.name}>
              <Stack gap="xxs" style={{ flex: 1, minInlineSize: 0, overflowWrap: 'anywhere' }}>
                <Text role="headline">{p.name}</Text>
                <Text role="footnote" tone="secondary">{p.owner}</Text>
              </Stack>
              {actions(p)}
            </ListItem>
          ))}
        </List>
      ) : (
        <Table aria-label="Projects">
          <TableHeader>
            <Column isRowHeader>Project</Column>
            <Column>Owner</Column>
            <Column align="end">Actions</Column>
          </TableHeader>
          <TableBody>
            {visible.map(p => (
              <Row key={p.name} id={p.name} textValue={p.name}>
                <Cell style={{ overflowWrap: 'anywhere' }}>{p.name}</Cell>
                <Cell>{p.owner}</Cell>
                <Cell>{actions(p)}</Cell>
              </Row>
            ))}
          </TableBody>
        </Table>
      )}
      <Text as="div" role="footnote" tone="secondary">
        <span role="status" style={{ fontVariantNumeric: 'tabular-nums' }}>{visible.length} of {active.length} {active.length === 1 ? 'project' : 'projects'}</span>
      </Text>
      <Dialog isOpen={panel === 'details'} onOpenChange={open => { if (!open) setPanel(undefined); }}
        restoreFocus={restore} title={pending.name} description={'Project owner · ' + pending.owner} />
      <AlertDialog isOpen={panel === 'delete'} onOpenChange={open => { if (!open) setPanel(undefined); }}
        restoreFocus={restore} title={'Delete ' + pending.name + '?'} description="This removes the project for everyone on your team."
        actions={[{ role: 'cancel', label: 'Cancel' }, { role: 'destructive', label: 'Delete', onPress: confirm }]} />
      <Toast queue={queue} />
    </Stack>
  );
}

function journey(stop?: 'menu' | 'confirmation' | 'toast'): StoryObj {
  return {
    render: () => <ProjectFiles />,
    play: async ({ canvasElement, globals }) => {
      if (globals.kits === 'all' || new URL(location.href).searchParams.has('projectFilter')) return;
      const canvas = within(canvasElement);
      const page = within(document.body);
      const trigger = await canvas.findByRole('button', { name: 'Actions for North Pier' });
      await userEvent.tab();
      await expect(canvas.getByRole('button', { name: 'New project' })).toHaveFocus();
      await userEvent.tab();
      await expect(canvas.getByRole('searchbox', { name: 'Filter projects' })).toHaveFocus();
      await userEvent.tab();
      if (canvas.queryByRole('columnheader', { name: 'Actions' })) {
        await waitFor(() => expect(canvas.getByRole('row', { name: /North Pier/ })).toHaveFocus());
        await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}');
      }
      await waitFor(() => expect(trigger).toHaveFocus());

      async function openMenu() {
        await userEvent.keyboard('{Enter}');
        await waitFor(() => expect(page.getByRole('menuitem', { name: 'View details' })).toHaveFocus());
        await userEvent.keyboard('{ArrowDown}');
        await expect(page.getByRole('menuitem', { name: 'Delete' })).toHaveFocus();
      }

      async function chooseDelete() {
        await userEvent.keyboard('{Enter}');
        const alert = await page.findByRole('alertdialog', { name: 'Delete North Pier?' });
        await waitFor(() => expect(within(alert).getByRole('button', { name: 'Cancel' })).toHaveFocus());
        return alert;
      }

      await openMenu();
      if (stop === 'menu') return;
      await chooseDelete();
      if (stop === 'confirmation') return;
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(trigger).toHaveFocus());
      await openMenu();
      const alert = await chooseDelete();
      await userEvent.tab();
      await expect(within(alert).getByRole('button', { name: 'Delete' })).toHaveFocus();
      await userEvent.keyboard('{Enter}');
      const notice = await page.findByRole('alertdialog', { name: 'North Pier deleted' });
      const neighbour = await canvas.findByRole('button', { name: 'Actions for East Depot' });
      await waitFor(() => expect(neighbour).toHaveFocus());
      await expect(trigger).not.toBeInTheDocument();
      await userEvent.tab();
      await expect(notice).toHaveFocus();
      await userEvent.tab();
      await expect(within(notice).getByRole('button', { name: 'Undo' })).toHaveFocus();
      if (stop === 'toast') return;
      await userEvent.keyboard('{Enter}');
      await canvas.findByRole('button', { name: 'Actions for North Pier' });
      await waitFor(() => expect(neighbour).toHaveFocus());
      await expect(notice).not.toBeInTheDocument();
    },
  };
}

export const Collection: StoryObj = { render: () => <ProjectFiles /> };
export const OpenMenu = journey('menu');
export const Confirmation = journey('confirmation');
export const WithToast = journey('toast');
/** Return to the original action on cancel, or to its neighbour when the row disappears. */
export const DeleteAndUndo = journey();
