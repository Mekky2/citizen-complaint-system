'use client';

import { useDirectionCondition, useNetworkCondition } from '@ccs/core/react';
import { portalPaths } from '@ccs/core/routing';
import type { Locale } from '@ccs/core/types';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';
import {
  clearCitizenSession,
  togglePortalLocale,
  useCitizenSessionCondition,
} from '../lib/session';
import { PortalShellRendition } from './PortalShellRendition';

export interface PortalShellProps {
  readonly children: ReactNode;
}

export function PortalShell({ children }: PortalShellProps) {
  const { direction } = useDirectionCondition('rtl');
  const { isOnline } = useNetworkCondition();
  const sessionCondition = useCitizenSessionCondition();
  const pathname = usePathname() ?? portalPaths.landing();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const isAuthenticated = sessionCondition.status === 'authenticated';
  const citizenDisplayName =
    sessionCondition.status === 'authenticated'
      ? sessionCondition.session.profile?.name
      : undefined;

  const handleToggleLocale = (): void => {
    togglePortalLocale(locale);
  };

  const handleLogout = (): void => {
    clearCitizenSession();
    router.push(portalPaths.landing());
  };

  return (
    <PortalShellRendition
      locale={locale}
      isOnline={isOnline}
      isAuthenticated={isAuthenticated}
      citizenDisplayName={citizenDisplayName}
      activePath={pathname}
      mobileMenuOpen={mobileMenuOpen}
      onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
      onCloseMobileMenu={() => setMobileMenuOpen(false)}
      onToggleLocale={handleToggleLocale}
      onLogout={handleLogout}
    >
      {children}
    </PortalShellRendition>
  );
}
