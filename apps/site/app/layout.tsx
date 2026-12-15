import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { KitStyle } from '@able.online/design/react';
import '@able.online/design/styles.css';
import './site.css';
import { Footer, Header } from '@/components/Chrome';
import { Providers } from '@/components/Providers';
import { appearanceScript, defaultAppearance, kits, rootAttributes } from '@/lib/kits';
import { site } from '@/lib/site';

// Preload the default face. A slow font must not reflow an already visible page.
const technical = localFont({ src: './fonts/archivo.woff2', weight: '100 900', variable: '--font-technical', display: 'optional', preload: false });
const friendly = localFont({ src: './fonts/figtree.woff2', weight: '300 900', variable: '--font-friendly', display: 'optional', preload: true });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: 'Tarnwell: know before it spoils', template: '%s · Tarnwell' },
  description: site.description,
  openGraph: { type: 'website', siteName: site.name, locale: 'en_GB' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { colorScheme: 'light dark' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-GB" {...rootAttributes(defaultAppearance)} className={`${technical.variable} ${friendly.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: appearanceScript() }} />
      </head>
      <body>
        <KitStyle kit={kits.technical} />
        <KitStyle kit={kits.friendly} />
        <Providers>
          <Header />
          <main id="main" tabIndex={-1} className="tw-Main">{children}</main>
          <Footer />
        </Providers>
      </body>
    </html>
  );
}
