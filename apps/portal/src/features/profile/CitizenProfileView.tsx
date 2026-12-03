'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition } from '@ccs/core/react';
import type { Locale } from '@ccs/core/types';
import { Effect } from 'effect';
import { fetchCitizenProfileEffect } from '../../lib/api';
import { formatAppErrorMessage } from '../../lib/errorMessages';
import type { CitizenProfile } from '../../lib/schemas';
import { updateCitizenSessionProfile, useCitizenSessionCondition } from '../../lib/session';
import { CitizenProfileRendition, type ProfileOutcome } from './CitizenProfileRendition';

export function CitizenProfileView() {
  const { direction } = useDirectionCondition('rtl');
  const sessionCondition = useCitizenSessionCondition();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const accessToken =
    sessionCondition.status === 'authenticated' ? sessionCondition.session.accessToken : undefined;

  const profileQuery = useAsyncState<CitizenProfile, AppError>(
    () =>
      accessToken
        ? fetchCitizenProfileEffect(accessToken).pipe(
            Effect.tap((profile) => Effect.sync(() => updateCitizenSessionProfile(profile))),
          )
        : Effect.fail(new UnauthorizedError({ message: 'Not authenticated' })),
    [accessToken],
    { enabled: accessToken !== undefined },
  );

  const outcome: ProfileOutcome = (() => {
    if (sessionCondition.status !== 'authenticated') {
      return { kind: 'unauthenticated' };
    }
    if (profileQuery.isLoading) {
      return { kind: 'loading' };
    }
    if (profileQuery.isSuccess && profileQuery.data) {
      return { kind: 'ready', profile: profileQuery.data };
    }
    if (sessionCondition.session.profile) {
      return { kind: 'ready', profile: sessionCondition.session.profile };
    }
    if (profileQuery.isError) {
      return {
        kind: 'error',
        message: formatAppErrorMessage(profileQuery.error, locale),
      };
    }
    return { kind: 'loading' };
  })();

  return (
    <CitizenProfileRendition locale={locale} outcome={outcome} onRetry={profileQuery.refresh} />
  );
}
