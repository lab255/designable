import { createRoot } from 'react-dom/client';
import {
  Button, createKit, DesignProvider, Dialog, DialogTrigger, ListBoxItem, Menu, MenuItem, MenuTrigger,
  Popover, Select, Switch, ToggleButton,
} from '@able.online/design/react';
import '@able.online/design/styles/core.css';
import full from '@able.online/design/styles/react.css?inline';
import button from '@able.online/design/styles/react/Button.css?inline';
import toggle from '@able.online/design/styles/react/ToggleButton.css?inline';
import control from '@able.online/design/styles/react/Switch.css?inline';
import select from '@able.online/design/styles/react/Select.css?inline';
import menu from '@able.online/design/styles/react/Menu.css?inline';
import dialog from '@able.online/design/styles/react/Dialog.css?inline';

const examples = {
  button: [button, <><Button>Publish</Button><Button isDisabled>Schedule</Button></>],
  toggle: [toggle, <ToggleButton defaultSelected>Pin</ToggleButton>],
  switch: [control, <><Switch description="Notify me of replies">Replies</Switch><Switch isDisabled defaultSelected>Mentions</Switch></>],
  select: [select, <Select label="Folder" defaultValue="field">
    <ListBoxItem id="field">Field notes</ListBoxItem>
    <ListBoxItem id="archive" isDisabled>Archive</ListBoxItem>
  </Select>],
  menu: [menu, <MenuTrigger>
    <Button>Document</Button>
    <Popover><Menu aria-label="Document" selectionMode="single" defaultSelectedKeys={['copy']}>
      <MenuItem id="copy">Duplicate</MenuItem>
      <MenuItem isDisabled>Print</MenuItem>
    </Menu></Popover>
  </MenuTrigger>],
  dialog: [dialog, <DialogTrigger>
    <Button>Details</Button>
    <Dialog title="Version details" description="Changes saved." actions={[{ role: 'cancel', label: 'Close' }]} />
  </DialogTrigger>],
} as const;
const params = new URLSearchParams(location.search);
const name = params.get('name') as keyof typeof examples;
const [css, example] = examples[name];
const sheet = document.head.appendChild(document.createElement('style'));
sheet.id = 'component';
sheet.textContent = (name === 'menu' ? button : '') + css;
const reference = document.head.appendChild(document.createElement('style'));
reference.id = 'reference';
reference.textContent = full;
reference.disabled = true;

createRoot(document.getElementById('root')!).render(
  <DesignProvider kit={createKit({ highlight: 'glide' })} scheme={params.has('dark') ? 'dark' : 'light'} paint>
    {example}
  </DesignProvider>,
);
