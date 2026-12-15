import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createKit } from '@able.online/design';
import { Button, ComboBox, DatePicker, DesignProvider, Dialog, DialogTrigger, ListBoxItem, Menu, MenuItem, MenuTrigger, Popover, Select, SubmenuTrigger, Toast, ToastQueue, Tooltip, TooltipTrigger } from '@able.online/design/react';

// What ends up on top. `?base=2000` and `?overlay=50` move the kit's levels;
// `?nested=3000` puts everything in a second kit with a base of its own.
const params = new URLSearchParams(location.search);
const number = (name: string) => (params.has(name) ? Number(params.get(name)) : undefined);
const kit = createKit({ layerBase: number('base'), layers: params.has('overlay') ? { overlay: number('overlay') } : undefined });

const queue = new ToastQueue(2);
// Big enough to reach the corner where toasts appear.
const big = { inlineSize: '100vw', blockSize: '100vh' };

function Triggers() {
  const [own, setOwn] = useState(false);
  return (
    <div className="grid w-72 gap-4">
      <MenuTrigger>
        <Button variant="outline">Menu</Button>
        <Popover style={own ? { zIndex: 7 } : undefined}><Menu style={params.has('big') ? big : undefined} onAction={() => undefined}>
          <MenuItem id="rename">Rename</MenuItem>
          <SubmenuTrigger><MenuItem id="move">Move to</MenuItem><Popover><Menu><MenuItem id="archive">Archive</MenuItem></Menu></Popover></SubmenuTrigger>
        </Menu></Popover>
      </MenuTrigger>
      <Select label="Select"><ListBoxItem id="a">Tide tables</ListBoxItem></Select>
      <ComboBox label="Combo box"><ListBoxItem id="a">Tide tables</ListBoxItem></ComboBox>
      <DatePicker label="Date" />
      <TooltipTrigger delay={0}><Button variant="outline">Tooltip</Button><Tooltip>Synced a minute ago</Tooltip></TooltipTrigger>
      <Button variant="outline" onPress={() => setOwn(true)}>Set my own level</Button>
    </div>
  );
}

const content = (
  <main className="p-8">
    <Triggers />
    <div className="mt-4"><DialogTrigger><Button>Dialog</Button><Dialog title="In a dialog"><Triggers /></Dialog></DialogTrigger></div>
    <Toast queue={queue} />
  </main>
);
// A toast that something else on the page raises, while an overlay is open.
Object.assign(window, { raiseToast: () => queue.add({ title: 'Project archived', status: 'success' }) });

createRoot(document.getElementById('root')!).render(
  <DesignProvider kit={kit} scheme="light">
    {params.has('nested') ? <DesignProvider kit={createKit({ language: 'technical', layerBase: number('nested') })}>{content}</DesignProvider> : content}
  </DesignProvider>,
);
