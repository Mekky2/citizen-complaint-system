'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition } from '@ccs/core/react';
import { type TicketDetail, TicketIdSchema } from '@ccs/core/schemas';
import type { Locale } from '@ccs/core/types';
import { Effect } from 'effect';
import { getCitizenTicketEffect } from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import { useCitizenSessionCondition } from '../../lib/session';
import { type TicketDetailOutcome, TicketDetailRendition } from './TicketDetailRendition';

export interface TicketDetailViewProps {
  readonly ticketId: string;
}

export function TicketDetailView({ ticketId }: TicketDetailViewProps) {
  const { direction } = useDirectionCondition('rtl');
  const sessionCondition = useCitizenSessionCondition();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const parsedId = TicketIdSchema.safeParse(ticketId);
  const accessToken =
    sessionCondition.status === 'authenticated' ? sessionCondition.session.accessToken : undefined;

  const detailQuery = useAsyncState<TicketDetail, AppError>(
    () =>
      accessToken && parsedId.success
        ? getCitizenTicketEffect(accessToken, parsedId.data)
        : Effect.fail(new UnauthorizedError({ message: 'Not authenticated' })),
    [accessToken, parsedId.success ? parsedId.data : ticketId],
    { enabled: accessToken !== undefined && parsedId.success },
  );

  const outcome: TicketDetailOutcome = (() => {
    if (sessionCondition.status !== 'authenticated') {
      return { kind: 'unauthenticated' };
    }
    if (!parsedId.success) {
      return { kind: 'not-found' };
    }
    if (detailQuery.data !== undefined) {
      return {
        kind: 'ready',
        ticket: detailQuery.data,
        operationalState: detailQuery.operationalState,
        isRefreshing: detailQuery.isRefreshing,
        ...(detailQuery.isError
          ? {
              refreshError: formatAppErrorMessage(detailQuery.error, locale),
              devError: toDevErrorDetails(detailQuery.error),
            }
          : {}),
      };
    }
    if (detailQuery.isError && detailQuery.error) {
      const err = detailQuery.error;
      if ('_tag' in err && err._tag === 'NotFoundError') {
        return { kind: 'not-found' };
      }
      return {
        kind: 'error',
        operationalState: detailQuery.operationalState,
        message: formatAppErrorMessage(err, locale),
        devError: toDevErrorDetails(err),
      };
    }
    return { kind: 'loading', operationalState: detailQuery.operationalState };
  })();

  return <TicketDetailRendition locale={locale} outcome={outcome} onRetry={detailQuery.refresh} />;
}
