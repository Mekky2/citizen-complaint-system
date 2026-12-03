'use client';

import { type AppError, UnauthorizedError } from '@ccs/core/errors';
import { useAsyncState, useDirectionCondition } from '@ccs/core/react';
import type { Locale } from '@ccs/core/types';
import { Effect } from 'effect';
import { fetchCitizenProfileEffect } from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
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

  const cachedProfile =
    sessionCondition.status === 'authenticated' ? sessionCondition.session.profile : undefined;
  const resolvedProfile = profileQuery.data ?? cachedProfile;

  const outcome: ProfileOutcome = (() => {
    if (sessionCondition.status !== 'authenticated') {
      return { kind: 'unauthenticated' };
    }
    if (resolvedProfile !== undefined) {
      return {
        kind: 'ready',
        profile: resolvedProfile,
        operationalState: profileQuery.operationalState,
        isRefreshing: profileQuery.isRefreshing,
        ...(profileQuery.isError
          ? {
              refreshError: formatAppErrorMessage(profileQuery.error, locale),
              devError: toDevErrorDetails(profileQuery.error),
            }
          : {}),
      };
    }
    if (profileQuery.isError) {
      return {
        kind: 'error',
        operationalState: profileQuery.operationalState,
        message: formatAppErrorMessage(profileQuery.error, locale),
        devError: toDevErrorDetails(profileQuery.error),
      };
    }
    return { kind: 'loading', operationalState: profileQuery.operationalState };
  })();

  return (
    <CitizenProfileRendition locale={locale} outcome={outcome} onRetry={profileQuery.refresh} />
  );
}
