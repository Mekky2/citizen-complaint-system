'use client';

import {
  adminPaths,
  defineStaffAbility,
  type InteractiveStatus,
  type OperationalState,
  StaffLoginSchema,
} from '@ccs/core';
import { useMutationState, useNetworkCondition } from '@ccs/core/react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { signInStaffEffect } from '../../lib/staffClient';
import { useStaffSessionCondition } from '../../lib/staffSession';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import {
  formatAppErrorMessage,
  toDevErrorDetails,
  toMutationInteractiveStatus,
} from '../../shared/ticketPresentation';
import { StaffLoginRendition } from './StaffLoginRendition';

export function StaffLoginView() {
  const router = useRouter();
  const session = useStaffSessionCondition();
  const network = useNetworkCondition();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [passwordError, setPasswordError] = useState<string | undefined>(undefined);

  const signInMutation = useMutationState(
    (input: { readonly email: string; readonly password: string }) =>
      signInStaffEffect(input.email, input.password),
  );

  useEffect(() => {
    if (session.status === 'authenticated') {
      const ability = defineStaffAbility(session.profile);
      router.replace(
        ability.can('read', 'DepartmentQueue') ? adminPaths.queue() : adminPaths.maintenance(),
      );
    }
  }, [session, router]);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setEmailError(undefined);
      setPasswordError(undefined);

      const parsed = StaffLoginSchema.safeParse({ email, password });
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          const field = issue.path[0];
          if (field === 'email') {
            setEmailError('Enter a valid work email address.');
          } else if (field === 'password') {
            setPasswordError('Password must be at least 6 characters.');
          }
        }
        return;
      }

      void signInMutation.execute(parsed.data);
    },
    [email, password, signInMutation],
  );

  if (session.status === 'loading' || session.status === 'authenticated') {
    return <StaffGateRendition mode="loading" />;
  }

  const rawError =
    signInMutation.isError && signInMutation.error !== undefined
      ? signInMutation.error
      : session.status === 'error'
        ? session.error
        : undefined;

  const submitError =
    signInMutation.isError && signInMutation.error !== undefined
      ? formatAppErrorMessage(signInMutation.error)
      : session.status === 'error'
        ? session.message
        : undefined;

  const signInStatus: InteractiveStatus = toMutationInteractiveStatus(
    signInMutation.status,
    !network.isOnline,
  );
  const operationalState: OperationalState = signInMutation.isLoading
    ? 'working'
    : submitError !== undefined
      ? 'failure'
      : 'idle';

  return (
    <StaffLoginRendition
      email={email}
      password={password}
      emailError={emailError}
      passwordError={passwordError}
      submitError={submitError}
      submitErrorDetails={toDevErrorDetails(rawError)}
      operationalState={operationalState}
      signInStatus={signInStatus}
      isOffline={!network.isOnline}
      loading={signInMutation.isLoading}
      onEmailChange={(value) => {
        setEmail(value);
        setEmailError(undefined);
        if (signInMutation.isError) {
          signInMutation.reset();
        }
      }}
      onPasswordChange={(value) => {
        setPassword(value);
        setPasswordError(undefined);
        if (signInMutation.isError) {
          signInMutation.reset();
        }
      }}
      onSubmit={handleSubmit}
    />
  );
}
