'use client';

import { useDirectionCondition } from '@ccs/core/react';
import type { Locale, OperationalState } from '@ccs/core/types';
import { RouteLoadingRendition } from './RouteLoadingRendition';

export function RouteLoadingView() {
  const { direction } = useDirectionCondition('rtl');
  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const operationalState: OperationalState = 'bootstrapping';

  return <RouteLoadingRendition locale={locale} operationalState={operationalState} />;
}
