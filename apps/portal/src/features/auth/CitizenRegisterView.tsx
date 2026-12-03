'use client';

import type { AppError } from '@ccs/core/errors';
import { parseNationalId } from '@ccs/core/i18n';
import { useDirectionCondition, useMutationState, useNetworkCondition } from '@ccs/core/react';
import { portalPaths } from '@ccs/core/routing';
import {
  type CitizenRegisterInput,
  EgyptianPhoneSchema,
  NationalIdSchema,
} from '@ccs/core/schemas';
import type { InteractiveStatus, Locale } from '@ccs/core/types';
import { Effect, Exit } from 'effect';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { fetchCitizenProfileEffect, registerCitizenEffect } from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import type { CitizenSession } from '../../lib/schemas';
import { saveCitizenSession, useCitizenSessionCondition } from '../../lib/session';
import { formatNationalIdVerified, getPortalCopy, type PortalCopy } from '../../shared/messages';
import { toMutationInteractiveStatus } from '../../shared/statusMeta';
import {
  type CitizenRegisterErrors,
  type CitizenRegisterFields,
  CitizenRegisterRendition,
} from './CitizenRegisterRendition';

const ARABIC_WORD_REGEX = /^[\u0621-\u064A\u0671\u0640]+$/;
const EmailSchema = z.email();

function validateArabicFullName(raw: string, copy: PortalCopy): string | undefined {
  const parts = raw.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return copy.citizenNameError;
  }
  if (!parts.every((part) => ARABIC_WORD_REGEX.test(part))) {
    return copy.fullNameArabicError;
  }
  if (parts.length < 4) {
    return copy.fullNameFourPartsError;
  }
  if (parts.some((part) => part.replace(/\u0640/g, '').length < 2)) {
    return copy.fullNameMinLettersError;
  }
  return undefined;
}

function registerAndFetchSessionEffect(
  input: CitizenRegisterInput,
  signal: AbortSignal,
): Effect.Effect<CitizenSession, AppError> {
  return Effect.gen(function* () {
    const token = yield* registerCitizenEffect(input, signal);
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

export function CitizenRegisterView() {
  const { direction } = useDirectionCondition('rtl');
  const { isOnline } = useNetworkCondition();
  const sessionCondition = useCitizenSessionCondition();
  const router = useRouter();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const copy = getPortalCopy(locale);

  const [fields, setFields] = useState<CitizenRegisterFields>({
    name: '',
    phone: '',
    nationalId: '',
    email: '',
    password: '',
  });
  const [touched, setTouched] = useState<Partial<Record<keyof CitizenRegisterFields, boolean>>>({});

  const mutation = useMutationState<CitizenRegisterInput, CitizenSession, AppError>(
    registerAndFetchSessionEffect,
  );

  useEffect(() => {
    if (sessionCondition.status === 'authenticated') {
      router.replace(portalPaths.home());
    }
  }, [sessionCondition.status, router]);

  const trimmedNid = fields.nationalId.trim();
  const nidParse =
    trimmedNid.length > 0 ? parseNationalId(trimmedNid, { locale, minAge: 18 }) : null;

  const computedErrors: CitizenRegisterErrors = {
    name: validateArabicFullName(fields.name, copy),
    phone: EgyptianPhoneSchema.safeParse(fields.phone.trim()).success
      ? undefined
      : copy.phoneInvalidError,
    nationalId:
      trimmedNid.length === 0
        ? copy.nationalIdRequiredError
        : nidParse && !nidParse.ok
          ? nidParse.error
          : NationalIdSchema.safeParse(trimmedNid).success
            ? undefined
            : copy.nationalIdRequiredError,
    email:
      fields.email.trim().length > 0 && !EmailSchema.safeParse(fields.email.trim()).success
        ? copy.emailInvalidError
        : undefined,
    password: fields.password.length >= 8 ? undefined : copy.passwordMinError,
  };

  const visibleErrors: CitizenRegisterErrors = {
    name: touched.name ? computedErrors.name : undefined,
    phone: touched.phone ? computedErrors.phone : undefined,
    nationalId: touched.nationalId ? computedErrors.nationalId : undefined,
    email: touched.email ? computedErrors.email : undefined,
    password: touched.password ? computedErrors.password : undefined,
  };

  const handleFieldChange = (field: keyof CitizenRegisterFields, value: string): void => {
    if (mutation.isError) {
      mutation.reset();
    }
    setFields((prev) => ({ ...prev, [field]: value }));
  };

  const handleFieldBlur = (field: keyof CitizenRegisterFields): void => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const handleSubmit = async (): Promise<void> => {
    setTouched({ name: true, phone: true, nationalId: true, email: true, password: true });

    const hasError = Object.values(computedErrors).some((msg) => msg !== undefined);
    if (hasError || !isOnline) {
      return;
    }

    const emailTrimmed = fields.email.trim();
    const exit = await mutation.execute({
      name: fields.name.trim().replace(/\s+/g, ' '),
      phone: fields.phone.trim(),
      national_id: trimmedNid,
      ...(emailTrimmed.length > 0 ? { email: emailTrimmed } : {}),
      password: fields.password,
    });

    if (exit && Exit.isSuccess(exit)) {
      saveCitizenSession(exit.value);
      router.replace(portalPaths.home());
    }
  };

  const verifiedText = nidParse?.ok ? formatNationalIdVerified(nidParse, locale) : undefined;
  const submitError = mutation.isError ? formatAppErrorMessage(mutation.error, locale) : undefined;
  const submitDevError = mutation.isError ? toDevErrorDetails(mutation.error) : undefined;
  const submitStatus: InteractiveStatus = toMutationInteractiveStatus({
    isLoading: mutation.isLoading,
    isSuccess: mutation.isSuccess,
    isError: mutation.isError,
    isDisabled: !isOnline,
  });

  return (
    <CitizenRegisterRendition
      locale={locale}
      fields={fields}
      errors={visibleErrors}
      nationalIdVerifiedText={verifiedText}
      submitError={submitError}
      submitDevError={submitDevError}
      submitStatus={submitStatus}
      onFieldChange={handleFieldChange}
      onFieldBlur={handleFieldBlur}
      onSubmit={() => {
        void handleSubmit();
      }}
    />
  );
}
