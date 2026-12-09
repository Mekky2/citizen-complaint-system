'use client';

import { adminPaths, UnauthorizedError } from '@ccs/core';
import { useAsyncState, useNetworkCondition } from '@ccs/core/react';
import {
  AppButton,
  AppDevErrorDebugger,
  AppEmptyState,
  AppSystemStateBanner,
} from '@ccs/ui/adaptive';
import { Effect } from 'effect';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { fetchQueueTicketsEffect } from '../../lib/staffClient';
import { AdminShell } from '../../shared/AdminShell';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import { evaluateStaffGate, useStaffWorkspace } from '../../shared/staffWorkspace';
import {
  formatAppErrorMessage,
  sortTicketsBySeverity,
  toDevErrorDetails,
} from '../../shared/ticketPresentation';

export function TicketIndexRedirectView() {
  const router = useRouter();
  const workspace = useStaffWorkspace();
  const { session, ability, accessToken } = workspace;
  const network = useNetworkCondition();

  const canReadTickets = ability.can('read', 'Ticket');

  const queueState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        return Effect.fail(new UnauthorizedError({ message: 'Missing access token' }));
      }
      return fetchQueueTicketsEffect(accessToken, {});
    },
    [accessToken],
    { enabled: canReadTickets && accessToken !== undefined },
  );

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

  const gate = evaluateStaffGate(session);
  if (gate.kind === 'blocked') {
    return gate.node;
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

  const hasTickets = (queueState.data?.length ?? 0) > 0;
  const loadError = queueState.error ? formatAppErrorMessage(queueState.error) : undefined;
  const loadErrorDetails = toDevErrorDetails(queueState.error);

  return (
    <AdminShell
      profile={gate.session.profile}
      isOnline={network.isOnline}
      onSignOut={workspace.onSignOut}
      signingOut={workspace.signingOut}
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
