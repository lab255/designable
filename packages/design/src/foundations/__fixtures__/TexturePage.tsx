import type { ReactNode } from 'react';
import { createKit, type KitOptions } from '../../kit/kit';
import { DesignProvider, useKit } from '../../react/provider/DesignProvider';

export const coolGrey = { light: '#F5F6F8', dark: '#121418' } as const;

/** Keep the toolbar's two dials, accent, relief and current scheme. */
export function TexturePage({ texture, children }: { texture: KitOptions['texture']; children: ReactNode }) {
  const { language, purpose, accent, web, radius } = useKit();
  const kit = createKit({ language, purpose, accent, web, radius, canvas: coolGrey, texture });
  return (
    <DesignProvider kit={kit} scheme="inherit" paint style={{ inlineSize: '100%', minInlineSize: 0 }}>
      {children}
    </DesignProvider>
  );
}
