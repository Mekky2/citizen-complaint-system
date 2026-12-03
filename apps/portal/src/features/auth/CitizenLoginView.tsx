'use client';

import type { AppError } from '@ccs/core/errors';
import { useDirectionCondition, useMutationState, useNetworkCondition } from '@ccs/core/react';
import { portalPaths } from '@ccs/core/routing';
import type { CitizenLoginInput } from '@ccs/core/schemas';
import type { InteractiveStatus, Locale } from '@ccs/core/types';
import { Effect, Exit } from 'effect';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchCitizenProfileEffect, loginCitizenEffect } from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import type { CitizenSession } from '../../lib/schemas';
import { saveCitizenSession, useCitizenSessionCondition } from '../../lib/session';
import { getPortalCopy } from '../../shared/messages';
import { toMutationInteractiveStatus } from '../../shared/statusMeta';
import { CitizenLoginRendition } from './CitizenLoginRendition';

function loginAndFetchSessionEffect(
  input: CitizenLoginInput,
  signal: AbortSignal,
): Effect.Effect<CitizenSession, AppError> {
  return Effect.gen(function* () {
    const token = yield* loginCitizenEffect(input, signal);
    const profileResult = yield* Effect.result(
      fetchCitizenProfileEffect(token.access_token, signal),
    );
    return {
      accessToken: token.access_token,
      ...(token.refresh_token !== undefined ? { refreshToken: token.refresh_token } : {}),
      ...(profileResult._tag === 'Success' ? { profile: profileResult.success } : {}),
    };
  });
}

export function CitizenLoginView() {
  const { direction } = useDirectionCondition('rtl');
  const { isOnline } = useNetworkCondition();
  const sessionCondition = useCitizenSessionCondition();
  const router = useRouter();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const copy = getPortalCopy(locale);

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);

  const mutation = useMutationState<CitizenLoginInput, CitizenSession, AppError>(
    loginAndFetchSessionEffect,
  );

  useEffect(() => {
    if (sessionCondition.status === 'authenticated') {
      router.replace(portalPaths.home());
    }
  }, [sessionCondition.status, router]);

  const trimmedIdentifier = identifier.trim();
  const identifierError =
    touched && trimmedIdentifier.length === 0 ? copy.identifierRequiredError : undefined;
  const passwordError = touched && password.length === 0 ? copy.passwordRequiredError : undefined;

  const handleSubmit = async (): Promise<void> => {
    setTouched(true);
    if (trimmedIdentifier.length === 0 || password.length === 0 || !isOnline) {
      return;
    }

    const exit = await mutation.execute({
      identifier: trimmedIdentifier,
      password,
    });

    if (exit && Exit.isSuccess(exit)) {
      saveCitizenSession(exit.value);
      router.replace(portalPaths.home());
    }
  };

  const submitError = mutation.isError ? formatAppErrorMessage(mutation.error, locale) : undefined;
  const submitDevError = mutation.isError ? toDevErrorDetails(mutation.error) : undefined;
  const submitStatus: InteractiveStatus = toMutationInteractiveStatus({
    isLoading: mutation.isLoading,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    isDisabled: !isOnline,
  });

  return (
    <CitizenLoginRendition
      locale={locale}
      identifier={identifier}
      password={password}
      identifierError={identifierError}
      passwordError={passwordError}
      submitError={submitError}
      submitDevError={submitDevError}
      submitStatus={submitStatus}
      onIdentifierChange={(value) => {
        if (mutation.isError) {
          mutation.reset();
        }
        setIdentifier(value);
      }}
      onPasswordChange={(value) => {
        if (mutation.isError) {
          mutation.reset();
        }
        setPassword(value);
      }}
      onSubmit={() => {
        void handleSubmit();
      }}
    />
  );
}
