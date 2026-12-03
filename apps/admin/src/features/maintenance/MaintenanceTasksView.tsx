'use client';

import { type AttachmentInput, adminPaths, CompleteTaskSchema, type TicketId } from '@ccs/core';
import { useAsyncState, useMutationState, useNetworkCondition } from '@ccs/core/react';
import type { AppFileRejection, AppFileWithPath } from '@ccs/ui/adaptive';
import { Effect } from 'effect';
import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import {
  completeMaintenanceTaskEffect,
  fetchMaintenanceTasksEffect,
  signOutStaffEffect,
  uploadProofPhotoEffect,
} from '../../lib/staffClient';
import { useStaffSessionCondition } from '../../lib/staffSession';
import { StaffGateRendition } from '../../shared/StaffGateRendition';
import {
  extractCauseErrorMessage,
  formatAppErrorMessage,
  SEVERITY_SORT_ORDER,
} from '../../shared/ticketPresentation';
import { MaintenanceTasksRendition, type TaskDraftState } from './MaintenanceTasksRendition';

const MAX_PROOF_FILES = 5;

function getOrEmptyDraft(
  drafts: Readonly<Record<string, TaskDraftState>>,
  ticketId: TicketId,
): TaskDraftState {
  return drafts[ticketId] ?? { attachments: [], report: '' };
}

export function MaintenanceTasksView() {
  const router = useRouter();
  const session = useStaffSessionCondition();
  const network = useNetworkCondition();

  const isMaintenanceSession =
    session.status === 'authenticated' && session.profile.role === 'maintenance';
  const accessToken = session.status === 'authenticated' ? session.accessToken : undefined;

  const tasksState = useAsyncState(
    () => {
      if (accessToken === undefined) {
        throw new Error('Missing staff access token');
      }
      return fetchMaintenanceTasksEffect(accessToken);
    },
    [accessToken],
    { enabled: isMaintenanceSession && accessToken !== undefined },
  );

  const [drafts, setDrafts] = useState<Readonly<Record<string, TaskDraftState>>>({});
  const [selectedTicketId, setSelectedTicketId] = useState<TicketId | null>(null);
  const [activeUploadTicketId, setActiveUploadTicketId] = useState<TicketId | null>(null);
  const [activeSubmitTicketId, setActiveSubmitTicketId] = useState<TicketId | null>(null);

  const sortedTasks = useMemo(
    () =>
      [...(tasksState.data ?? [])].sort((a, b) => {
        const rankDiff = SEVERITY_SORT_ORDER[a.severity] - SEVERITY_SORT_ORDER[b.severity];
        if (rankDiff !== 0) {
          return rankDiff;
        }
        return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
      }),
    [tasksState.data],
  );

  const selectedTask = useMemo(
    () => sortedTasks.find((task) => task.ticket_id === selectedTicketId) ?? sortedTasks[0],
    [sortedTasks, selectedTicketId],
  );

  const signOutMutation = useMutationState(() => signOutStaffEffect());

  const uploadMutation = useMutationState(
    (input: { readonly ticketId: TicketId; readonly files: ReadonlyArray<File> }) =>
      Effect.forEach(input.files, (file) => uploadProofPhotoEffect(file), { concurrency: 2 }),
  );

  const completeMutation = useMutationState(
    (
      input: {
        readonly ticketId: TicketId;
        readonly completion_report?: string | undefined;
        readonly attachments: AttachmentInput[];
      },
      signal,
    ) => {
      if (accessToken === undefined) {
        return Effect.fail(new Error('Missing staff access token'));
      }
      return completeMaintenanceTaskEffect(
        accessToken,
        input.ticketId,
        {
          completion_report: input.completion_report,
          attachments: input.attachments,
        },
        signal,
      );
    },
  );

  const handleSignOut = useCallback(() => {
    void signOutMutation.execute(undefined).then(() => {
      router.replace(adminPaths.login());
    });
  }, [signOutMutation, router]);

  const handleDropFiles = useCallback(
    (ticketId: TicketId, files: AppFileWithPath[]) => {
      const current = getOrEmptyDraft(drafts, ticketId);
      const remainingSlots = Math.max(0, MAX_PROOF_FILES - current.attachments.length);
      const acceptedFiles = files.slice(0, remainingSlots);
      if (acceptedFiles.length === 0) {
        setDrafts((prev) => ({
          ...prev,
          [ticketId]: {
            ...getOrEmptyDraft(prev, ticketId),
            uploadError: 'Maximum of 5 proof photos allowed per submission.',
          },
        }));
        return;
      }

      setDrafts((prev) => ({
        ...prev,
        [ticketId]: {
          ...getOrEmptyDraft(prev, ticketId),
          uploadError: undefined,
        },
      }));
      setActiveUploadTicketId(ticketId);

      void uploadMutation.execute({ ticketId, files: acceptedFiles }).then((exit) => {
        setActiveUploadTicketId(null);
        if (!exit) {
          return;
        }
        if (exit._tag === 'Success') {
          const uploaded = exit.value;
          setDrafts((prev) => {
            const existing = getOrEmptyDraft(prev, ticketId);
            return {
              ...prev,
              [ticketId]: {
                ...existing,
                attachments: [...existing.attachments, ...uploaded],
                uploadError: undefined,
                submitError: undefined,
              },
            };
          });
        } else {
          const message = extractCauseErrorMessage(exit.cause, 'Proof upload failed.');
          setDrafts((prev) => ({
            ...prev,
            [ticketId]: {
              ...getOrEmptyDraft(prev, ticketId),
              uploadError: message,
            },
          }));
        }
      });
    },
    [drafts, uploadMutation],
  );

  const handleRejectFiles = useCallback((ticketId: TicketId, rejections: AppFileRejection[]) => {
    const firstMessage =
      rejections[0]?.errors[0]?.message ??
      'File rejected. Only JPEG/PNG images up to 5 MB are allowed.';
    setDrafts((prev) => ({
      ...prev,
      [ticketId]: {
        ...getOrEmptyDraft(prev, ticketId),
        uploadError: firstMessage,
      },
    }));
  }, []);

  const handleRemoveAttachment = useCallback((ticketId: TicketId, objectKey: string) => {
    setDrafts((prev) => {
      const existing = getOrEmptyDraft(prev, ticketId);
      return {
        ...prev,
        [ticketId]: {
          ...existing,
          attachments: existing.attachments.filter((item) => item.object_key !== objectKey),
        },
      };
    });
  }, []);

  const handleReportChange = useCallback((ticketId: TicketId, report: string) => {
    setDrafts((prev) => ({
      ...prev,
      [ticketId]: {
        ...getOrEmptyDraft(prev, ticketId),
        report,
        submitError: undefined,
      },
    }));
  }, []);

  const handleMarkCompleted = useCallback(
    (ticketId: TicketId) => {
      const current = getOrEmptyDraft(drafts, ticketId);
      const parsed = CompleteTaskSchema.safeParse({
        completion_report: current.report.trim().length > 0 ? current.report : undefined,
        attachments: [...current.attachments],
      });
      if (!parsed.success) {
        const message =
          parsed.error.issues[0]?.message ??
          'Provide at least one proof photo or a completion report.';
        setDrafts((prev) => ({
          ...prev,
          [ticketId]: {
            ...getOrEmptyDraft(prev, ticketId),
            submitError: message,
          },
        }));
        return;
      }

      setActiveSubmitTicketId(ticketId);
      setDrafts((prev) => ({
        ...prev,
        [ticketId]: {
          ...getOrEmptyDraft(prev, ticketId),
          submitError: undefined,
        },
      }));

      void completeMutation
        .execute({
          ticketId,
          completion_report: parsed.data.completion_report,
          attachments: parsed.data.attachments,
        })
        .then((exit) => {
          setActiveSubmitTicketId(null);
          if (!exit) {
            return;
          }
          if (exit._tag === 'Success') {
            setDrafts((prev) => {
              const next = { ...prev };
              delete next[ticketId];
              return next;
            });
            tasksState.refresh();
          } else {
            const message = extractCauseErrorMessage(exit.cause, 'Failed to mark task completed.');
            setDrafts((prev) => ({
              ...prev,
              [ticketId]: {
                ...getOrEmptyDraft(prev, ticketId),
                submitError: message,
              },
            }));
          }
        });
    },
    [drafts, completeMutation, tasksState],
  );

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
  if (session.profile.role !== 'maintenance') {
    return (
      <StaffGateRendition
        mode="forbidden"
        message="Maintenance Tasks is scoped to Maintenance Crew accounts assigned to a field team."
        fallbackHref={adminPaths.queue()}
        fallbackLabel="Return to Department Queue"
      />
    );
  }

  return (
    <MaintenanceTasksRendition
      profile={session.profile}
      isOnline={network.isOnline}
      signingOut={signOutMutation.isLoading}
      onSignOut={handleSignOut}
      tasks={sortedTasks}
      selectedTask={selectedTask}
      onSelectTask={setSelectedTicketId}
      loading={tasksState.isLoading}
      loadError={
        tasksState.isError && tasksState.error !== undefined
          ? formatAppErrorMessage(tasksState.error)
          : undefined
      }
      onRefresh={tasksState.refresh}
      drafts={drafts}
      activeUploadTicketId={activeUploadTicketId}
      activeSubmitTicketId={activeSubmitTicketId}
      onDropFiles={handleDropFiles}
      onRejectFiles={handleRejectFiles}
      onRemoveAttachment={handleRemoveAttachment}
      onReportChange={handleReportChange}
      onMarkCompleted={handleMarkCompleted}
    />
  );
}
