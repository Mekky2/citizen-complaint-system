import '@ccs/ui/styles.css';
import './admin.css';
import { AppColorSchemeScript, AppUiProvider } from '@ccs/ui/providers';
import type { Metadata } from 'next';
import { Noto_Sans } from 'next/font/google';
import type { ReactNode } from 'react';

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
    <html lang="en" dir="ltr" className={notoSans.variable} suppressHydrationWarning>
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
