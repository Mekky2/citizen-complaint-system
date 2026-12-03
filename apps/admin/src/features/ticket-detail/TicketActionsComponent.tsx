'use client';

import {
  type AppAbility,
  formatTicketStatus,
  type InteractiveStatus,
  type MaintenanceTeam,
  type TeamId,
  TeamIdSchema,
  type TicketDetail,
} from '@ccs/core';
import {
  AppButton,
  AppCard,
  AppConfirmModal,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppIcon,
  AppSelect,
  AppText,
  AppTextarea,
} from '@ccs/ui/adaptive';
import classes from './TicketDetail.module.css';

export interface TicketActionsComponentProps {
  readonly ability: AppAbility;
  readonly ticket: TicketDetail;
  readonly teams: ReadonlyArray<MaintenanceTeam>;
  readonly selectedTeamId: TeamId | '';
  readonly onSelectedTeamChange: (teamId: TeamId) => void;
  readonly actionError: string | undefined;
  readonly actionErrorDetails: AppDevErrorDetails | null;
  readonly dismissModalError: string | undefined;
  readonly confirmProofModalError: string | undefined;
  readonly rejectProofModalError: string | undefined;
  readonly approveStatus: InteractiveStatus;
  readonly dismissStatus: InteractiveStatus;
  readonly assignStatus: InteractiveStatus;
  readonly confirmStatus: InteractiveStatus;
  readonly rejectStatus: InteractiveStatus;
  readonly busy: boolean;
  readonly dismissModalOpen: boolean;
  readonly onOpenDismissModal: () => void;
  readonly onCloseDismissModal: () => void;
  readonly confirmProofModalOpen: boolean;
  readonly onOpenConfirmProofModal: () => void;
  readonly onCloseConfirmProofModal: () => void;
  readonly rejectModalOpen: boolean;
  readonly rejectionNote: string;
  readonly rejectionNoteError: string | undefined;
  readonly onOpenRejectModal: () => void;
  readonly onCloseRejectModal: () => void;
  readonly onRejectionNoteChange: (note: string) => void;
  readonly onApprove: () => void;
  readonly onDismissConfirm: () => void;
  readonly onAssignTeam: () => void;
  readonly onConfirmProof: () => void;
  readonly onRejectProofConfirm: () => void;
}

export function TicketActionsComponent({
  ability,
  ticket,
  teams,
  selectedTeamId,
  onSelectedTeamChange,
  actionError,
  actionErrorDetails,
  dismissModalError,
  confirmProofModalError,
  rejectProofModalError,
  approveStatus,
  dismissStatus,
  assignStatus,
  confirmStatus,
  rejectStatus,
  busy,
  dismissModalOpen,
  onOpenDismissModal,
  onCloseDismissModal,
  confirmProofModalOpen,
  onOpenConfirmProofModal,
  onCloseConfirmProofModal,
  rejectModalOpen,
  rejectionNote,
  rejectionNoteError,
  onOpenRejectModal,
  onCloseRejectModal,
  onRejectionNoteChange,
  onApprove,
  onDismissConfirm,
  onAssignTeam,
  onConfirmProof,
  onRejectProofConfirm,
}: TicketActionsComponentProps) {
  const canApprove = ability.can('approve', 'Ticket');
  const canDismiss = ability.can('dismiss', 'Ticket');
  const canAssign = ability.can('assign', 'Ticket');
  const canVerify = ability.can('verify', 'Ticket');

  const teamOptions = teams.map((team) => ({
    value: team.id,
    label: team.name,
  }));

  return (
    <AppCard
      title="Reviewer Operations"
      subtitle={`Current lifecycle state: ${formatTicketStatus(ticket.status, 'en')}`}
      icon="clipboardCheck"
    >
      <div className={classes['stack']}>
        {actionError !== undefined ? (
          <div className={classes['stack']}>
            <AppErrorBanner tone="danger" title="Action failed" message={actionError} />
            <AppDevErrorDebugger error={actionErrorDetails} />
          </div>
        ) : null}

        {ticket.status === 'Pending' ? (
          canApprove || canDismiss ? (
            <div className={classes['actionRow']}>
              {canApprove ? (
                <AppButton
                  variant="primary"
                  status={approveStatus}
                  workingLabel="Approving..."
                  onClick={onApprove}
                  leftSection={<AppIcon name="check" size={16} />}
                >
                  Approve Ticket
                </AppButton>
              ) : null}
              {canDismiss ? (
                <AppButton
                  variant="danger"
                  status={dismissStatus}
                  workingLabel="Dismissing..."
                  onClick={onOpenDismissModal}
                  leftSection={<AppIcon name="x" size={16} />}
                >
                  Dismiss Ticket
                </AppButton>
              ) : null}
            </div>
          ) : (
            <AppText size="sm" tone="muted">
              Your role has read-only visibility on pending tickets.
            </AppText>
          )
        ) : null}

        {ticket.status === 'Approved' ? (
          canAssign ? (
            <div className={classes['actionRow']}>
              <div className={classes['teamSelectWrap']}>
                <AppSelect
                  label="Assign Maintenance Team"
                  placeholder={
                    teamOptions.length > 0 ? 'Choose a department team' : 'No teams available'
                  }
                  data={teamOptions}
                  value={selectedTeamId || null}
                  onChange={(value) => {
                    if (value !== null) {
                      const parsed = TeamIdSchema.safeParse(value);
                      if (parsed.success) {
                        onSelectedTeamChange(parsed.data);
                      }
                    }
                  }}
                  disabled={busy || teamOptions.length === 0}
                />
              </div>
              <AppButton
                variant="primary"
                status={assignStatus}
                workingLabel="Assigning..."
                onClick={onAssignTeam}
                leftSection={<AppIcon name="send" size={16} />}
              >
                Assign & Dispatch
              </AppButton>
            </div>
          ) : (
            <AppText size="sm" tone="muted">
              Your role does not permit assigning maintenance teams.
            </AppText>
          )
        ) : null}

        {ticket.status === 'In Progress' ? (
          <AppText size="sm" tone="muted">
            Assigned to{' '}
            <strong>
              {ticket.assigned_team_name ?? ticket.assigned_team_id ?? 'Maintenance Crew'}
            </strong>
            . Waiting for the field crew to upload proof and mark the task Completed.
          </AppText>
        ) : null}

        {ticket.status === 'Verifying' ? (
          canVerify ? (
            <div className={classes['actionRow']}>
              <AppButton
                variant="primary"
                status={confirmStatus}
                workingLabel="Confirming..."
                onClick={onOpenConfirmProofModal}
                leftSection={<AppIcon name="clipboardCheck" size={16} />}
              >
                Confirm Proof & Close
              </AppButton>
              <AppButton
                variant="danger"
                status={rejectStatus}
                workingLabel="Rejecting..."
                onClick={onOpenRejectModal}
                leftSection={<AppIcon name="xCircle" size={16} />}
              >
                Reject Proof & Reopen
              </AppButton>
            </div>
          ) : (
            <AppText size="sm" tone="muted">
              Your role does not permit verifying or rejecting maintenance proof.
            </AppText>
          )
        ) : null}

        {ticket.status === 'Done' ||
        ticket.status === 'Dismissed' ||
        ticket.status === 'Declined' ? (
          <AppText size="sm" tone="muted">
            This ticket is in a terminal state ({formatTicketStatus(ticket.status, 'en')}). No
            further transitions are permitted.
          </AppText>
        ) : null}
      </div>

      {canDismiss ? (
        <AppConfirmModal
          opened={dismissModalOpen}
          onClose={onCloseDismissModal}
          onConfirm={onDismissConfirm}
          title="Dismiss Complaint"
          description="Dismissing moves this ticket to a terminal Dismissed state. Confirm only if the complaint is invalid or a duplicate."
          confirmLabel="Confirm Dismiss"
          cancelLabel="Cancel"
          confirmTone="danger"
          loading={busy}
          errorMessage={dismissModalError}
        />
      ) : null}

      {canVerify ? (
        <>
          <AppConfirmModal
            opened={confirmProofModalOpen}
            onClose={onCloseConfirmProofModal}
            onConfirm={onConfirmProof}
            title="Confirm Proof & Close Ticket"
            description="Confirming moves this ticket from Verifying to Done. This is the formal closure step."
            confirmLabel="Confirm & Mark Done"
            cancelLabel="Cancel"
            confirmTone="primary"
            loading={busy}
            errorMessage={confirmProofModalError}
          />

          <AppConfirmModal
            opened={rejectModalOpen}
            onClose={onCloseRejectModal}
            onConfirm={onRejectProofConfirm}
            title="Reject Proof & Return to Crew"
            description="Provide a concise rejection note explaining what must be fixed or re-documented. The ticket will return to In Progress."
            confirmLabel="Reject Proof"
            cancelLabel="Cancel"
            confirmTone="danger"
            loading={busy}
            disabled={rejectionNote.trim().length < 3}
            errorMessage={rejectProofModalError}
          >
            <div className={classes['modalInputWrap']}>
              <AppTextarea
                label="Rejection Note"
                placeholder="e.g. Photo does not show the sealed pipe joint; re-upload clear daylight photo."
                required
                value={rejectionNote}
                onChange={(event) => onRejectionNoteChange(event.currentTarget.value)}
                {...(rejectionNoteError !== undefined ? { error: rejectionNoteError } : {})}
                disabled={busy}
              />
            </div>
          </AppConfirmModal>
        </>
      ) : null}
    </AppCard>
  );
}
