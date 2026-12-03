'use client';

import {
  adminPaths,
  defineStaffAbility,
  type InteractiveStatus,
  type OperationalState,
  type SeverityLevel,
  type VisibleQueueStatus,
} from '@ccs/core';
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
import {
  formatAppErrorMessage,
  sortTicketsBySeverity,
  toDevErrorDetails,
  toRefreshInteractiveStatus,
} from '../../shared/ticketPresentation';
import { DepartmentQueueRendition } from './DepartmentQueueRendition';

export function DepartmentQueueView() {
  const router = useRouter();
  const session = useStaffSessionCondition();
  const network = useNetworkCondition();

  const [statusFilter, setStatusFilter] = useState<VisibleQueueStatus | 'ALL'>('ALL');
  const [severityFilter, setSeverityFilter] = useState<SeverityLevel | 'ALL'>('ALL');

  const ability = useMemo(
    () => defineStaffAbility(session.status === 'authenticated' ? session.profile : null),
    [session],
  );
  const canReadQueue = ability.can('read', 'DepartmentQueue');
  const accessToken = session.status === 'authenticated' ? session.accessToken : undefined;

  const statsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing staff access token');
      }
      return fetchQueueStatsEffect(accessToken);
    },
    [accessToken],
    { enabled: canReadQueue && accessToken !== undefined },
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
    { enabled: canReadQueue && accessToken !== undefined },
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
      <StaffGateRendition
        mode="error"
        message={session.message}
        errorDetails={toDevErrorDetails(session.error)}
        onRetry={session.reloadSession}
      />
    );
  }
  if (!canReadQueue) {
    const canReadMaintenance = ability.can('read', 'MaintenanceTask');
    return (
      <StaffGateRendition
        mode="forbidden"
        message="Department Queue is restricted to Department Reviewers. Maintenance crew members work from Maintenance Tasks."
        fallbackHref={canReadMaintenance ? adminPaths.maintenance() : adminPaths.login()}
        fallbackLabel={canReadMaintenance ? 'Open Maintenance Tasks' : 'Go to Staff Sign In'}
      />
    );
  }

  const isBootstrapping = ticketsState.isBootstrapping || statsState.isBootstrapping;
  const isRefreshing = ticketsState.isRefreshing || statsState.isRefreshing;
  const hasError = ticketsState.isError || statsState.isError;
  const operationalState: OperationalState = isBootstrapping
    ? 'bootstrapping'
    : isRefreshing
      ? 'pending'
      : hasError
        ? 'failure'
        : 'idle';

  const refreshStatus: InteractiveStatus = toRefreshInteractiveStatus(
    ticketsState.isLoading || statsState.isLoading,
    hasError,
  );
  const rawCombinedError = ticketsState.error ?? statsState.error;

  return (
    <DepartmentQueueRendition
      profile={session.profile}
      isOnline={network.isOnline}
      signingOut={signOutMutation.isLoading}
      onSignOut={handleSignOut}
      stats={statsState.data}
      statsLoading={statsState.isBootstrapping}
      statsError={
        statsState.isError && statsState.error !== undefined
          ? formatAppErrorMessage(statsState.error)
          : undefined
      }
      tickets={sortedTickets}
      ticketsLoading={ticketsState.isBootstrapping}
      ticketsRefreshing={isRefreshing}
      ticketsError={
        ticketsState.isError && ticketsState.error !== undefined
          ? formatAppErrorMessage(ticketsState.error)
          : undefined
      }
      combinedErrorDetails={toDevErrorDetails(rawCombinedError)}
      operationalState={operationalState}
      refreshStatus={refreshStatus}
      statusFilter={statusFilter}
      severityFilter={severityFilter}
      onStatusChange={setStatusFilter}
      onSeverityChange={setSeverityFilter}
      onRefresh={handleRefresh}
    />
  );
}
