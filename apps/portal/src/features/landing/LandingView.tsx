'use client';

import { useDirectionCondition } from '@ccs/core/react';
import type { Locale } from '@ccs/core/types';
import { useCitizenSessionCondition } from '../../lib/session';
import { LandingRendition } from './LandingRendition';

export function LandingView() {
  const { direction } = useDirectionCondition('rtl');
  const sessionCondition = useCitizenSessionCondition();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const isAuthenticated = sessionCondition.status === 'authenticated';

  return <LandingRendition locale={locale} isAuthenticated={isAuthenticated} />;
}
