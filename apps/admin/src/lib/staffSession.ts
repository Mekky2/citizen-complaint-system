'use client';

import { type AccessToken, AccessTokenSchema, type AppError, type UserProfile } from '@ccs/core';
import { Cause, Effect, Exit } from 'effect';
import { useCallback, useEffect, useRef, useState } from 'react';
import { formatAppErrorMessage } from '../shared/ticketPresentation';
import { fetchStaffProfileEffect, getStaffSupabaseClient } from './staffClient';

export type StaffSessionCondition =
  | { readonly status: 'loading' }
  | { readonly status: 'unauthenticated' }
  | {
      readonly status: 'authenticated';
      readonly accessToken: AccessToken;
      readonly profile: UserProfile;
    }
  | { readonly status: 'error'; readonly message: string };

function extractErrorMessage(cause: Cause.Cause<AppError>): string {
  const err = Cause.findError(cause);
  if (err._tag === 'Success') {
    return formatAppErrorMessage(err.success);
  }
  const squashed = Cause.squash(cause);
  if (squashed instanceof Error) {
    return squashed.message;
  }
  return 'Failed to verify staff session.';
}

/**
 * External read-only Condition (`/states`) observing Supabase Auth session
 * and resolving the authenticated staff `user_profile` via `GET /staff/me`.
 */
export function useStaffSessionCondition(): StaffSessionCondition & {
  readonly reloadSession: () => void;
} {
  const [condition, setCondition] = useState<StaffSessionCondition>({ status: 'loading' });
  const disposedRef = useRef(false);
  const interruptRef = useRef<(() => void) | null>(null);

  const syncToken = useCallback((rawToken: string | undefined) => {
    interruptRef.current?.();
    interruptRef.current = null;

    if (!rawToken) {
      if (!disposedRef.current) {
        setCondition({ status: 'unauthenticated' });
      }
      return;
    }

    const parsedToken = AccessTokenSchema.safeParse(rawToken);
    if (!parsedToken.success) {
      if (!disposedRef.current) {
        setCondition({ status: 'unauthenticated' });
      }
      return;
    }

    if (!disposedRef.current) {
      setCondition({ status: 'loading' });
    }

    const accessToken = parsedToken.data;
    interruptRef.current = Effect.runCallback(fetchStaffProfileEffect(accessToken), {
      onExit: (exit) => {
        if (disposedRef.current) {
          return;
        }
        Exit.match(exit, {
          onSuccess: (profile) => {
            if (!profile.is_active) {
              setCondition({
                status: 'error',
                message: 'This staff account is disabled. Contact an administrator.',
              });
              return;
            }
            setCondition({
              status: 'authenticated',
              accessToken,
              profile,
            });
          },
          onFailure: (cause) => {
            if (Cause.hasInterruptsOnly(cause)) {
              return;
            }
            const err = Cause.findError(cause);
            if (err._tag === 'Success' && err.success._tag === 'UnauthorizedError') {
              setCondition({ status: 'unauthenticated' });
              return;
            }
            setCondition({
              status: 'error',
              message: extractErrorMessage(cause),
            });
          },
        });
      },
    });
  }, []);

  const reloadSession = useCallback(() => {
    const supabase = getStaffSupabaseClient();
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!disposedRef.current) {
          syncToken(data.session?.access_token);
        }
      })
      .catch(() => {
        if (!disposedRef.current) {
          setCondition({ status: 'unauthenticated' });
        }
      });
  }, [syncToken]);

  useEffect(() => {
    disposedRef.current = false;
    const supabase = getStaffSupabaseClient();

    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!disposedRef.current) {
          syncToken(data.session?.access_token);
        }
      })
      .catch(() => {
        if (!disposedRef.current) {
          setCondition({ status: 'unauthenticated' });
        }
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!disposedRef.current) {
        syncToken(session?.access_token);
      }
    });

    return () => {
      disposedRef.current = true;
      interruptRef.current?.();
      interruptRef.current = null;
      subscription.subscription.unsubscribe();
    };
  }, [syncToken]);

  return {
    ...condition,
    reloadSession,
  };
}
