'use client';

import { useDirectionCondition } from '@ccs/core/react';
import type { Locale, OperationalState } from '@ccs/core/types';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import { RouteErrorRendition } from './RouteErrorRendition';

export interface RouteErrorViewProps {
  readonly error: Error & { readonly digest?: string };
  readonly reset: () => void;
}

export function RouteErrorView({ error, reset }: RouteErrorViewProps) {
  const { direction } = useDirectionCondition('rtl');
  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const operationalState: OperationalState = 'failure';

  const baseDevError = toDevErrorDetails(error);
  const devError =
    baseDevError && error.digest
      ? {
          ...baseDevError,
          ...(baseDevError.violation === undefined ? { violation: `digest:${error.digest}` } : {}),
        }
      : baseDevError;

  return (
    <RouteErrorRendition
      locale={locale}
      operationalState={operationalState}
      message={formatAppErrorMessage(error, locale)}
      devError={devError}
      onReset={reset}
    />
  );
}
