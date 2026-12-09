import '@ccs/ui/styles.css';
import './portal.css';

import { AppColorSchemeScript, AppUiProvider } from '@ccs/ui/providers';
import type { Metadata } from 'next';
import { Noto_Sans } from 'next/font/google';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { PortalProviders } from '../shared/PortalProviders';
import { PortalShell } from '../shared/PortalShell';

/**
 * Purchased RB Arabic face, shared from @ccs/ui. The unicode-range keeps it
 * scoped to Arabic script so the Latin face below still renders English,
 * numbers, and e-mail/URL runs with the existing typography.
 */
const rbArabic = localFont({
  src: [
    {
      path: '../../../../packages/ui/src/assets/fonts/arabic/RB-Regular.ttf',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../../../packages/ui/src/assets/fonts/arabic/RB-Bold.ttf',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--ccs-font-rb-arabic',
  display: 'swap',
  preload: true,
  declarations: [
    {
      prop: 'unicode-range',
      value: 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200D',
    },
  ],
});

const notoSans = Noto_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--ccs-font-noto-latin',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'بوابة شكاوى المواطنين | Citizen Complaint Portal',
  description: 'نظام تلقي ومتابعة البلاغات البلدية — Municipal Issue Reporting & Tracking',
};

export interface RootLayoutProps {
  readonly children: ReactNode;
}

export default function RootLayout({ children }: RootLayoutProps) {
  return (
    <html
      lang="ar"
      dir="rtl"
      suppressHydrationWarning
      className={`${rbArabic.variable} ${notoSans.variable}`}
    >
      <head>
        <AppColorSchemeScript defaultColorScheme="light" />
      </head>
      <body>
        <AppUiProvider initialDirection="rtl">
          <PortalProviders>
            <PortalShell>{children}</PortalShell>
          </PortalProviders>
        </AppUiProvider>
      </body>
    </html>
  );
}
