'use client';

import { Dialog } from 'react-aria-components';
import type { Language, Scheme } from '@able.online/design';
import { Button, Popover, PopoverTrigger, Segment, SegmentedControl, Stack, Text } from '@able.online/design/react';
import { setAppearance, useAppearance } from '@/lib/appearance';

/** Cross-fades the whole page into the other kit, where the browser can and the reader has not asked for stillness. */
function change(next: Parameters<typeof setAppearance>[0]) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) setAppearance(next);
  else document.startViewTransition(() => setAppearance(next));
}

/** The two dials a visitor may turn: the language of the design, and light or dark. */
export function AppearanceControls({ className }: { className?: string }) {
  const { language, scheme } = useAppearance();
  return (
    <div className={`tw-Appearance ${className ?? ''}`} role="group" aria-label="Appearance">
      <SegmentedControl size="small" aria-label="Design language" value={language} onChange={(value) => change({ language: value as Language })}>
        <Segment value="friendly">Friendly</Segment>
        <Segment value="technical">Technical</Segment>
      </SegmentedControl>
      <SegmentedControl size="small" aria-label="Colour scheme" value={scheme} onChange={(value) => change({ scheme: value as Scheme })}>
        <Segment value="auto">System</Segment>
        <Segment value="light">Light</Segment>
        <Segment value="dark">Dark</Segment>
      </SegmentedControl>
    </div>
  );
}

/** The same controls behind one small button, for the header. */
export function AppearanceMenu() {
  return (
    <PopoverTrigger>
      <Button variant="ghost" size="small" iconOnly aria-label="Appearance" className="tw-Appearance-trigger">
        <span className="tw-Appearance-glyph" aria-hidden="true" />
      </Button>
      <Popover placement="bottom end">
        <Dialog aria-label="Appearance" className="tw-Appearance-panel">
          <Stack gap="md">
            <Text as="p" role="footnote" tone="secondary">One design system, two languages. Every page of this site follows.</Text>
            <AppearanceControls />
          </Stack>
        </Dialog>
      </Popover>
    </PopoverTrigger>
  );
}
