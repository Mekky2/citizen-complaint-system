'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition } from '@ccs/core/react';
import type { TicketSummary } from '@ccs/core/schemas';
import type { Locale, TicketStatus } from '@ccs/core/types';
import { Effect } from 'effect';
import { useState } from 'react';
import { listCitizenTicketsEffect } from '../../lib/api';
import { formatAppErrorMessage } from '../../lib/errorMessages';
import { useCitizenSessionCondition } from '../../lib/session';
import { type MyTicketsOutcome, MyTicketsRendition } from './MyTicketsRendition';

export function MyTicketsView() {
  const { direction } = useDirectionCondition('rtl');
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
    if (ticketsQuery.isLoading) {
      return { kind: 'loading' };
    }
    if (ticketsQuery.isError) {
      return {
        kind: 'error',
        message: formatAppErrorMessage(ticketsQuery.error, locale),
      };
    }
    if (ticketsQuery.isSuccess && ticketsQuery.data) {
      return { kind: 'ready', tickets: ticketsQuery.data };
    }
    return { kind: 'loading' };
  })();

  return (
    <MyTicketsRendition
      locale={locale}
      selectedStatus={statusFilter}
      outcome={outcome}
      onStatusChange={setStatusFilter}
      onRetry={ticketsQuery.refresh}
    />
  );
}
