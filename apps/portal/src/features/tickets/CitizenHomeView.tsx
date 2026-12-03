'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition } from '@ccs/core/react';
import type { TicketSummary } from '@ccs/core/schemas';
import type { Locale } from '@ccs/core/types';
import { Effect } from 'effect';
import { listCitizenTicketsEffect } from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import { useCitizenSessionCondition } from '../../lib/session';
import { type CitizenHomeOutcome, CitizenHomeRendition } from './CitizenHomeRendition';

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

  const outcome: CitizenHomeOutcome = (() => {
    if (sessionCondition.status !== 'authenticated') {
      return { kind: 'unauthenticated' };
    }
    if (ticketsQuery.data !== undefined) {
      return {
        kind: 'ready',
        tickets: ticketsQuery.data,
        operationalState: ticketsQuery.operationalState,
        isRefreshing: ticketsQuery.isRefreshing,
        ...(ticketsQuery.isError
          ? {
              refreshError: formatAppErrorMessage(ticketsQuery.error, locale),
              devError: toDevErrorDetails(ticketsQuery.error),
            }
          : {}),
      };
    }
    if (ticketsQuery.isError) {
      return {
        kind: 'error',
        operationalState: ticketsQuery.operationalState,
        message: formatAppErrorMessage(ticketsQuery.error, locale),
        devError: toDevErrorDetails(ticketsQuery.error),
      };
    }
    return { kind: 'loading', operationalState: ticketsQuery.operationalState };
  })();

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
