'use client';

import { type AccessToken, adminPaths, defineStaffAbility } from '@ccs/core';
import { useMutationState } from '@ccs/core/react';
import { useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useMemo } from 'react';
import { signOutStaffEffect } from '../lib/staffClient';
import { type StaffSessionCondition, useStaffSessionCondition } from '../lib/staffSession';
import { StaffGateRendition } from './StaffGateRendition';
import { toDevErrorDetails } from './ticketPresentation';

export type StaffSession = StaffSessionCondition & { readonly reloadSession: () => void };

export type AuthenticatedStaffSession = Extract<
  StaffSessionCondition,
  { readonly status: 'authenticated' }
> & {
  readonly reloadSession: () => void;
};

export interface StaffWorkspace {
  readonly session: StaffSession;
  readonly ability: ReturnType<typeof defineStaffAbility>;
  readonly accessToken: AccessToken | undefined;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
}

/**
 * One home for the staff session, derived ability, access token, and
 * sign-out redirect that every staff View previously copy-pasted.
 */
export function useStaffWorkspace(): StaffWorkspace {
  const router = useRouter();
  const session = useStaffSessionCondition();
  const ability = useMemo(
    () => defineStaffAbility(session.status === 'authenticated' ? session.profile : null),
    [session],
  );
  const accessToken = session.status === 'authenticated' ? session.accessToken : undefined;
  const signOutMutation = useMutationState(() => signOutStaffEffect());

  const onSignOut = useCallback(() => {
    void signOutMutation.execute(undefined).then(() => {
      router.replace(adminPaths.login());
    });
  }, [signOutMutation, router]);

  return {
    session,
    ability,
    accessToken,
    signingOut: signOutMutation.isLoading,
    onSignOut,
  };
}

export type StaffGateResult =
  | { readonly kind: 'blocked'; readonly node: ReactNode }
  | { readonly kind: 'allowed'; readonly session: AuthenticatedStaffSession };

/**
 * Evaluates the shared loading / unauthenticated / error session gate.
 * The discriminated result keeps TypeScript's authenticated-session narrowing
 * at the call site; view-specific forbidden branches stay in the View.
 */
export function evaluateStaffGate(session: StaffSession): StaffGateResult {
  if (session.status === 'loading') {
    return { kind: 'blocked', node: <StaffGateRendition mode="loading" /> };
  }
  if (session.status === 'unauthenticated') {
    return { kind: 'blocked', node: <StaffGateRendition mode="unauthenticated" /> };
  }
  if (session.status === 'error') {
    return {
      kind: 'blocked',
      node: (
        <StaffGateRendition
          mode="error"
          message={session.message}
          errorDetails={toDevErrorDetails(session.error)}
          onRetry={session.reloadSession}
        />
      ),
    };
  }
  return { kind: 'allowed', session };
}
