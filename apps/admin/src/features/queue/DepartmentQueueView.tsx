'use client';

import {
  adminPaths,
  type InteractiveStatus,
  type OperationalState,
  type SeverityLevel,
  UnauthorizedError,
  type VisibleQueueStatus,
} from '@ccs/core';
import { useAsyncState, useNetworkCondition } from '@ccs/core/react';
import { Effect } from 'effect';
import { useCallback, useMemo, useState } from 'react';
import { fetchQueueStatsEffect, fetchQueueTicketsEffect } from '../../lib/staffClient';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import { evaluateStaffGate, useStaffWorkspace } from '../../shared/staffWorkspace';
import {
  formatAppErrorMessage,
  sortTicketsBySeverity,
  toDevErrorDetails,
  toRefreshInteractiveStatus,
} from '../../shared/ticketPresentation';
import { DepartmentQueueRendition } from './DepartmentQueueRendition';

export function DepartmentQueueView() {
  const workspace = useStaffWorkspace();
  const { session, ability, accessToken } = workspace;
  const network = useNetworkCondition();

  const [statusFilter, setStatusFilter] = useState<VisibleQueueStatus | 'ALL'>('ALL');
  const [severityFilter, setSeverityFilter] = useState<SeverityLevel | 'ALL'>('ALL');

  const canReadQueue = ability.can('read', 'DepartmentQueue');

  const statsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        return Effect.fail(new UnauthorizedError({ message: 'Missing staff access token' }));
      }
      return fetchQueueStatsEffect(accessToken);
    },
    [accessToken],
    { enabled: canReadQueue && accessToken !== undefined },
  );

  const ticketsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        return Effect.fail(new UnauthorizedError({ message: 'Missing staff access token' }));
      }
      return fetchQueueTicketsEffect(accessToken, {
        status: statusFilter,
        severity: severityFilter,
      });
    },
    [accessToken, statusFilter, severityFilter],
    { enabled: canReadQueue && accessToken !== undefined },
  );

  const handleRefresh = useCallback(() => {
    statsState.refresh();
    ticketsState.refresh();
  }, [statsState, ticketsState]);

  const sortedTickets = useMemo(
    () => (ticketsState.data ? sortTicketsBySeverity(ticketsState.data) : []),
    [ticketsState.data],
  );

  const gate = evaluateStaffGate(session);
  if (gate.kind === 'blocked') {
    return gate.node;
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
      profile={gate.session.profile}
      isOnline={network.isOnline}
      signingOut={workspace.signingOut}
      onSignOut={workspace.onSignOut}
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
