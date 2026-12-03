'use client';

import {
  type AttachmentInput,
  formatSeverity,
  formatTicketStatus,
  type MaintenanceTask,
  type TicketId,
  type UserProfile,
} from '@ccs/core';
import {
  AppBidiText,
  AppButton,
  AppCard,
  AppDataTable,
  type AppDataTableColumn,
  AppEmptyState,
  AppErrorBanner,
  type AppFileRejection,
  type AppFileWithPath,
  AppIcon,
  AppPageHeader,
  AppStatusPill,
  AppText,
} from '@ccs/ui/adaptive';
import { useMemo } from 'react';
import { AdminShell } from '../../shared/AdminShell';
import { SEVERITY_TONE_MAP, STATUS_TONE_MAP } from '../../shared/ticketPresentation';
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
  readonly selectedTask: MaintenanceTask | undefined;
  readonly onSelectTask: (ticketId: TicketId) => void;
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
  selectedTask,
  onSelectTask,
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
  const activeCount = tasks.filter(
    (task) => task.status === 'In Progress' || task.status === 'Verifying',
  ).length;
  const maintenanceCount = loading ? undefined : activeCount;

  const columns: ReadonlyArray<AppDataTableColumn<MaintenanceTask>> = useMemo(
    () => [
      {
        key: 'ticket_id',
        header: 'No.',
        tabularNums: true,
        render: (task) => <span className={classes['ticketIdText']}>{task.ticket_id}</span>,
      },
      {
        key: 'issue_location',
        header: 'Issue & Location',
        render: (task) => (
          <div className={classes['issueCell']}>
            <span className={classes['issueDescription']}>
              <AppBidiText>{task.description}</AppBidiText>
            </span>
            {task.location.address_text ? (
              <AppBidiText block className={classes['issueAddress']}>
                {task.location.address_text}
              </AppBidiText>
            ) : (
              <span className={classes['issueAddress']}>No landmark provided</span>
            )}
          </div>
        ),
      },
      {
        key: 'severity',
        header: 'Severity',
        render: (task) => (
          <AppStatusPill tone={SEVERITY_TONE_MAP[task.severity]}>
            {formatSeverity(task.severity, 'en')}
          </AppStatusPill>
        ),
      },
      {
        key: 'status',
        header: 'Status',
        render: (task) => (
          <AppStatusPill tone={STATUS_TONE_MAP[task.status]}>
            {formatTicketStatus(task.status, 'en')}
          </AppStatusPill>
        ),
      },
      {
        key: 'select',
        header: 'Select',
        align: 'end',
        render: (task) => {
          const isSelected = selectedTask?.ticket_id === task.ticket_id;
          return (
            <AppButton
              variant={isSelected ? 'primary' : 'secondary'}
              size="xs"
              onClick={(event) => {
                event.stopPropagation();
                onSelectTask(task.ticket_id);
              }}
            >
              {isSelected ? 'Selected' : 'Open'}
            </AppButton>
          );
        },
      },
    ],
    [selectedTask?.ticket_id, onSelectTask],
  );

  const selectedDraft = selectedTask ? drafts[selectedTask.ticket_id] : undefined;

  return (
    <AdminShell
      profile={profile}
      isOnline={isOnline}
      onSignOut={onSignOut}
      signingOut={signingOut}
      maintenanceCount={maintenanceCount}
    >
      <div className={classes['stack']}>
        <AppPageHeader
          title="Maintenance Crew Tasks"
          subtitle="Field assignments scoped to your maintenance team. Upload proof photos or a completion report before submitting for administrative verification."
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
          <div className="ccs-split-7-5">
            <div className={classes['tablePane']}>
              <AppCard
                title="Tasks Assigned to the Crew"
                icon="clipboardList"
                actions={
                  <AppText size="xs" tone="muted" tabularNums>
                    {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
                  </AppText>
                }
              >
                <AppDataTable
                  columns={columns}
                  rows={tasks}
                  getRowKey={(task) => task.ticket_id}
                  onRowClick={(task) => onSelectTask(task.ticket_id)}
                  loading={loading}
                  minWidth={560}
                  stickyHeader
                  maxBlockSize
                />
              </AppCard>
            </div>

            <div className={`ccs-sticky-rail ${classes['railPane']}`}>
              {selectedTask !== undefined ? (
                <MaintenanceTaskCardComponent
                  task={selectedTask}
                  draftAttachments={selectedDraft?.attachments ?? []}
                  draftReport={selectedDraft?.report ?? ''}
                  uploadError={selectedDraft?.uploadError}
                  submitError={selectedDraft?.submitError}
                  uploading={activeUploadTicketId === selectedTask.ticket_id}
                  submitting={activeSubmitTicketId === selectedTask.ticket_id}
                  onDropFiles={onDropFiles}
                  onRejectFiles={onRejectFiles}
                  onRemoveAttachment={onRemoveAttachment}
                  onReportChange={onReportChange}
                  onMarkCompleted={onMarkCompleted}
                />
              ) : (
                <AppEmptyState
                  icon="inbox"
                  title="Select a task"
                  description="Select an assigned task from the list to view details and upload proof of completion."
                />
              )}
            </div>
          </div>
        ) : null}
      </div>
    </AdminShell>
  );
}
