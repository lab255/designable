import { useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import * as RadixDialog from '@radix-ui/react-dialog';
import * as RadixMenu from '@radix-ui/react-dropdown-menu';
import * as RadixPopover from '@radix-ui/react-popover';
import { createKit } from '@able.online/design';
import { Button, ComboBox, DesignProvider, Dialog, DialogTrigger, ListBoxItem, Menu, MenuItem, MenuTrigger, OverlayContainer, Popover, PopoverTrigger, Select, SubmenuTrigger, TextField, Tooltip, TooltipTrigger } from '@able.online/design/react';

// Two overlay libraries on one page, nested both ways. By default the inner
// overlay is put inside the outer dialog, which is what docs/ADOPTION.md asks
// for. `?plain` leaves every overlay at the end of the body, to show why.
const plain = new URLSearchParams(location.search).has('plain');
// A host that must keep its own portal at the end of the body.
const topLayer = new URLSearchParams(location.search).has('top-layer');
const kit = createKit(topLayer ? { layers: { overlay: 30, toast: 60 } } : {});

const panel = 'rounded-card border border-line bg-surface p-4 text-sm text-ink shadow-lg';
const radixButton = 'rounded-control border border-line px-3 py-1.5 text-sm';

/** An Able dialog holding overlays from Radix. */
function AbleOutside() {
  const [inside, setInside] = useState<HTMLElement | null>(null);
  const container = plain ? undefined : inside;
  return (
    <DialogTrigger>
      <Button variant="outline">Able dialog</Button>
      <Dialog title="Share note" description="Able outside, Radix inside.">
        <div className="flex flex-wrap gap-2">
          <RadixPopover.Root>
            <RadixPopover.Trigger className={radixButton}>Radix popover</RadixPopover.Trigger>
            <RadixPopover.Portal container={container}>
              <RadixPopover.Content className={`app-overlay ${panel}`} sideOffset={6} aria-label="Link settings">
                <label className="grid gap-1">Link name<input className="rounded-control border border-line px-2 py-1" /></label>
                <button className={`mt-3 ${radixButton}`}>Copy link</button>
              </RadixPopover.Content>
            </RadixPopover.Portal>
          </RadixPopover.Root>
          <RadixMenu.Root>
            <RadixMenu.Trigger className={radixButton}>Radix menu</RadixMenu.Trigger>
            <RadixMenu.Portal container={topLayer ? undefined : container}>
              <RadixMenu.Content className={`app-overlay ${panel}`} sideOffset={6}
                data-react-aria-top-layer={topLayer ? 'true' : undefined}
                onKeyDown={event => { if (topLayer && event.key === 'Escape') event.stopPropagation(); }}>
                <RadixMenu.Item className="rounded px-2 py-1 data-highlighted:bg-page" onSelect={() => { document.title = 'Can view'; }}>Can view</RadixMenu.Item>
                <RadixMenu.Item className="rounded px-2 py-1 data-highlighted:bg-page">Can edit</RadixMenu.Item>
              </RadixMenu.Content>
            </RadixMenu.Portal>
          </RadixMenu.Root>
        </div>
        <div ref={setInside} />
      </Dialog>
    </DialogTrigger>
  );
}

/** A Radix dialog holding overlays from Able. */
function RadixOutside() {
  const [inside, setInside] = useState<HTMLElement | null>(null);
  // Radix hears Escape and outside presses before anything inside it does.
  // While an Able overlay is open in here, they are meant for that one.
  const innerFirst = (event: Event) => { if (!plain && inside?.querySelector('.able-Popover:not([data-exiting])')) event.preventDefault(); };
  return (
    <RadixDialog.Root>
      <RadixDialog.Trigger asChild><button className={radixButton}>Radix dialog</button></RadixDialog.Trigger>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="app-overlay fixed inset-0 bg-black/40" />
        <RadixDialog.Content ref={setInside} onEscapeKeyDown={innerFirst} onInteractOutside={innerFirst} className={`app-panel fixed top-1/2 left-1/2 w-[min(28rem,calc(100vw-2rem))] -translate-1/2 ${panel}`}>
          <RadixDialog.Title className="text-base font-semibold">Move note</RadixDialog.Title>
          <RadixDialog.Description className="mb-4 text-muted">Radix outside, Able inside.</RadixDialog.Description>
          <OverlayContainer container={plain ? null : inside}><div className="grid gap-4">
            <MenuTrigger>
              <Button variant="outline">Able menu</Button>
              <Popover><Menu onAction={(key) => { document.title = String(key); }}><MenuItem id="Duplicate">Duplicate</MenuItem><MenuItem id="Archive">Archive</MenuItem>
                <SubmenuTrigger><MenuItem id="Move">Move to</MenuItem><Popover><Menu onAction={(key) => { document.title = String(key); }}><MenuItem id="Shelf">Top shelf</MenuItem></Menu></Popover></SubmenuTrigger></Menu></Popover>
            </MenuTrigger>
            <PopoverTrigger>
              <Button variant="outline">Able popover</Button>
              <Popover><div className="p-4"><TextField label="Reason" /></div></Popover>
            </PopoverTrigger>
            <Select label="Able select"><ListBoxItem id="field">Field notes</ListBoxItem><ListBoxItem id="shelf">Top shelf</ListBoxItem></Select>
            <TooltipTrigger><Button variant="outline">Able tooltip</Button><Tooltip>Moves every page in it</Tooltip></TooltipTrigger>
            <ComboBox label="Able combo box"><ListBoxItem id="oak">Oak</ListBoxItem><ListBoxItem id="ash">Ash</ListBoxItem></ComboBox>
          </div></OverlayContainer>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

function Page({ children }: { children: ReactNode }) {
  return <main className="min-h-[200vh] bg-page p-8 font-sans text-ink"><h1 className="mb-4 text-2xl font-semibold">Overlays</h1><div className="flex gap-3">{children}</div></main>;
}

createRoot(document.getElementById('root')!).render(
  <DesignProvider kit={kit} scheme="inherit" scope="tokens"><Page><AbleOutside /><RadixOutside /></Page></DesignProvider>,
);
