'use client';

import { type ReactNode, useEffect } from 'react';
import { syncSavedLocaleOnMount } from '../lib/session';

export interface PortalProvidersProps {
  readonly children: ReactNode;
}

export function PortalProviders({ children }: PortalProvidersProps) {
  useEffect(() => {
    syncSavedLocaleOnMount();
  }, []);

  return <>{children}</>;
}
