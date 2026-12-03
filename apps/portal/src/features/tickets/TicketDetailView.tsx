'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition } from '@ccs/core/react';
import { type TicketDetail, TicketIdSchema } from '@ccs/core/schemas';
import type { Locale } from '@ccs/core/types';
import { Effect } from 'effect';
import { getCitizenTicketEffect } from '../../lib/api';
import { formatAppErrorMessage } from '../../lib/errorMessages';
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
    if (detailQuery.isLoading) {
      return { kind: 'loading' };
    }
    if (detailQuery.isError && detailQuery.error) {
      const err = detailQuery.error;
      if ('_tag' in err && err._tag === 'NotFoundError') {
        return { kind: 'not-found' };
      }
      return { kind: 'error', message: formatAppErrorMessage(err, locale) };
    }
    if (detailQuery.isSuccess && detailQuery.data) {
      return { kind: 'ready', ticket: detailQuery.data };
    }
    return { kind: 'loading' };
  })();

  return <TicketDetailRendition locale={locale} outcome={outcome} onRetry={detailQuery.refresh} />;
}
