'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition, useNetworkCondition } from '@ccs/core/react';
import type { TicketSummary } from '@ccs/core/schemas';
import type { InteractiveStatus, Locale, TicketStatus } from '@ccs/core/types';
import { Effect } from 'effect';
import { useState } from 'react';
import { listCitizenTicketsEffect } from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import { useCitizenSessionCondition } from '../../lib/session';
import { type MyTicketsOutcome, MyTicketsRendition } from './MyTicketsRendition';

export function MyTicketsView() {
  const { direction } = useDirectionCondition('rtl');
  const { isOnline } = useNetworkCondition();
  const sessionCondition = useCitizenSessionCondition();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('');

  const accessToken =
    sessionCondition.status === 'authenticated' ? sessionCondition.session.accessToken : undefined;

  const ticketsQuery = useAsyncState<readonly TicketSummary[], AppError>(
    () =>
      accessToken
        ? listCitizenTicketsEffect(accessToken, statusFilter || undefined)
        : Effect.fail(new UnauthorizedError({ message: 'Not authenticated' })),
    [accessToken, statusFilter],
    { enabled: accessToken !== undefined },
  );

  const outcome: MyTicketsOutcome = (() => {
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

  const refreshStatus: InteractiveStatus = ticketsQuery.isRefreshing
    ? 'working'
    : !isOnline || ticketsQuery.isBootstrapping
      ? 'disabled'
      : ticketsQuery.isError
        ? 'failure'
        : 'idle';

  return (
    <MyTicketsRendition
      locale={locale}
      selectedStatus={statusFilter}
      outcome={outcome}
      refreshStatus={refreshStatus}
      onStatusChange={setStatusFilter}
      onRetry={ticketsQuery.refresh}
    />
  );
}
