'use client';

import {
  type AppAbility,
  adminPaths,
  type CategoryKey,
  formatDateTime,
  formatSeverity,
  formatStaffRole,
  formatTicketStatus,
  getCategoryLabel,
  getDepartmentLabel,
  getGoogleMapsUrl,
  type InteractiveStatus,
  type MaintenanceTeam,
  type OperationalState,
  type SeverityLevel,
  type TeamId,
  type TicketDetail,
  type TicketId,
  TicketIdSchema,
  type TicketSummary,
  type UserProfile,
} from '@ccs/core';
import {
  AppBidiText,
  AppButton,
  AppCard,
  AppCopyButton,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppIcon,
  AppOperatorCard,
  AppPageHeader,
  AppSelect,
  AppStatusPill,
  AppSystemStateBanner,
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
  readonly ability: AppAbility;
  readonly profile: UserProfile;
  readonly isOnline: boolean;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
  readonly ticket: TicketDetail | undefined;
  readonly queueTickets: ReadonlyArray<TicketSummary>;
  readonly onSelectTicket: (ticketId: TicketId) => void;
  readonly teams: ReadonlyArray<MaintenanceTeam>;
  readonly signedUrls: Readonly<Record<string, string>>;
  readonly loading: boolean;
  readonly operationalState: OperationalState;
  readonly refreshStatus: InteractiveStatus;
  readonly loadError: string | undefined;
  readonly loadErrorDetails: AppDevErrorDetails | null;
  readonly onRetryLoad: () => void;
  readonly overrideCategory: CategoryKey | '';
  readonly overrideSeverity: SeverityLevel;
  readonly overrideNote: string;
  readonly overrideError: string | undefined;
  readonly overrideErrorDetails: AppDevErrorDetails | null;
  readonly overrideStatus: InteractiveStatus;
  readonly savingOverride: boolean;
  readonly onOverrideCategoryChange: (category: CategoryKey) => void;
  readonly onOverrideSeverityChange: (severity: SeverityLevel) => void;
  readonly onOverrideNoteChange: (note: string) => void;
  readonly onSaveOverride: () => void;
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
  ability,
  profile,
  isOnline,
  signingOut,
  onSignOut,
  ticket,
  queueTickets,
  onSelectTicket,
  teams,
  signedUrls,
  loading,
  operationalState,
  refreshStatus,
  loadError,
  loadErrorDetails,
  onRetryLoad,
  overrideCategory,
  overrideSeverity,
  overrideNote,
  overrideError,
  overrideErrorDetails,
  overrideStatus,
  savingOverride,
  onOverrideCategoryChange,
  onOverrideSeverityChange,
  onOverrideNoteChange,
  onSaveOverride,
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

  const canSwitchTickets = ability.can('read', 'DepartmentQueue');
  const switcherItems: ReadonlyArray<TicketSummary> =
    ticket !== undefined && !queueTickets.some((item) => item.ticket_id === ticket.ticket_id)
      ? [ticket, ...queueTickets]
      : queueTickets;
  const switcherOptions = switcherItems.map((item) => ({
    value: item.ticket_id,
    label: `#${item.ticket_id} — ${item.category ? getCategoryLabel(item.category, 'en') : 'Unclassified'} (${formatTicketStatus(item.status, 'en')})`,
  }));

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
            <div className={classes['breadcrumbBar']}>
              <Link href={adminPaths.queue()} className={classes['backLink']}>
                <AppIcon name="arrowLeft" size={14} />
                <span>Back to Department Queue</span>
              </Link>
              {canSwitchTickets && switcherOptions.length > 0 ? (
                <div className={classes['ticketSwitcher']}>
                  <AppSelect
                    aria-label="Switch ticket in department queue"
                    placeholder="Jump to ticket..."
                    searchable
                    data={switcherOptions}
                    value={ticket?.ticket_id ?? null}
                    onChange={(value) => {
                      if (value !== null && value !== ticket?.ticket_id) {
                        const parsed = TicketIdSchema.safeParse(value);
                        if (parsed.success) {
                          onSelectTicket(parsed.data);
                        }
                      }
                    }}
                  />
                </div>
              ) : null}
            </div>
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
                  status={refreshStatus}
                  workingLabel="Refreshing..."
                  onClick={onRetryLoad}
                  leftSection={<AppIcon name="refresh" size={14} />}
                >
                  Refresh
                </AppButton>
              </div>
            ) : undefined
          }
        />

        {operationalState !== 'idle' ? (
          <AppSystemStateBanner
            state={operationalState}
            title={
              operationalState === 'failure'
                ? loadError !== undefined
                  ? 'Could not load ticket details'
                  : 'Ticket operation failed'
                : operationalState === 'bootstrapping'
                  ? 'Loading ticket dossier'
                  : operationalState === 'working'
                    ? 'Applying ticket update'
                    : 'Refreshing ticket dossier'
            }
            message={
              operationalState === 'failure'
                ? (loadError ?? actionError ?? overrideError)
                : operationalState === 'bootstrapping'
                  ? 'Fetching complaint dossier, attachments, and audit history...'
                  : operationalState === 'working'
                    ? 'Submitting reviewer decision to backend API...'
                    : 'Syncing latest ticket state and audit log...'
            }
            retryLabel={
              operationalState === 'failure' && loadError !== undefined ? 'Retry' : undefined
            }
            onRetry={
              operationalState === 'failure' && loadError !== undefined ? onRetryLoad : undefined
            }
            retrying={loading}
          />
        ) : null}

        {loadError !== undefined ? <AppDevErrorDebugger error={loadErrorDetails} /> : null}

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
                ability={ability}
                ticket={ticket}
                teams={teams}
                selectedTeamId={selectedTeamId}
                onSelectedTeamChange={onSelectedTeamChange}
                actionError={actionError}
                actionErrorDetails={actionErrorDetails}
                dismissModalError={dismissModalError}
                confirmProofModalError={confirmProofModalError}
                rejectProofModalError={rejectProofModalError}
                approveStatus={approveStatus}
                dismissStatus={dismissStatus}
                assignStatus={assignStatus}
                confirmStatus={confirmStatus}
                rejectStatus={rejectStatus}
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
                ability={ability}
                ticket={ticket}
                overrideCategory={overrideCategory}
                overrideSeverity={overrideSeverity}
                overrideNote={overrideNote}
                overrideError={overrideError}
                overrideErrorDetails={overrideErrorDetails}
                overrideStatus={overrideStatus}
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
