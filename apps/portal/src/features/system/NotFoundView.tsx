'use client';

import { useDirectionCondition } from '@ccs/core/react';
import type { Locale } from '@ccs/core/types';
import { NotFoundRendition } from './NotFoundRendition';

export function NotFoundView() {
  const { direction } = useDirectionCondition('rtl');
  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';

  return <NotFoundRendition locale={locale} />;
}
