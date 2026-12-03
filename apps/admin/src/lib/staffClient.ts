import {
  type AccessToken,
  ApiClient,
  type AppError,
  type AssignTeamPayload,
  type AttachmentInput,
  AttachmentInputSchema,
  type AttachmentRecord,
  type CompleteTaskPayload,
  createBrowserSupabaseClient,
  decodeWithZod,
  FetchApiClientLive,
  type MaintenanceTask,
  MaintenanceTaskSchema,
  type MaintenanceTeam,
  MaintenanceTeamSchema,
  NetworkError,
  type OverrideTriagePayload,
  type QueueStats,
  QueueStatsSchema,
  type RejectProofPayload,
  type SeverityLevel,
  StoragePathSchema,
  type TicketDetail,
  TicketDetailSchema,
  type TicketId,
  type TicketSummary,
  TicketSummarySchema,
  UnauthorizedError,
  type UserProfile,
  UserProfileSchema,
  ValidationError,
  type VisibleQueueStatus,
} from '@ccs/core';
import { Effect } from 'effect';
import { z } from 'zod';

const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_PROOF_MIME_TYPES = new Set<string>(['image/jpeg', 'image/png']);

export type StaffSupabaseClient = ReturnType<typeof createBrowserSupabaseClient>;

let browserSupabaseClient: StaffSupabaseClient | null = null;

/**
 * Lazy singleton Supabase browser client using `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
 * (`sb_publishable_...`), never initialized at module evaluation time so SSR/build
 * stays independent of runtime env vars.
 */
export function getStaffSupabaseClient(): StaffSupabaseClient {
  if (browserSupabaseClient === null) {
    browserSupabaseClient = createBrowserSupabaseClient();
  }
  return browserSupabaseClient;
}

export function runStaffApi<A>(
  effect: Effect.Effect<A, AppError, ApiClient>,
): Effect.Effect<A, AppError, never> {
  return effect.pipe(Effect.provide(FetchApiClientLive));
}

export function signInStaffEffect(
  email: string,
  password: string,
): Effect.Effect<void, AppError, never> {
  return Effect.tryPromise({
    try: async () => {
      const supabase = getStaffSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        throw error;
      }
    },
    catch: (cause) =>
      new UnauthorizedError({
        message: cause instanceof Error ? cause.message : 'Invalid email or password',
      }),
  });
}

export function signOutStaffEffect(): Effect.Effect<void, AppError, never> {
  return Effect.tryPromise({
    try: async () => {
      const supabase = getStaffSupabaseClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        throw error;
      }
    },
    catch: (cause) =>
      new NetworkError({
        message: cause instanceof Error ? cause.message : 'Failed to sign out',
        cause,
      }),
  });
}

export function fetchStaffProfileEffect(
  accessToken: AccessToken,
): Effect.Effect<UserProfile, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: '/staff/me',
        method: 'GET',
        accessToken,
        schema: UserProfileSchema,
      });
    }),
  );
}

export interface QueueFilterParams {
  readonly status?: VisibleQueueStatus | 'ALL' | undefined;
  readonly severity?: SeverityLevel | 'ALL' | undefined;
}

function buildQueueQueryString(filters: QueueFilterParams): string {
  const params = new URLSearchParams();
  if (filters.status !== undefined && filters.status !== 'ALL') {
    params.set('status', filters.status);
  }
  if (filters.severity !== undefined && filters.severity !== 'ALL') {
    params.set('severity', filters.severity);
  }
  const encoded = params.toString();
  return encoded.length > 0 ? `?${encoded}` : '';
}

const TicketSummaryListSchema = z.array(TicketSummarySchema);
const MaintenanceTeamListSchema = z.array(MaintenanceTeamSchema);
const MaintenanceTaskListSchema = z.array(MaintenanceTaskSchema);

export function fetchQueueStatsEffect(
  accessToken: AccessToken,
): Effect.Effect<QueueStats, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: '/staff/tickets/stats',
        method: 'GET',
        accessToken,
        schema: QueueStatsSchema,
      });
    }),
  );
}

export function fetchQueueTicketsEffect(
  accessToken: AccessToken,
  filters: QueueFilterParams,
  signal?: AbortSignal,
): Effect.Effect<ReadonlyArray<TicketSummary>, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      const query = buildQueueQueryString(filters);
      return yield* client.request({
        path: `/staff/tickets${query}`,
        method: 'GET',
        accessToken,
        signal,
        schema: TicketSummaryListSchema,
      });
    }),
  );
}

export function fetchTicketDetailEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
): Effect.Effect<TicketDetail, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/tickets/${ticketId}`,
        method: 'GET',
        accessToken,
        schema: TicketDetailSchema,
      });
    }),
  );
}

export function fetchDepartmentTeamsEffect(
  accessToken: AccessToken,
): Effect.Effect<ReadonlyArray<MaintenanceTeam>, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: '/staff/teams',
        method: 'GET',
        accessToken,
        schema: MaintenanceTeamListSchema,
      });
    }),
  );
}

export function overrideTriageEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  payload: OverrideTriagePayload,
  signal?: AbortSignal,
): Effect.Effect<TicketDetail, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/tickets/${ticketId}/triage`,
        method: 'PATCH',
        accessToken,
        body: payload,
        signal,
        schema: TicketDetailSchema,
      });
    }),
  );
}

export function approveTicketEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  signal?: AbortSignal,
): Effect.Effect<TicketDetail, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/tickets/${ticketId}/approve`,
        method: 'POST',
        accessToken,
        signal,
        schema: TicketDetailSchema,
      });
    }),
  );
}

export function dismissTicketEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  signal?: AbortSignal,
): Effect.Effect<TicketDetail, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/tickets/${ticketId}/dismiss`,
        method: 'POST',
        accessToken,
        signal,
        schema: TicketDetailSchema,
      });
    }),
  );
}

export function assignTeamEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  payload: AssignTeamPayload,
  signal?: AbortSignal,
): Effect.Effect<TicketDetail, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/tickets/${ticketId}/assign`,
        method: 'POST',
        accessToken,
        body: payload,
        signal,
        schema: TicketDetailSchema,
      });
    }),
  );
}

export function confirmProofEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  signal?: AbortSignal,
): Effect.Effect<TicketDetail, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/tickets/${ticketId}/verify/confirm`,
        method: 'POST',
        accessToken,
        signal,
        schema: TicketDetailSchema,
      });
    }),
  );
}

export function rejectProofEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  payload: RejectProofPayload,
  signal?: AbortSignal,
): Effect.Effect<TicketDetail, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/tickets/${ticketId}/verify/reject`,
        method: 'POST',
        accessToken,
        body: payload,
        signal,
        schema: TicketDetailSchema,
      });
    }),
  );
}

export function fetchMaintenanceTasksEffect(
  accessToken: AccessToken,
): Effect.Effect<ReadonlyArray<MaintenanceTask>, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: '/staff/maintenance/tasks',
        method: 'GET',
        accessToken,
        schema: MaintenanceTaskListSchema,
      });
    }),
  );
}

export function completeMaintenanceTaskEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  payload: CompleteTaskPayload,
  signal?: AbortSignal,
): Effect.Effect<MaintenanceTask, AppError, never> {
  return runStaffApi(
    Effect.gen(function* () {
      const client = yield* ApiClient;
      return yield* client.request({
        path: `/staff/maintenance/tasks/${ticketId}/complete`,
        method: 'POST',
        accessToken,
        body: payload,
        signal,
        schema: MaintenanceTaskSchema,
      });
    }),
  );
}

/**
 * Direct browser upload to Supabase Local Storage `proofs` bucket
 * (`docs/tech/data-platform.md`).
 */
export function uploadProofPhotoEffect(
  file: File,
): Effect.Effect<AttachmentInput, AppError, never> {
  return Effect.gen(function* () {
    if (!ALLOWED_PROOF_MIME_TYPES.has(file.type)) {
      return yield* Effect.fail(
        new ValidationError({
          message: 'Only JPEG and PNG proof images are supported.',
        }),
      );
    }
    if (file.size <= 0 || file.size > MAX_PROOF_FILE_BYTES) {
      return yield* Effect.fail(
        new ValidationError({
          message: 'Proof image must be larger than 0 bytes and at most 5 MB.',
        }),
      );
    }

    const extension = file.type === 'image/png' ? 'png' : 'jpg';
    const objectName = `${crypto.randomUUID()}.${extension}`;
    const fullObjectKey = yield* decodeWithZod(
      StoragePathSchema,
      `proofs/${objectName}`,
      'proofs object key',
    );

    yield* Effect.tryPromise({
      try: async () => {
        const supabase = getStaffSupabaseClient();
        const { error } = await supabase.storage.from('proofs').upload(objectName, file, {
          contentType: file.type,
          upsert: false,
        });
        if (error) {
          throw error;
        }
      },
      catch: (cause) =>
        new NetworkError({
          message: cause instanceof Error ? cause.message : 'Failed to upload proof photo',
          cause,
        }),
    });

    return yield* decodeWithZod(
      AttachmentInputSchema,
      {
        object_key: fullObjectKey,
        mime_type: file.type,
        bytes: file.size,
      },
      'AttachmentInput',
    );
  });
}

function splitBucketAndPath(objectKey: string): { bucket: string; objectPath: string } | null {
  const slashIndex = objectKey.indexOf('/');
  if (slashIndex <= 0 || slashIndex >= objectKey.length - 1) {
    return null;
  }
  return {
    bucket: objectKey.slice(0, slashIndex),
    objectPath: objectKey.slice(slashIndex + 1),
  };
}

/**
 * Resolves short-lived signed read URLs from private `complaints` and `proofs`
 * Supabase Local Storage buckets for authenticated staff inspection.
 */
export function resolveAttachmentUrlsEffect(
  attachments: ReadonlyArray<AttachmentRecord>,
): Effect.Effect<Readonly<Record<string, string>>, AppError, never> {
  return Effect.tryPromise({
    try: async () => {
      if (attachments.length === 0) {
        return {};
      }
      const supabase = getStaffSupabaseClient();
      const resolved: Record<string, string> = {};

      await Promise.all(
        attachments.map(async (item) => {
          const parsed = splitBucketAndPath(item.object_key);
          if (!parsed) {
            return;
          }
          const { data, error } = await supabase.storage
            .from(parsed.bucket)
            .createSignedUrl(parsed.objectPath, 3600);
          if (!error && data?.signedUrl) {
            resolved[item.object_key] = data.signedUrl;
          }
        }),
      );

      return resolved;
    },
    catch: (cause) =>
      new NetworkError({
        message: cause instanceof Error ? cause.message : 'Failed to resolve attachment URLs',
        cause,
      }),
  });
}
