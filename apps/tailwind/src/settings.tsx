import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { createKit, hslChannels, kitColors } from '@able.online/design';
import { Badge, Button, DensityRegion, DesignProvider, Icon, ListBoxItem, Select, Sidebar, SidebarItem, Switch, TextField } from '@able.online/design/react';

/** The app's ladder: 6 px controls, 8 px menus, 12 px dialogs; 28 and 36 px controls; its own timings. */
const kit = createKit({
  accent: '#1C79C4',
  neutral: { hue: 70, chroma: 0.008 },
  radius: { control: 6, large: 8, xl: 12, group: 10 },
  controlHeight: { small: 28, regular: 36 },
  motion: { short: 80, medium: 160, long: 240 },
});
const colors = kitColors(kit);

function Settings() {
  const [dark, setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', dark);
    // A variable the app already had, now fed from the kit.
    root.style.setProperty('--primary', hslChannels(colors.accent![dark ? 'dark' : 'light'].hex));
  }, [dark]);

  return (
    <DesignProvider kit={kit} scheme="inherit" scope="tokens">
      <div className="grid min-h-dvh grid-cols-1 bg-page max-sm:grid-rows-[auto_1fr] font-sans text-ink sm:grid-cols-[14rem_1fr]">
        <DensityRegion density="compact" as="aside" className="border-line p-3 max-sm:border-b sm:border-r">
          <p className="mb-2 px-2 text-xs font-medium text-muted">Fieldnotes</p>
          <Sidebar aria-label="Settings" className="rounded-none border-0 bg-transparent p-0">
            <SidebarItem href="#general" isCurrent>General</SidebarItem>
            <SidebarItem href="#sharing">Sharing</SidebarItem>
            <SidebarItem href="#shortcuts">Shortcuts</SidebarItem>
          </Sidebar>
        </DensityRegion>
        <main className="mx-auto w-full max-w-2xl px-5 py-8 sm:py-12">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-2xl font-semibold tracking-tight">General</h1>
            <Switch isSelected={dark} onChange={setDark}>Dark</Switch>
          </div>
          <p className="mt-1 text-sm text-muted">How this workspace looks and behaves for everyone in it.</p>
          <section className="mt-8 space-y-5 rounded-card border border-line bg-surface p-5">
            <TextField label="Workspace name" defaultValue="Harbour survey" description="Shown in the sidebar and in invitations." />
            <Select label="Start page" defaultValue="recent">
              <ListBoxItem id="recent">Recently edited</ListBoxItem>
              <ListBoxItem id="home">Home</ListBoxItem>
            </Select>
            <Switch defaultSelected>Let guests comment</Switch>
          </section>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <a className="text-sm text-accent-text underline underline-offset-4" href="#export">Export everything</a>
            <div className="flex gap-2">
              <Button variant="outline">Discard</Button>
              <Button variant="solid" className="px-6">Save changes</Button>
            </div>
          </div>
          <p className="mt-8 inline-flex items-center gap-2 rounded-control px-2 py-1 text-xs" style={{ background: 'hsl(var(--primary) / 0.12)' }} data-testid="bridged">
            <Icon name="info" /> Synced a minute ago <Badge>3</Badge>
          </p>
        </main>
      </div>
    </DesignProvider>
  );
}

createRoot(document.getElementById('root')!).render(<Settings />);
