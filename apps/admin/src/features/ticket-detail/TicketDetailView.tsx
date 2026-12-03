'use client';

import {
  AssignTeamSchema,
  adminPaths,
  type CategoryKey,
  OverrideTriageSchema,
  RejectProofSchema,
  type SeverityLevel,
  type TeamId,
  TicketIdSchema,
} from '@ccs/core';
import { useAsyncState, useMutationState, useNetworkCondition } from '@ccs/core/react';
import { Effect } from 'effect';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import {
  approveTicketEffect,
  assignTeamEffect,
  confirmProofEffect,
  dismissTicketEffect,
  fetchDepartmentTeamsEffect,
  fetchTicketDetailEffect,
  overrideTriageEffect,
  rejectProofEffect,
  resolveAttachmentUrlsEffect,
  signOutStaffEffect,
} from '../../lib/staffClient';
import { useStaffSessionCondition } from '../../lib/staffSession';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import { formatAppErrorMessage } from '../../shared/ticketPresentation';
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

  const isReviewerSession =
    session.status === 'authenticated' && session.profile.role === 'reviewer';
  const accessToken = session.status === 'authenticated' ? session.accessToken : undefined;

  const detailState = useAsyncState(
    () => {
      if (accessToken === undefined || ticketId === undefined) {
        throw new Error('Missing access token or valid ticket ID');
      }
      return fetchTicketDetailEffect(accessToken, ticketId);
    },
    [accessToken, ticketId],
    { enabled: isReviewerSession && accessToken !== undefined && ticketId !== undefined },
  );

  const teamsState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing access token');
      }
      return fetchDepartmentTeamsEffect(accessToken);
    },
    [accessToken],
    { enabled: isReviewerSession && accessToken !== undefined },
  );

  const attachments = detailState.data?.attachments ?? [];
  const attachmentsCacheKey = attachments.map((item) => item.object_key).join('|');
  const attachmentUrlsState = useAsyncState(
    () => resolveAttachmentUrlsEffect(attachments),
    [attachmentsCacheKey],
    { enabled: isReviewerSession && attachments.length > 0 },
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

  const handleSignOut = useCallback(() => {
    void signOutMutation.execute(undefined).then(() => {
      router.replace(adminPaths.login());
    });
  }, [signOutMutation, router]);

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
        detailState.refresh();
      }
    });
  }, [overrideCategory, overrideSeverity, overrideNote, overrideMutation, detailState]);

  const handleApprove = useCallback(() => {
    setActionClientError(undefined);
    void approveMutation.execute(undefined).then((exit) => {
      if (exit && exit._tag === 'Success') {
        detailState.refresh();
      }
    });
  }, [approveMutation, detailState]);

  const handleDismissConfirm = useCallback(() => {
    setActionClientError(undefined);
    void dismissMutation.execute(undefined).then((exit) => {
      if (exit && exit._tag === 'Success') {
        setDismissModalOpen(false);
        detailState.refresh();
      }
    });
  }, [dismissMutation, detailState]);

  const handleAssignTeam = useCallback(() => {
    setActionClientError(undefined);
    const parsed = AssignTeamSchema.safeParse({ team_id: selectedTeamId });
    if (!parsed.success) {
      setActionClientError('Select a maintenance team before assigning.');
      return;
    }
    void assignMutation.execute(parsed.data.team_id).then((exit) => {
      if (exit && exit._tag === 'Success') {
        detailState.refresh();
      }
    });
  }, [selectedTeamId, assignMutation, detailState]);

  const handleConfirmProof = useCallback(() => {
    setActionClientError(undefined);
    void confirmProofMutation.execute(undefined).then((exit) => {
      if (exit && exit._tag === 'Success') {
        setConfirmProofModalOpen(false);
        detailState.refresh();
      }
    });
  }, [confirmProofMutation, detailState]);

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
        detailState.refresh();
      }
    });
  }, [rejectionNote, rejectProofMutation, detailState]);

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
        message="Ticket detail review and verification are restricted to Department Reviewers."
        fallbackHref={adminPaths.maintenance()}
        fallbackLabel="Open Maintenance Tasks"
      />
    );
  }

  const loadError =
    ticketId === undefined
      ? `Invalid ticket ID format ("${rawTicketId}"). Expected 8 unambiguous characters.`
      : detailState.isError && detailState.error !== undefined
        ? formatAppErrorMessage(detailState.error)
        : undefined;

  const overrideError =
    overrideFormError ??
    (overrideMutation.isError && overrideMutation.error !== undefined
      ? formatAppErrorMessage(overrideMutation.error)
      : undefined);

  const activeMutationError =
    approveMutation.error ??
    dismissMutation.error ??
    assignMutation.error ??
    confirmProofMutation.error ??
    rejectProofMutation.error;

  const actionError =
    actionClientError ??
    (activeMutationError !== undefined ? formatAppErrorMessage(activeMutationError) : undefined);

  const actionBusy =
    approveMutation.isLoading ||
    dismissMutation.isLoading ||
    assignMutation.isLoading ||
    confirmProofMutation.isLoading ||
    rejectProofMutation.isLoading;

  return (
    <TicketDetailRendition
      profile={session.profile}
      isOnline={network.isOnline}
      signingOut={signOutMutation.isLoading}
      onSignOut={handleSignOut}
      ticket={detailState.data}
      teams={teamsState.data ?? []}
      signedUrls={attachmentUrlsState.data ?? {}}
      loading={detailState.isLoading}
      loadError={loadError}
      onRetryLoad={() => {
        detailState.refresh();
        teamsState.refresh();
      }}
      overrideCategory={overrideCategory}
      overrideSeverity={overrideSeverity}
      overrideNote={overrideNote}
      overrideError={overrideError}
      savingOverride={overrideMutation.isLoading}
      onOverrideCategoryChange={setOverrideCategory}
      onOverrideSeverityChange={setOverrideSeverity}
      onOverrideNoteChange={setOverrideNote}
      onSaveOverride={handleSaveOverride}
      selectedTeamId={selectedTeamId}
      onSelectedTeamChange={setSelectedTeamId}
      actionError={actionError}
      actionBusy={actionBusy}
      dismissModalOpen={dismissModalOpen}
      onOpenDismissModal={() => setDismissModalOpen(true)}
      onCloseDismissModal={() => setDismissModalOpen(false)}
      confirmProofModalOpen={confirmProofModalOpen}
      onOpenConfirmProofModal={() => setConfirmProofModalOpen(true)}
      onCloseConfirmProofModal={() => setConfirmProofModalOpen(false)}
      rejectModalOpen={rejectModalOpen}
      rejectionNote={rejectionNote}
      rejectionNoteError={rejectionNoteError}
      onOpenRejectModal={() => {
        setRejectionNoteError(undefined);
        setRejectModalOpen(true);
      }}
      onCloseRejectModal={() => setRejectModalOpen(false)}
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
