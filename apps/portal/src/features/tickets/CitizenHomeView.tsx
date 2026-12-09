'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition } from '@ccs/core/react';
import type { TicketSummary } from '@ccs/core/schemas';
import type { Locale } from '@ccs/core/types';
import { Effect } from 'effect';
import { listCitizenTicketsEffect } from '../../lib/api';
import { useCitizenSessionCondition } from '../../lib/session';
import { buildQueryOutcome } from '../../shared/queryOutcome';
import { CitizenHomeRendition } from './CitizenHomeRendition';

export function CitizenHomeView() {
  const { direction } = useDirectionCondition('rtl');
  const sessionCondition = useCitizenSessionCondition();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const accessToken =
    sessionCondition.status === 'authenticated' ? sessionCondition.session.accessToken : undefined;

  const ticketsQuery = useAsyncState<readonly TicketSummary[], AppError>(
    () =>
      accessToken
        ? listCitizenTicketsEffect(accessToken)
        : Effect.fail(new UnauthorizedError({ message: 'Not authenticated' })),
    [accessToken],
    { enabled: accessToken !== undefined },
  );

  const outcome = buildQueryOutcome({
    authenticated: sessionCondition.status === 'authenticated',
    data: ticketsQuery.data,
    operationalState: ticketsQuery.operationalState,
    isRefreshing: ticketsQuery.isRefreshing,
    isError: ticketsQuery.isError,
    error: ticketsQuery.error,
    locale,
  });

  const citizenName =
    sessionCondition.status === 'authenticated'
      ? sessionCondition.session.profile?.name
      : undefined;

  return (
    <CitizenHomeRendition
      locale={locale}
      citizenName={citizenName}
      outcome={outcome}
      onRetry={ticketsQuery.refresh}
    />
  );
}
