import { createRoot } from 'react-dom/client';
import '@able.online/type/typable.css';
import '@able.online/design/styles/machine.css';
import { createKit, DensityRegion, DesignProvider, Heading, Text } from '@able.online/design/react';
import { Readout } from '@able.online/design/machine';

const kit = createKit({ typeface: 'able' });
const system = createKit();

createRoot(document.getElementById('root')!).render(
  <DesignProvider kit={kit} paint>
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 p-8 text-ink">
      <Heading level={1} role="display2">Tide tables</Heading>
      <DensityRegion density="compact" className="flex flex-col gap-2">
        <Text>North pier</Text>
        <Readout label="Depth" value={10.5} precision={2} unit="m" />
        <p className="font-sans">High water at 08:45</p>
      </DensityRegion>
      <DesignProvider kit={system} scheme="inherit" density="compact">
        <p className="font-sans text-muted">Local time · UTC+8</p>
        <Readout label="System depth" value={10.5} precision={2} unit="m" />
      </DesignProvider>
    </main>
  </DesignProvider>,
);
