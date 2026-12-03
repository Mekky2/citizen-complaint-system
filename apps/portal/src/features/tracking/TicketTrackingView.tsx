'use client';

import type { AppError } from '@ccs/core/errors';
import { useDirectionCondition, useMutationState, useNetworkCondition } from '@ccs/core/react';
import { TicketIdSchema, type TrackingResponse } from '@ccs/core/schemas';
import type { InteractiveStatus, Locale, TicketId } from '@ccs/core/types';
import { useEffect, useRef, useState } from 'react';
import { trackTicketEffect } from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import { toMutationInteractiveStatus } from '../../shared/statusMeta';
import { TicketTrackingRendition, type TrackingOutcome } from './TicketTrackingRendition';

export interface TicketTrackingViewProps {
  readonly initialTicketId?: string | undefined;
}

export function TicketTrackingView({ initialTicketId }: TicketTrackingViewProps) {
  const { direction } = useDirectionCondition('rtl');
  const { isOnline } = useNetworkCondition();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';

  const [query, setQuery] = useState(initialTicketId ?? '');
  const [hasSearched, setHasSearched] = useState(false);
  const [uniformNotFound, setUniformNotFound] = useState(false);

  const lookupMutation = useMutationState<TicketId, TrackingResponse, AppError>(
    (ticketId, signal) => trackTicketEffect(ticketId, signal),
  );

  const autoRanRef = useRef(false);

  const runSearch = async (rawCode: string): Promise<void> => {
    const trimmed = rawCode.trim();
    if (trimmed.length === 0) {
      return;
    }
    setHasSearched(true);

    const parsed = TicketIdSchema.safeParse(trimmed);
    if (!parsed.success) {
      lookupMutation.reset();
      setUniformNotFound(true);
      return;
    }

    setUniformNotFound(false);
    await lookupMutation.execute(parsed.data);
  };

  useEffect(() => {
    if (initialTicketId && !autoRanRef.current) {
      autoRanRef.current = true;
      void runSearch(initialTicketId);
    }
  });

  const outcome: TrackingOutcome = (() => {
    if (!hasSearched) {
      return { kind: 'idle' };
    }
    if (lookupMutation.isLoading) {
      return { kind: 'loading' };
    }
    if (uniformNotFound) {
      return { kind: 'not-found' };
    }
    if (lookupMutation.isSuccess && lookupMutation.data) {
      return { kind: 'found', result: lookupMutation.data };
    }
    if (lookupMutation.isError && lookupMutation.error) {
      const err = lookupMutation.error;
      if ('_tag' in err && err._tag === 'NotFoundError') {
        return { kind: 'not-found' };
      }
      return {
        kind: 'error',
        message: formatAppErrorMessage(err, locale),
        devError: toDevErrorDetails(err),
      };
    }
    return { kind: 'idle' };
  })();

  const trackStatus: InteractiveStatus = toMutationInteractiveStatus({
    isLoading: lookupMutation.isLoading,
    isSuccess: lookupMutation.isSuccess && !uniformNotFound,
    isError: lookupMutation.isError || uniformNotFound,
    isDisabled: !isOnline || query.trim().length === 0,
  });

  return (
    <TicketTrackingRendition
      locale={locale}
      query={query}
      outcome={outcome}
      trackStatus={trackStatus}
      onQueryChange={(value) => {
        setQuery(value);
        if (uniformNotFound) {
          setUniformNotFound(false);
        }
        if (lookupMutation.isError || lookupMutation.isSuccess) {
          lookupMutation.reset();
        }
      }}
      onSearch={() => {
        void runSearch(query);
      }}
    />
  );
}
