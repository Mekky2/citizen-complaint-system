'use client';

import {
  AssignTeamSchema,
  adminPaths,
  type CategoryKey,
  defineStaffAbility,
  type OperationalState,
  OverrideTriageSchema,
  RejectProofSchema,
  type SeverityLevel,
  type TeamId,
  type TicketId,
  TicketIdSchema,
} from '@ccs/core';
import { useAsyncState, useMutationState, useNetworkCondition } from '@ccs/core/react';
import { Effect } from 'effect';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  approveTicketEffect,
  assignTeamEffect,
  confirmProofEffect,
  dismissTicketEffect,
  fetchDepartmentTeamsEffect,
  fetchQueueTicketsEffect,
  fetchTicketDetailEffect,
  overrideTriageEffect,
  rejectProofEffect,
  resolveAttachmentUrlsEffect,
  signOutStaffEffect,
} from '../../lib/staffClient';
import { useStaffSessionCondition } from '../../lib/staffSession';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import {
  formatAppErrorMessage,
  sortTicketsBySeverity,
  toDevErrorDetails,
  toMutationInteractiveStatus,
  toRefreshInteractiveStatus,
} from '../../shared/ticketPresentation';
import { TicketDetailRendition } from './TicketDetailRendition';

export interface TicketDetailViewProps {
  readonly rawTicketId: string;
}

export function TicketDetailView({ rawTicketId }: TicketDetailViewProps) {
  const router = useRouter();
  const session = useStaffSessionCondition();
  const network = useNetworkCondition();

  const parsedId = TicketIdSchema.safeParse(rawTicketId);
  const ticketId = parsedId.success ? parsedId.data : undefined;

  const ability = useMemo(
    () => defineStaffAbility(session.status === 'authenticated' ? session.profile : null),
    [session],
  );
  const canReadTicket = ability.can('read', 'Ticket');
  const canReadQueue = ability.can('read', 'DepartmentQueue');
  const accessToken = session.status === 'authenticated' ? session.accessToken : undefined;

  const detailState = useAsyncState(
    () => {
      if (accessToken === undefined || ticketId === undefined) {
        throw new Error('Missing access token or valid ticket ID');
      }
      return fetchTicketDetailEffect(accessToken, ticketId);
    },
    [accessToken, ticketId],
    { enabled: canReadTicket && accessToken !== undefined && ticketId !== undefined },
  );

  const queueTicketsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing access token');
      }
      return fetchQueueTicketsEffect(accessToken, {});
    },
    [accessToken],
    { enabled: canReadQueue && accessToken !== undefined },
  );

  const teamsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing access token');
      }
      return fetchDepartmentTeamsEffect(accessToken);
    },
    [accessToken],
    { enabled: canReadTicket && accessToken !== undefined },
  );

  const attachments = detailState.data?.attachments ?? [];
  const attachmentsCacheKey = attachments.map((item) => item.object_key).join('|');
  const attachmentUrlsState = useAsyncState(
    () => resolveAttachmentUrlsEffect(attachments),
    [attachmentsCacheKey],
    { enabled: canReadTicket && attachments.length > 0 },
  );

  const [overrideCategory, setOverrideCategory] = useState<CategoryKey | ''>('');
  const [overrideSeverity, setOverrideSeverity] = useState<SeverityLevel>('Unclassified');
  const [overrideNote, setOverrideNote] = useState('');
  const [overrideFormError, setOverrideFormError] = useState<string | undefined>(undefined);

  const [selectedTeamId, setSelectedTeamId] = useState<TeamId | ''>('');
  const [dismissModalOpen, setDismissModalOpen] = useState(false);
  const [confirmProofModalOpen, setConfirmProofModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectionNote, setRejectionNote] = useState('');
  const [rejectionNoteError, setRejectionNoteError] = useState<string | undefined>(undefined);
  const [actionClientError, setActionClientError] = useState<string | undefined>(undefined);

  useEffect(() => {
    const ticket = detailState.data;
    if (!ticket) {
      return;
    }
    setOverrideCategory(ticket.category ?? '');
    setOverrideSeverity(ticket.severity);
    if (ticket.assigned_team_id) {
      setSelectedTeamId(ticket.assigned_team_id);
    } else if (teamsState.data && teamsState.data.length > 0) {
      const firstTeam = teamsState.data[0];
      if (firstTeam) {
        setSelectedTeamId(firstTeam.id);
      }
    }
  }, [detailState.data, teamsState.data]);

  const signOutMutation = useMutationState(() => signOutStaffEffect());

  const overrideMutation = useMutationState(
    (
      input: {
        readonly category: CategoryKey;
        readonly severity: SeverityLevel;
        readonly note?: string | undefined;
      },
      signal,
    ) => {
      if (accessToken === undefined || ticketId === undefined) {
        return Effect.fail(new Error('Missing staff session or ticket ID'));
      }
      return overrideTriageEffect(accessToken, ticketId, input, signal);
    },
  );

  const approveMutation = useMutationState((_input: undefined, signal) => {
    if (accessToken === undefined || ticketId === undefined) {
      return Effect.fail(new Error('Missing staff session or ticket ID'));
    }
    return approveTicketEffect(accessToken, ticketId, signal);
  });

  const dismissMutation = useMutationState((_input: undefined, signal) => {
    if (accessToken === undefined || ticketId === undefined) {
      return Effect.fail(new Error('Missing staff session or ticket ID'));
    }
    return dismissTicketEffect(accessToken, ticketId, signal);
  });

  const assignMutation = useMutationState((teamId: TeamId, signal) => {
    if (accessToken === undefined || ticketId === undefined) {
      return Effect.fail(new Error('Missing staff session or ticket ID'));
    }
    return assignTeamEffect(accessToken, ticketId, { team_id: teamId }, signal);
  });

  const confirmProofMutation = useMutationState((_input: undefined, signal) => {
    if (accessToken === undefined || ticketId === undefined) {
      return Effect.fail(new Error('Missing staff session or ticket ID'));
    }
    return confirmProofEffect(accessToken, ticketId, signal);
  });

  const rejectProofMutation = useMutationState((note: string, signal) => {
    if (accessToken === undefined || ticketId === undefined) {
      return Effect.fail(new Error('Missing staff session or ticket ID'));
    }
    return rejectProofEffect(accessToken, ticketId, { note }, signal);
  });

  const handleSelectTicket = useCallback(
    (nextId: TicketId) => {
      router.push(adminPaths.ticketDetail(nextId));
    },
    [router],
  );

  const handleSignOut = useCallback(() => {
    void signOutMutation.execute(undefined).then(() => {
      router.replace(adminPaths.login());
    });
  }, [signOutMutation, router]);

  const refreshDetailAndQueue = useCallback(() => {
    detailState.refresh();
    if (canReadQueue) {
      queueTicketsState.refresh();
    }
  }, [detailState, queueTicketsState, canReadQueue]);

  const handleSaveOverride = useCallback(() => {
    setOverrideFormError(undefined);
    const parsed = OverrideTriageSchema.safeParse({
      category: overrideCategory,
      severity: overrideSeverity,
      note: overrideNote.trim().length > 0 ? overrideNote : undefined,
    });
    if (!parsed.success) {
      setOverrideFormError(parsed.error.issues[0]?.message ?? 'Invalid classification override.');
      return;
    }
    void overrideMutation.execute(parsed.data).then((exit) => {
      if (exit && exit._tag === 'Success') {
        setOverrideNote('');
        refreshDetailAndQueue();
      }
    });
  }, [overrideCategory, overrideSeverity, overrideNote, overrideMutation, refreshDetailAndQueue]);

  const handleApprove = useCallback(() => {
    setActionClientError(undefined);
    void approveMutation.execute(undefined).then((exit) => {
      if (exit && exit._tag === 'Success') {
        refreshDetailAndQueue();
      }
    });
  }, [approveMutation, refreshDetailAndQueue]);

  const handleDismissConfirm = useCallback(() => {
    setActionClientError(undefined);
    void dismissMutation.execute(undefined).then((exit) => {
      if (exit && exit._tag === 'Success') {
        setDismissModalOpen(false);
        refreshDetailAndQueue();
      }
    });
  }, [dismissMutation, refreshDetailAndQueue]);

  const handleAssignTeam = useCallback(() => {
    setActionClientError(undefined);
    const parsed = AssignTeamSchema.safeParse({ team_id: selectedTeamId });
    if (!parsed.success) {
      setActionClientError('Select a maintenance team before assigning.');
      return;
    }
    void assignMutation.execute(parsed.data.team_id).then((exit) => {
      if (exit && exit._tag === 'Success') {
        refreshDetailAndQueue();
      }
    });
  }, [selectedTeamId, assignMutation, refreshDetailAndQueue]);

  const handleConfirmProof = useCallback(() => {
    setActionClientError(undefined);
    void confirmProofMutation.execute(undefined).then((exit) => {
      if (exit && exit._tag === 'Success') {
        setConfirmProofModalOpen(false);
        refreshDetailAndQueue();
      }
    });
  }, [confirmProofMutation, refreshDetailAndQueue]);

  const handleRejectProofConfirm = useCallback(() => {
    setRejectionNoteError(undefined);
    const parsed = RejectProofSchema.safeParse({ note: rejectionNote });
    if (!parsed.success) {
      setRejectionNoteError(
        parsed.error.issues[0]?.message ?? 'Enter a rejection note (at least 3 characters).',
      );
      return;
    }
    void rejectProofMutation.execute(parsed.data.note).then((exit) => {
      if (exit && exit._tag === 'Success') {
        setRejectModalOpen(false);
        setRejectionNote('');
        refreshDetailAndQueue();
      }
    });
  }, [rejectionNote, rejectProofMutation, refreshDetailAndQueue]);

  const sortedQueueTickets = useMemo(
    () => (queueTicketsState.data ? sortTicketsBySeverity(queueTicketsState.data) : []),
    [queueTicketsState.data],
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
  if (!canReadTicket) {
    const canReadMaintenance = ability.can('read', 'MaintenanceTask');
    return (
      <StaffGateRendition
        mode="forbidden"
        message="Ticket detail review and verification are restricted to Department Reviewers."
        fallbackHref={canReadMaintenance ? adminPaths.maintenance() : adminPaths.login()}
        fallbackLabel={canReadMaintenance ? 'Open Maintenance Tasks' : 'Go to Staff Sign In'}
      />
    );
  }

  const rawLoadError = detailState.isError ? detailState.error : undefined;
  const loadError =
    ticketId === undefined
      ? `Invalid ticket ID format ("${rawTicketId}"). Expected 8 unambiguous characters.`
      : rawLoadError !== undefined
        ? formatAppErrorMessage(rawLoadError)
        : undefined;

  const rawOverrideError = overrideMutation.isError ? overrideMutation.error : undefined;
  const overrideError =
    overrideFormError ??
    (rawOverrideError !== undefined ? formatAppErrorMessage(rawOverrideError) : undefined);

  const activeMutationError =
    approveMutation.error ??
    dismissMutation.error ??
    assignMutation.error ??
    confirmProofMutation.error ??
    rejectProofMutation.error;

  const actionError =
    actionClientError ??
    (activeMutationError !== undefined ? formatAppErrorMessage(activeMutationError) : undefined);

  const dismissModalError =
    dismissMutation.isError && dismissMutation.error !== undefined
      ? formatAppErrorMessage(dismissMutation.error)
      : undefined;
  const confirmProofModalError =
    confirmProofMutation.isError && confirmProofMutation.error !== undefined
      ? formatAppErrorMessage(confirmProofMutation.error)
      : undefined;
  const rejectProofModalError =
    rejectProofMutation.isError && rejectProofMutation.error !== undefined
      ? formatAppErrorMessage(rejectProofMutation.error)
      : undefined;

  const actionBusy =
    approveMutation.isLoading ||
    dismissMutation.isLoading ||
    assignMutation.isLoading ||
    confirmProofMutation.isLoading ||
    rejectProofMutation.isLoading;

  const operationalState: OperationalState = detailState.isBootstrapping
    ? 'bootstrapping'
    : actionBusy || overrideMutation.isLoading
      ? 'working'
      : detailState.isRefreshing || teamsState.isRefreshing
        ? 'pending'
        : loadError !== undefined || actionError !== undefined || overrideError !== undefined
          ? 'failure'
          : 'idle';

  const refreshStatus = toRefreshInteractiveStatus(
    detailState.isLoading || teamsState.isLoading,
    detailState.isError,
  );
  const overrideStatus = toMutationInteractiveStatus(
    overrideMutation.status,
    overrideCategory === '',
  );
  const approveStatus = toMutationInteractiveStatus(
    approveMutation.status,
    actionBusy && !approveMutation.isLoading,
  );
  const dismissStatus = toMutationInteractiveStatus(
    dismissMutation.status,
    actionBusy && !dismissMutation.isLoading,
  );
  const assignStatus = toMutationInteractiveStatus(
    assignMutation.status,
    selectedTeamId === '' || (actionBusy && !assignMutation.isLoading),
  );
  const confirmStatus = toMutationInteractiveStatus(
    confirmProofMutation.status,
    actionBusy && !confirmProofMutation.isLoading,
  );
  const rejectStatus = toMutationInteractiveStatus(
    rejectProofMutation.status,
    actionBusy && !rejectProofMutation.isLoading,
  );

  return (
    <TicketDetailRendition
      ability={ability}
      profile={session.profile}
      isOnline={network.isOnline}
      signingOut={signOutMutation.isLoading}
      onSignOut={handleSignOut}
      ticket={detailState.data}
      queueTickets={sortedQueueTickets}
      onSelectTicket={handleSelectTicket}
      teams={teamsState.data ?? []}
      signedUrls={attachmentUrlsState.data ?? {}}
      loading={detailState.isLoading}
      operationalState={operationalState}
      refreshStatus={refreshStatus}
      loadError={loadError}
      loadErrorDetails={toDevErrorDetails(rawLoadError)}
      onRetryLoad={() => {
        detailState.refresh();
        teamsState.refresh();
        if (canReadQueue) {
          queueTicketsState.refresh();
        }
      }}
      overrideCategory={overrideCategory}
      overrideSeverity={overrideSeverity}
      overrideNote={overrideNote}
      overrideError={overrideError}
      overrideErrorDetails={toDevErrorDetails(rawOverrideError)}
      overrideStatus={overrideStatus}
      savingOverride={overrideMutation.isLoading}
      onOverrideCategoryChange={setOverrideCategory}
      onOverrideSeverityChange={setOverrideSeverity}
      onOverrideNoteChange={setOverrideNote}
      onSaveOverride={handleSaveOverride}
      selectedTeamId={selectedTeamId}
      onSelectedTeamChange={setSelectedTeamId}
      actionError={actionError}
      actionErrorDetails={toDevErrorDetails(activeMutationError)}
      dismissModalError={dismissModalError}
      confirmProofModalError={confirmProofModalError}
      rejectProofModalError={rejectProofModalError}
      approveStatus={approveStatus}
      dismissStatus={dismissStatus}
      assignStatus={assignStatus}
      confirmStatus={confirmStatus}
      rejectStatus={rejectStatus}
      actionBusy={actionBusy}
      dismissModalOpen={dismissModalOpen}
      onOpenDismissModal={() => {
        dismissMutation.reset();
        setDismissModalOpen(true);
      }}
      onCloseDismissModal={() => {
        dismissMutation.reset();
        setDismissModalOpen(false);
      }}
      confirmProofModalOpen={confirmProofModalOpen}
      onOpenConfirmProofModal={() => {
        confirmProofMutation.reset();
        setConfirmProofModalOpen(true);
      }}
      onCloseConfirmProofModal={() => {
        confirmProofMutation.reset();
        setConfirmProofModalOpen(false);
      }}
      rejectModalOpen={rejectModalOpen}
      rejectionNote={rejectionNote}
      rejectionNoteError={rejectionNoteError}
      onOpenRejectModal={() => {
        rejectProofMutation.reset();
        setRejectionNoteError(undefined);
        setRejectModalOpen(true);
      }}
      onCloseRejectModal={() => {
        rejectProofMutation.reset();
        setRejectModalOpen(false);
      }}
      onRejectionNoteChange={(value) => {
        setRejectionNote(value);
        setRejectionNoteError(undefined);
      }}
      onApprove={handleApprove}
      onDismissConfirm={handleDismissConfirm}
      onAssignTeam={handleAssignTeam}
      onConfirmProof={handleConfirmProof}
      onRejectProofConfirm={handleRejectProofConfirm}
    />
  );
}
