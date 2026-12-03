'use client';

import {
  adminPaths,
  type CategoryKey,
  formatDateTime,
  formatSeverity,
  formatStaffRole,
  formatTicketStatus,
  getDepartmentLabel,
  getGoogleMapsUrl,
  type MaintenanceTeam,
  type SeverityLevel,
  type TeamId,
  type TicketDetail,
  type UserProfile,
} from '@ccs/core';
import {
  AppBidiText,
  AppButton,
  AppCard,
  AppCopyButton,
  AppErrorBanner,
  AppIcon,
  AppOperatorCard,
  AppPageHeader,
  AppStatusPill,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { AdminShell } from '../../shared/AdminShell';
import { SEVERITY_TONE_MAP, STATUS_TONE_MAP } from '../../shared/ticketPresentation';
import { AiRecommendationsCardComponent } from './AiRecommendationsCardComponent';
import { TicketActionsComponent } from './TicketActionsComponent';
import { TicketAuditLogComponent } from './TicketAuditLogComponent';
import classes from './TicketDetail.module.css';
import { TicketMediaGalleryComponent } from './TicketMediaGalleryComponent';

export interface TicketDetailRenditionProps {
  readonly profile: UserProfile;
  readonly isOnline: boolean;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
  readonly ticket: TicketDetail | undefined;
  readonly teams: ReadonlyArray<MaintenanceTeam>;
  readonly signedUrls: Readonly<Record<string, string>>;
  readonly loading: boolean;
  readonly loadError: string | undefined;
  readonly onRetryLoad: () => void;
  readonly overrideCategory: CategoryKey | '';
  readonly overrideSeverity: SeverityLevel;
  readonly overrideNote: string;
  readonly overrideError: string | undefined;
  readonly savingOverride: boolean;
  readonly onOverrideCategoryChange: (category: CategoryKey) => void;
  readonly onOverrideSeverityChange: (severity: SeverityLevel) => void;
  readonly onOverrideNoteChange: (note: string) => void;
  readonly onSaveOverride: () => void;
  readonly selectedTeamId: TeamId | '';
  readonly onSelectedTeamChange: (teamId: TeamId) => void;
  readonly actionError: string | undefined;
  readonly actionBusy: boolean;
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

export function TicketDetailRendition({
  profile,
  isOnline,
  signingOut,
  onSignOut,
  ticket,
  teams,
  signedUrls,
  loading,
  loadError,
  onRetryLoad,
  overrideCategory,
  overrideSeverity,
  overrideNote,
  overrideError,
  savingOverride,
  onOverrideCategoryChange,
  onOverrideSeverityChange,
  onOverrideNoteChange,
  onSaveOverride,
  selectedTeamId,
  onSelectedTeamChange,
  actionError,
  actionBusy,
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
}: TicketDetailRenditionProps) {
  const citizenAttachments = ticket
    ? ticket.attachments.filter((item) => item.kind === 'citizen')
    : [];
  const proofAttachments = ticket ? ticket.attachments.filter((item) => item.kind === 'proof') : [];
  const operatorDisplayName = profile.full_name ?? profile.email ?? 'Department Reviewer';
  const latestHumanAudit = ticket
    ? [...ticket.audit_log]
        .reverse()
        .find((entry) => entry.actor_id !== 'system' && entry.to_status !== 'Received')
    : undefined;

  return (
    <AdminShell profile={profile} isOnline={isOnline} onSignOut={onSignOut} signingOut={signingOut}>
      <div className={classes['stack']}>
        <AppPageHeader
          title={ticket ? `Ticket ${ticket.ticket_id}` : 'Ticket Inspection'}
          subtitle={
            ticket
              ? `${getDepartmentLabel(ticket.department, 'en')} — Submitted ${formatDateTime(ticket.created_at, 'en')}`
              : 'Loading complaint dossier'
          }
          icon="fileText"
          breadcrumb={
            <Link href={adminPaths.queue()} className={classes['backLink']}>
              <AppIcon name="arrowLeft" size={14} />
              <span>Back to Department Queue</span>
            </Link>
          }
          actions={
            ticket ? (
              <div className={classes['headerMeta']}>
                <AppStatusPill tone={STATUS_TONE_MAP[ticket.status]}>
                  {formatTicketStatus(ticket.status, 'en')}
                </AppStatusPill>
                <AppStatusPill tone={SEVERITY_TONE_MAP[ticket.severity]}>
                  {formatSeverity(ticket.severity, 'en')}
                </AppStatusPill>
                <AppCopyButton
                  value={ticket.ticket_id}
                  copyLabel="Copy Ticket ID"
                  copiedLabel="Copied"
                  label="Copy ID"
                />
                <AppButton
                  variant="ghost"
                  size="sm"
                  onClick={onRetryLoad}
                  loading={loading}
                  leftSection={<AppIcon name="refresh" size={14} />}
                >
                  Refresh
                </AppButton>
              </div>
            ) : undefined
          }
        />

        {loadError !== undefined ? (
          <AppErrorBanner
            tone="danger"
            title="Could not load ticket details"
            message={loadError}
            retryLabel="Retry"
            onRetry={onRetryLoad}
            retrying={loading}
          />
        ) : null}

        {loading && ticket === undefined ? (
          <AppCard title="Loading Ticket Dossier" icon="clock">
            <AppText loading skeletonWidth="90%" />
          </AppCard>
        ) : null}

        {ticket !== undefined ? (
          <div className="ccs-split-8-4">
            <div className={classes['primaryColumn']}>
              <AppCard
                title="Citizen Complaint Details"
                subtitle="Original citizen-authored description, identity, and pinned location"
                icon="user"
              >
                <div className={classes['stack']}>
                  <div>
                    <span className={classes['metaLabel']}>Complaint Description</span>
                    <div className={classes['descriptionBox']}>
                      <AppBidiText block>{ticket.description}</AppBidiText>
                    </div>
                  </div>

                  <div className={classes['metaGrid']}>
                    <div className={classes['metaItem']}>
                      <span className={classes['metaLabel']}>Citizen Name</span>
                      <span className={classes['metaValue']}>
                        <AppBidiText>{ticket.citizen_name}</AppBidiText>
                      </span>
                    </div>

                    <div className={classes['metaItem']}>
                      <span className={classes['metaLabel']}>National ID (14-digit)</span>
                      <span className={`${classes['metaValue']} ${classes['monoValue']}`}>
                        {ticket.citizen_national_id}
                      </span>
                    </div>

                    <div className={classes['metaItem']}>
                      <span className={classes['metaLabel']}>Address / Landmark</span>
                      <span className={classes['metaValue']}>
                        {ticket.location.address_text ? (
                          <AppBidiText block>{ticket.location.address_text}</AppBidiText>
                        ) : (
                          'Not provided'
                        )}
                      </span>
                    </div>

                    <div className={classes['metaItem']}>
                      <span className={classes['metaLabel']}>Pinned Coordinates</span>
                      <span className={`${classes['metaValue']} ${classes['monoValue']}`}>
                        {ticket.location.lat.toFixed(6)}, {ticket.location.lon.toFixed(6)}
                      </span>
                      <a
                        href={getGoogleMapsUrl(ticket.location.lat, ticket.location.lon)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={classes['mapsLink']}
                      >
                        <AppIcon name="mapPin" size={14} />
                        <span>Open in Google Maps</span>
                        <AppIcon name="externalLink" size={13} />
                      </a>
                    </div>
                  </div>

                  {ticket.rejection_note !== undefined &&
                  ticket.rejection_note !== null &&
                  ticket.rejection_note.trim().length > 0 ? (
                    <AppErrorBanner
                      tone="warning"
                      title="Latest Proof Rejection Note"
                      message={<AppBidiText block>{ticket.rejection_note}</AppBidiText>}
                    />
                  ) : null}
                </div>
              </AppCard>

              <TicketActionsComponent
                ticket={ticket}
                teams={teams}
                selectedTeamId={selectedTeamId}
                onSelectedTeamChange={onSelectedTeamChange}
                actionError={actionError}
                busy={actionBusy}
                dismissModalOpen={dismissModalOpen}
                onOpenDismissModal={onOpenDismissModal}
                onCloseDismissModal={onCloseDismissModal}
                confirmProofModalOpen={confirmProofModalOpen}
                onOpenConfirmProofModal={onOpenConfirmProofModal}
                onCloseConfirmProofModal={onCloseConfirmProofModal}
                rejectModalOpen={rejectModalOpen}
                rejectionNote={rejectionNote}
                rejectionNoteError={rejectionNoteError}
                onOpenRejectModal={onOpenRejectModal}
                onCloseRejectModal={onCloseRejectModal}
                onRejectionNoteChange={onRejectionNoteChange}
                onApprove={onApprove}
                onDismissConfirm={onDismissConfirm}
                onAssignTeam={onAssignTeam}
                onConfirmProof={onConfirmProof}
                onRejectProofConfirm={onRejectProofConfirm}
              />

              <TicketMediaGalleryComponent
                title="Citizen Photos"
                subtitle="Evidence uploaded by the citizen from the portal"
                attachments={citizenAttachments}
                signedUrls={signedUrls}
                emptyMessage="No citizen photos were attached to this complaint."
              />

              <TicketMediaGalleryComponent
                title="Maintenance Proof & Completion Report"
                subtitle="Field evidence uploaded from the maintenance team workspace"
                attachments={proofAttachments}
                signedUrls={signedUrls}
                completionReport={ticket.completion_report}
                emptyMessage="No maintenance proof has been submitted yet."
              />
            </div>

            <div className={`ccs-sticky-rail ${classes['secondaryColumn']}`}>
              <AiRecommendationsCardComponent
                ticket={ticket}
                overrideCategory={overrideCategory}
                overrideSeverity={overrideSeverity}
                overrideNote={overrideNote}
                overrideError={overrideError}
                savingOverride={savingOverride}
                onCategoryChange={onOverrideCategoryChange}
                onSeverityChange={onOverrideSeverityChange}
                onNoteChange={onOverrideNoteChange}
                onSaveOverride={onSaveOverride}
              />

              <AppOperatorCard
                operatorName={operatorDisplayName}
                operatorRole={formatStaffRole(profile.role, 'en')}
                timestamp={formatDateTime(latestHumanAudit?.created_at ?? ticket.updated_at, 'en')}
                stampLabel={ticket.status === 'Pending' ? 'Officer Review' : 'Human-in-the-Loop'}
                rationale={
                  ticket.status === 'Pending'
                    ? ticket.needs_manual_review
                      ? 'Manual Review'
                      : 'Awaiting Decision'
                    : formatTicketStatus(ticket.status, 'en')
                }
                rationaleTone={
                  ticket.status === 'Pending' ? 'warning' : STATUS_TONE_MAP[ticket.status]
                }
              />

              <TicketAuditLogComponent entries={ticket.audit_log} />
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
