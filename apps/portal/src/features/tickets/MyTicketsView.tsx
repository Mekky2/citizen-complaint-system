'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition, useNetworkCondition } from '@ccs/core/react';
import type { TicketSummary } from '@ccs/core/schemas';
import type { InteractiveStatus, Locale, TicketStatus } from '@ccs/core/types';
import { Effect } from 'effect';
import { useState } from 'react';
import { listCitizenTicketsEffect } from '../../lib/api';
import { useCitizenSessionCondition } from '../../lib/session';
import { buildQueryOutcome } from '../../shared/queryOutcome';
import { MyTicketsRendition } from './MyTicketsRendition';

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

  const outcome = buildQueryOutcome({
    authenticated: sessionCondition.status === 'authenticated',
    data: ticketsQuery.data,
    operationalState: ticketsQuery.operationalState,
    isRefreshing: ticketsQuery.isRefreshing,
    isError: ticketsQuery.isError,
    error: ticketsQuery.error,
    locale,
  });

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
