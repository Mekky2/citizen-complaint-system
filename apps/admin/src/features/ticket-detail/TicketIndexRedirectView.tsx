'use client';

import { adminPaths, defineStaffAbility } from '@ccs/core';
import { useAsyncState, useMutationState, useNetworkCondition } from '@ccs/core/react';
import {
  AppButton,
  AppDevErrorDebugger,
  AppEmptyState,
  AppSystemStateBanner,
} from '@ccs/ui/adaptive';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { fetchQueueTicketsEffect, signOutStaffEffect } from '../../lib/staffClient';
import { useStaffSessionCondition } from '../../lib/staffSession';
import { AdminShell } from '../../shared/AdminShell';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import {
  formatAppErrorMessage,
  sortTicketsBySeverity,
  toDevErrorDetails,
} from '../../shared/ticketPresentation';

export function TicketIndexRedirectView() {
  const router = useRouter();
  const session = useStaffSessionCondition();
  const network = useNetworkCondition();

  const ability = useMemo(
    () => defineStaffAbility(session.status === 'authenticated' ? session.profile : null),
    [session],
  );
  const canReadTickets = ability.can('read', 'Ticket');
  const accessToken = session.status === 'authenticated' ? session.accessToken : undefined;

  const queueState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing access token');
      }
      return fetchQueueTicketsEffect(accessToken, {});
    },
    [accessToken],
    { enabled: canReadTickets && accessToken !== undefined },
  );

  const signOutMutation = useMutationState(() => signOutStaffEffect());

  useEffect(() => {
    if (session.status === 'unauthenticated') {
      router.replace(adminPaths.login());
      return;
    }
    if (session.status === 'authenticated' && !canReadTickets) {
      router.replace(adminPaths.maintenance());
    }
  }, [canReadTickets, router, session.status]);

  useEffect(() => {
    if (!queueState.data || queueState.data.length === 0) {
      return;
    }
    const ordered = sortTicketsBySeverity(queueState.data);
    const first = ordered[0];
    if (first) {
      router.replace(adminPaths.ticketDetail(first.ticket_id));
    }
  }, [queueState.data, router]);

  if (session.status === 'loading') {
    return <StaffGateRendition mode="loading" />;
  }
  if (session.status === 'unauthenticated') {
    return <StaffGateRendition mode="unauthenticated" />;
  }
  if (session.status === 'error') {
    return (
      <StaffGateRendition
        mode="error"
        message={session.message}
        errorDetails={toDevErrorDetails(session.error)}
        onRetry={() => session.reloadSession()}
      />
    );
  }
  if (!canReadTickets) {
    return (
      <StaffGateRendition
        mode="forbidden"
        fallbackHref={adminPaths.maintenance()}
        fallbackLabel="Go to Maintenance Tasks"
      />
    );
  }

  const handleSignOut = () => {
    void signOutMutation.execute(undefined).then(() => {
      router.replace(adminPaths.login());
    });
  };

  const hasTickets = (queueState.data?.length ?? 0) > 0;
  const loadError = queueState.error ? formatAppErrorMessage(queueState.error) : undefined;
  const loadErrorDetails = toDevErrorDetails(queueState.error);

  return (
    <AdminShell
      profile={session.profile}
      isOnline={network.isOnline}
      onSignOut={handleSignOut}
      signingOut={signOutMutation.isLoading}
    >
      {queueState.isLoading || hasTickets ? (
        <AppSystemStateBanner
          state="bootstrapping"
          title="Opening Report Details"
          message="Loading the highest-priority report in your department queue..."
        />
      ) : null}

      {loadError ? (
        <>
          <AppSystemStateBanner
            state="failure"
            title="Unable to Load Reports"
            message={loadError}
            onRetry={() => queueState.refresh()}
          />
          <AppDevErrorDebugger error={loadErrorDetails} />
        </>
      ) : null}

      {!queueState.isLoading && !loadError && !hasTickets ? (
        <AppEmptyState
          icon="inbox"
          title="No Reports in Queue"
          description="There are no complaints in your scoped department queue yet."
          action={
            <AppButton variant="secondary" onClick={() => router.push(adminPaths.queue())}>
              Back to Department Queue
            </AppButton>
          }
        />
      ) : null}
    </AdminShell>
  );
}
