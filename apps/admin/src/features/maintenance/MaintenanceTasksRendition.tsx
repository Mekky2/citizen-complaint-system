'use client';

import type { AttachmentInput, MaintenanceTask, TicketId, UserProfile } from '@ccs/core';
import {
  AppButton,
  AppEmptyState,
  AppErrorBanner,
  type AppFileRejection,
  type AppFileWithPath,
  AppIcon,
  AppPageHeader,
  AppText,
} from '@ccs/ui/adaptive';
import { AdminShell } from '../../shared/AdminShell';
import { MaintenanceTaskCardComponent } from './MaintenanceTaskCardComponent';
import classes from './MaintenanceTasks.module.css';

export interface TaskDraftState {
  readonly attachments: ReadonlyArray<AttachmentInput>;
  readonly report: string;
  readonly uploadError?: string | undefined;
  readonly submitError?: string | undefined;
}

export interface MaintenanceTasksRenditionProps {
  readonly profile: UserProfile;
  readonly isOnline: boolean;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
  readonly tasks: ReadonlyArray<MaintenanceTask>;
  readonly loading: boolean;
  readonly loadError: string | undefined;
  readonly onRefresh: () => void;
  readonly drafts: Readonly<Record<string, TaskDraftState>>;
  readonly activeUploadTicketId: TicketId | null;
  readonly activeSubmitTicketId: TicketId | null;
  readonly onDropFiles: (ticketId: TicketId, files: AppFileWithPath[]) => void;
  readonly onRejectFiles: (ticketId: TicketId, rejections: AppFileRejection[]) => void;
  readonly onRemoveAttachment: (ticketId: TicketId, objectKey: string) => void;
  readonly onReportChange: (ticketId: TicketId, report: string) => void;
  readonly onMarkCompleted: (ticketId: TicketId) => void;
}

export function MaintenanceTasksRendition({
  profile,
  isOnline,
  signingOut,
  onSignOut,
  tasks,
  loading,
  loadError,
  onRefresh,
  drafts,
  activeUploadTicketId,
  activeSubmitTicketId,
  onDropFiles,
  onRejectFiles,
  onRemoveAttachment,
  onReportChange,
  onMarkCompleted,
}: MaintenanceTasksRenditionProps) {
  return (
    <AdminShell profile={profile} isOnline={isOnline} onSignOut={onSignOut} signingOut={signingOut}>
      <div className={classes['stack']}>
        <AppPageHeader
          title="Maintenance Tasks"
          subtitle="Field assignments scoped to your maintenance team. Upload proof photos or a completion report before marking completed."
          icon="wrench"
          actions={
            <AppButton
              variant="secondary"
              loading={loading}
              onClick={onRefresh}
              leftSection={<AppIcon name="refresh" size={16} />}
            >
              Refresh Tasks
            </AppButton>
          }
        />

        {loadError !== undefined ? (
          <AppErrorBanner
            tone="danger"
            title="Failed to load maintenance tasks"
            message={loadError}
            retryLabel="Retry"
            onRetry={onRefresh}
            retrying={loading}
          />
        ) : null}

        {loading && tasks.length === 0 ? <AppText loading skeletonWidth="75%" /> : null}

        {!loading && loadError === undefined && tasks.length === 0 ? (
          <AppEmptyState
            icon="inbox"
            title="No assigned tasks"
            description="No field tasks are currently assigned to your maintenance team."
            action={
              <AppButton variant="secondary" onClick={onRefresh}>
                Check Again
              </AppButton>
            }
          />
        ) : null}

        {tasks.length > 0 ? (
          <div className={classes['taskList']}>
            {tasks.map((task) => {
              const draft = drafts[task.ticket_id];
              return (
                <MaintenanceTaskCardComponent
                  key={task.ticket_id}
                  task={task}
                  draftAttachments={draft?.attachments ?? []}
                  draftReport={draft?.report ?? ''}
                  uploadError={draft?.uploadError}
                  submitError={draft?.submitError}
                  uploading={activeUploadTicketId === task.ticket_id}
                  submitting={activeSubmitTicketId === task.ticket_id}
                  onDropFiles={onDropFiles}
                  onRejectFiles={onRejectFiles}
                  onRemoveAttachment={onRemoveAttachment}
                  onReportChange={onReportChange}
                  onMarkCompleted={onMarkCompleted}
                />
              );
            })}
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
