import '@ccs/ui/styles.css';
import './portal.css';

import { AppColorSchemeScript, AppUiProvider } from '@ccs/ui/providers';
import type { Metadata } from 'next';
import { Noto_Sans, Noto_Sans_Arabic } from 'next/font/google';
import type { ReactNode } from 'react';
import { PortalProviders } from '../shared/PortalProviders';
import { PortalShell } from '../shared/PortalShell';

const notoSansArabic = Noto_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--ccs-font-noto-arabic',
  display: 'swap',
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
      className={`${notoSansArabic.variable} ${notoSans.variable}`}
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
