'use client';

import {
  type AttachmentInput,
  formatDateTime,
  formatSeverity,
  formatTicketStatus,
  getCategoryLabel,
  getGoogleMapsUrl,
  type InteractiveStatus,
  type MaintenanceTask,
  type TicketId,
} from '@ccs/core';
import {
  AppBidiText,
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppFileDropzone,
  type AppFileRejection,
  type AppFileWithPath,
  AppIcon,
  AppStatusPill,
  AppText,
  AppTextarea,
} from '@ccs/ui/adaptive';
import { SEVERITY_TONE_MAP, STATUS_TONE_MAP } from '../../shared/ticketPresentation';
import classes from './MaintenanceTasks.module.css';

const MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_PROOF_FILES = 5;

export interface MaintenanceTaskCardComponentProps {
  readonly task: MaintenanceTask;
  readonly draftAttachments: ReadonlyArray<AttachmentInput>;
  readonly draftReport: string;
  readonly uploadError: string | undefined;
  readonly uploadErrorDetails?: AppDevErrorDetails | null | undefined;
  readonly submitError: string | undefined;
  readonly submitErrorDetails?: AppDevErrorDetails | null | undefined;
  readonly uploading: boolean;
  readonly submitting: boolean;
  readonly onDropFiles: (ticketId: TicketId, files: AppFileWithPath[]) => void;
  readonly onRejectFiles: (ticketId: TicketId, rejections: AppFileRejection[]) => void;
  readonly onRemoveAttachment: (ticketId: TicketId, objectKey: string) => void;
  readonly onReportChange: (ticketId: TicketId, report: string) => void;
  readonly onMarkCompleted: (ticketId: TicketId) => void;
}

export function MaintenanceTaskCardComponent({
  task,
  draftAttachments,
  draftReport,
  uploadError,
  uploadErrorDetails,
  submitError,
  submitErrorDetails,
  uploading,
  submitting,
  onDropFiles,
  onRejectFiles,
  onRemoveAttachment,
  onReportChange,
  onMarkCompleted,
}: MaintenanceTaskCardComponentProps) {
  const isInProgress = task.status === 'In Progress';
  const hasProofItem = draftAttachments.length > 0 || draftReport.trim().length > 0;

  const uploadStatus: InteractiveStatus = uploading
    ? 'working'
    : uploadError !== undefined
      ? 'failure'
      : submitting || draftAttachments.length >= MAX_PROOF_FILES
        ? 'disabled'
        : draftAttachments.length > 0
          ? 'success'
          : 'idle';

  const submitStatus: InteractiveStatus = submitting
    ? 'working'
    : submitError !== undefined
      ? 'failure'
      : uploading || !hasProofItem
        ? 'disabled'
        : 'idle';

  const activeErrorDetails = uploadErrorDetails ?? submitErrorDetails;

  return (
    <AppCard
      title={`Task #${task.ticket_id}`}
      subtitle={`${task.category ? getCategoryLabel(task.category, 'en') : 'Unclassified'} — Updated ${formatDateTime(task.updated_at, 'en')}`}
      icon="hardHat"
      actions={
        <div className={classes['metaBadges']}>
          <AppStatusPill tone={STATUS_TONE_MAP[task.status]}>
            {formatTicketStatus(task.status, 'en')}
          </AppStatusPill>
          <AppStatusPill tone={SEVERITY_TONE_MAP[task.severity]}>
            {formatSeverity(task.severity, 'en')}
          </AppStatusPill>
        </div>
      }
    >
      <div className={classes['dossierStack']}>
        {task.rejection_note !== undefined &&
        task.rejection_note !== null &&
        task.rejection_note.trim().length > 0 ? (
          <AppErrorBanner
            tone="warning"
            title="Reviewer Rejected Previous Proof — Rework Required"
            message={<AppBidiText block>{task.rejection_note}</AppBidiText>}
          />
        ) : null}

        <div>
          <span className={classes['metaLabel']}>Complaint Description</span>
          <div className={classes['descriptionBox']}>
            <AppBidiText block>{task.description}</AppBidiText>
          </div>
        </div>

        <div>
          <span className={classes['metaLabel']}>Location & Coordinates</span>
          {task.location.address_text ? (
            <AppBidiText block>{task.location.address_text}</AppBidiText>
          ) : (
            <AppText size="sm" tone="muted">
              No street or landmark text provided
            </AppText>
          )}
          <div className={classes['monoText']}>
            {task.location.lat.toFixed(6)}, {task.location.lon.toFixed(6)}
          </div>
          <a
            href={getGoogleMapsUrl(task.location.lat, task.location.lon)}
            target="_blank"
            rel="noopener noreferrer"
            className={classes['mapsLink']}
          >
            <AppIcon name="mapPin" size={14} />
            <span>Open in Google Maps</span>
            <AppIcon name="externalLink" size={13} />
          </a>
        </div>

        <div className={classes['proofPane']}>
          {isInProgress ? (
            <>
              <AppText size="sm" fw={600}>
                Upload Proof of Completion (Photo and/or Technical Report)
              </AppText>

              {uploadError !== undefined ? (
                <AppErrorBanner tone="danger" message={uploadError} />
              ) : null}
              {submitError !== undefined ? (
                <AppErrorBanner tone="danger" message={submitError} />
              ) : null}
              {uploadError !== undefined || submitError !== undefined ? (
                <AppDevErrorDebugger error={activeErrorDetails} />
              ) : null}

              <AppFileDropzone
                onDrop={(files) => onDropFiles(task.ticket_id, files)}
                onReject={(rejections) => onRejectFiles(task.ticket_id, rejections)}
                idleTitle="Drop repair proof photos here or click to browse"
                idleDescription="Uploads directly to Supabase proofs bucket (JPEG or PNG, max 5 MB, up to 5 photos)"
                acceptLabel="Release to upload proof photo"
                rejectLabel="Unsupported file type or size (> 5 MB)"
                maxSize={MAX_PROOF_SIZE_BYTES}
                maxFiles={MAX_PROOF_FILES}
                multiple
                status={uploadStatus}
              />

              {draftAttachments.length > 0 ? (
                <ul className={classes['uploadedList']}>
                  {draftAttachments.map((item) => (
                    <li key={item.object_key} className={classes['uploadedItem']}>
                      <span className={classes['uploadedMeta']}>
                        <AppIcon name="fileImage" size={14} />
                        <span>{item.object_key}</span>
                      </span>
                      <AppButton
                        variant="ghost"
                        size="xs"
                        disabled={submitting}
                        onClick={() => onRemoveAttachment(task.ticket_id, item.object_key)}
                        aria-label={`Remove ${item.object_key}`}
                      >
                        <AppIcon name="trash" size={14} />
                      </AppButton>
                    </li>
                  ))}
                </ul>
              ) : null}

              <AppTextarea
                label="Completion Report"
                placeholder="Write the field completion report (required if no photo is uploaded)..."
                value={draftReport}
                onChange={(event) => onReportChange(task.ticket_id, event.currentTarget.value)}
                disabled={submitting}
              />

              <AppButton
                variant="primary"
                fullWidth
                status={submitStatus}
                workingLabel="Submitting Proof..."
                onClick={() => onMarkCompleted(task.ticket_id)}
                leftSection={<AppIcon name="checkCircle" size={16} />}
              >
                Submit Proof of Completion (In Progress → Verifying)
              </AppButton>
            </>
          ) : (
            <div className={classes['dossierStack']}>
              <AppText size="sm" fw={600}>
                Submitted Proof Status
              </AppText>
              <AppText size="sm" tone="muted">
                This task is currently {formatTicketStatus(task.status, 'en')}. Proof cannot be
                edited unless a reviewer rejects it back to In Progress.
              </AppText>
              {task.completion_report ? (
                <div className={classes['descriptionBox']}>
                  <AppBidiText block>{task.completion_report}</AppBidiText>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </AppCard>
  );
}
