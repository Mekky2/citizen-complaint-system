'use client';

import { adminPaths, type SeverityLevel, type VisibleQueueStatus } from '@ccs/core';
import { useAsyncState, useMutationState, useNetworkCondition } from '@ccs/core/react';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import {
  fetchQueueStatsEffect,
  fetchQueueTicketsEffect,
  signOutStaffEffect,
} from '../../lib/staffClient';
import { useStaffSessionCondition } from '../../lib/staffSession';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import { formatAppErrorMessage, sortTicketsBySeverity } from '../../shared/ticketPresentation';
import { DepartmentQueueRendition } from './DepartmentQueueRendition';

export function DepartmentQueueView() {
  const router = useRouter();
  const session = useStaffSessionCondition();
  const network = useNetworkCondition();

  const [statusFilter, setStatusFilter] = useState<VisibleQueueStatus | 'ALL'>('ALL');
  const [severityFilter, setSeverityFilter] = useState<SeverityLevel | 'ALL'>('ALL');

  const isReviewerSession =
    session.status === 'authenticated' && session.profile.role === 'reviewer';
  const accessToken = session.status === 'authenticated' ? session.accessToken : undefined;

  const statsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing staff access token');
      }
      return fetchQueueStatsEffect(accessToken);
    },
    [accessToken],
    { enabled: isReviewerSession && accessToken !== undefined },
  );

  const ticketsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing staff access token');
      }
      return fetchQueueTicketsEffect(accessToken, {
        status: statusFilter,
        severity: severityFilter,
      });
    },
    [accessToken, statusFilter, severityFilter],
    { enabled: isReviewerSession && accessToken !== undefined },
  );

  const signOutMutation = useMutationState(() => signOutStaffEffect());

  const handleSignOut = useCallback(() => {
    void signOutMutation.execute(undefined).then(() => {
      router.replace(adminPaths.login());
    });
  }, [signOutMutation, router]);

  const handleRefresh = useCallback(() => {
    statsState.refresh();
    ticketsState.refresh();
  }, [statsState, ticketsState]);

  const sortedTickets = useMemo(
    () => (ticketsState.data ? sortTicketsBySeverity(ticketsState.data) : []),
    [ticketsState.data],
  );

  if (session.status === 'loading') {
    return <StaffGateRendition mode="loading" />;
  }
  if (session.status === 'unauthenticated') {
    return <StaffGateRendition mode="unauthenticated" />;
  }
  if (session.status === 'error') {
    return (
      <StaffGateRendition mode="error" message={session.message} onRetry={session.reloadSession} />
    );
  }
  if (session.profile.role !== 'reviewer') {
    return (
      <StaffGateRendition
        mode="forbidden"
        message="Department Queue is restricted to Department Reviewers. Maintenance crew members work from Maintenance Tasks."
        fallbackHref={adminPaths.maintenance()}
        fallbackLabel="Open Maintenance Tasks"
      />
    );
  }

  return (
    <DepartmentQueueRendition
      profile={session.profile}
      isOnline={network.isOnline}
      signingOut={signOutMutation.isLoading}
      onSignOut={handleSignOut}
      stats={statsState.data}
      statsLoading={statsState.isLoading}
      statsError={
        statsState.isError && statsState.error !== undefined
          ? formatAppErrorMessage(statsState.error)
          : undefined
      }
      tickets={sortedTickets}
      ticketsLoading={ticketsState.isLoading}
      ticketsError={
        ticketsState.isError && ticketsState.error !== undefined
          ? formatAppErrorMessage(ticketsState.error)
          : undefined
      }
      statusFilter={statusFilter}
      severityFilter={severityFilter}
      onStatusChange={setStatusFilter}
      onSeverityChange={setSeverityFilter}
      onRefresh={handleRefresh}
    />
  );
}
