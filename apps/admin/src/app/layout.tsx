import '@ccs/ui/styles.css';
import './admin.css';
import { AppColorSchemeScript, AppUiProvider } from '@ccs/ui/providers';
import type { Metadata } from 'next';
import { Noto_Sans } from 'next/font/google';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';

/**
 * Purchased RB Arabic face, shared from @ccs/ui. unicode-range keeps it
 * Arabic-only; staff chrome and Latin citizen-content runs keep Noto Sans.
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
  preload: false,
  declarations: [
    {
      prop: 'unicode-range',
      value: 'U+0600-06FF, U+0750-077F, U+08A0-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200D',
    },
  ],
});

const notoSans = Noto_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  display: 'swap',
  variable: '--font-noto-sans',
});

export const metadata: Metadata = {
  title: 'EG Civic Operations — Staff Dashboard',
  description:
    'Municipal complaint triage, maintenance execution, and verification operations dashboard.',
};

export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html
      lang="en"
      dir="ltr"
      className={`${rbArabic.variable} ${notoSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <AppColorSchemeScript defaultColorScheme="light" />
      </head>
      <body>
        <AppUiProvider initialDirection="ltr" detectDirection={false}>
          {children}
        </AppUiProvider>
      </body>
    </html>
  );
}
