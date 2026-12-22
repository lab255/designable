'use client';

import { CTA, type CTAProps } from '@able.online/design/marketing';
import { useKit } from '@able.online/design/react';

/** Give the closing band its own pattern only when the page is flat. */
export function ClosingCTA(props: CTAProps) {
  const kit = useKit();
  return <CTA {...props} texture={kit.web.texture?.page === false || undefined} />;
}
