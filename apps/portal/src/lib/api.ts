import {
  ApiClient,
  createBrowserSupabaseClient,
  decodeWithZod,
  FetchApiClientLive,
} from '@ccs/core/effects';
import { type AppError, NetworkError, ValidationError } from '@ccs/core/errors';
import { API_ENDPOINTS, buildApiUrl, STORAGE_BUCKETS } from '@ccs/core/routing';
import {
  type AttachmentInput,
  AttachmentInputSchema,
  type CitizenLoginInput,
  CitizenLoginSchema,
  type CitizenRegisterInput,
  CitizenRegisterSchema,
  type ComplaintResponse,
  ComplaintResponseSchema,
  type CreateComplaintInput,
  CreateComplaintSchema,
  type DepartmentOption,
  type TicketDetail,
  TicketDetailSchema,
  type TicketSummary,
  type TrackingResponse,
  TrackingResponseSchema,
} from '@ccs/core/schemas';
import type { AccessToken, AttachmentMimeType, TicketId, TicketStatus } from '@ccs/core/types';
import { Effect } from 'effect';
import {
  type CitizenAuthToken,
  CitizenAuthTokenSchema,
  type CitizenProfile,
  CitizenProfileSchema,
  CitizenTicketListSchema,
  DepartmentListSchema,
} from './schemas';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_ATTACHMENTS = 5;

function resolveAttachmentMimeType(file: File): AttachmentMimeType | null {
  if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
    return 'image/jpeg';
  }
  if (file.type === 'image/png') {
    return 'image/png';
  }
  return null;
}

function generateObjectKey(mimeType: AttachmentMimeType): string {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  return `${STORAGE_BUCKETS.complaints}/${id}.${ext}`;
}

/**
 * Uploads 0–5 JPEG/PNG attachments directly to Supabase Local Storage (`complaints` bucket)
 * and returns validated `AttachmentInput` descriptors for `POST /complaints`.
 */
export function uploadComplaintAttachmentsEffect(
  files: readonly File[],
): Effect.Effect<readonly AttachmentInput[], AppError> {
  if (files.length === 0) {
    return Effect.succeed([]);
  }
  if (files.length > MAX_ATTACHMENTS) {
    return Effect.fail(
      new ValidationError({
        message: `Maximum ${MAX_ATTACHMENTS} attachments allowed`,
        status: 422,
      }),
    );
  }

  return Effect.gen(function* () {
    const supabase = yield* Effect.try({
      try: () => createBrowserSupabaseClient(),
      catch: (cause) =>
        new NetworkError({
          message: cause instanceof Error ? cause.message : 'Storage client initialization failed',
          cause,
        }),
    });

    const uploaded: AttachmentInput[] = [];

    for (const file of files) {
      const mimeType = resolveAttachmentMimeType(file);
      if (!mimeType) {
        return yield* Effect.fail(
          new ValidationError({
            message: 'Only JPEG and PNG images are accepted',
            status: 422,
          }),
        );
      }
      if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
        return yield* Effect.fail(
          new ValidationError({
            message: 'Each image must be between 1 byte and 5 MB',
            status: 422,
          }),
        );
      }

      const objectKey = generateObjectKey(mimeType);
      const bucketPrefix = `${STORAGE_BUCKETS.complaints}/`;
      const storageObjectName = objectKey.startsWith(bucketPrefix)
        ? objectKey.slice(bucketPrefix.length)
        : objectKey;

      const uploadResult = yield* Effect.tryPromise({
        try: () =>
          supabase.storage.from(STORAGE_BUCKETS.complaints).upload(storageObjectName, file, {
            contentType: mimeType,
            upsert: false,
          }),
        catch: (cause) =>
          new NetworkError({
            message: cause instanceof Error ? cause.message : 'Photo upload failed',
            cause,
          }),
      });

      if (uploadResult.error) {
        return yield* Effect.fail(
          new NetworkError({
            message: uploadResult.error.message,
            cause: uploadResult.error,
          }),
        );
      }

      const validated = yield* decodeWithZod(
        AttachmentInputSchema,
        {
          object_key: objectKey,
          mime_type: mimeType,
          bytes: file.size,
        },
        'AttachmentInput',
      );
      uploaded.push(validated);
    }

    return uploaded;
  });
}

export function fetchDepartmentsEffect(
  signal?: AbortSignal,
): Effect.Effect<readonly DepartmentOption[], AppError> {
  return Effect.gen(function* () {
    const api = yield* ApiClient;
    return yield* api.request({
      path: API_ENDPOINTS.departments,
      method: 'GET',
      schema: DepartmentListSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}

export function submitComplaintEffect(
  input: CreateComplaintInput,
  signal?: AbortSignal,
): Effect.Effect<ComplaintResponse, AppError> {
  return Effect.gen(function* () {
    const validated = yield* decodeWithZod(CreateComplaintSchema, input, 'CreateComplaintInput');
    const api = yield* ApiClient;
    return yield* api.request({
      path: API_ENDPOINTS.complaints,
      method: 'POST',
      body: validated,
      schema: ComplaintResponseSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}

export function trackTicketEffect(
  ticketId: TicketId,
  signal?: AbortSignal,
): Effect.Effect<TrackingResponse, AppError> {
  return Effect.gen(function* () {
    const api = yield* ApiClient;
    return yield* api.request({
      path: API_ENDPOINTS.tracking(ticketId),
      method: 'GET',
      schema: TrackingResponseSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}

export function loginCitizenEffect(
  input: CitizenLoginInput,
  signal?: AbortSignal,
): Effect.Effect<CitizenAuthToken, AppError> {
  return Effect.gen(function* () {
    const validated = yield* decodeWithZod(CitizenLoginSchema, input, 'CitizenLoginInput');
    const api = yield* ApiClient;
    return yield* api.request({
      path: API_ENDPOINTS.authLogin,
      method: 'POST',
      body: validated,
      schema: CitizenAuthTokenSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}

export function registerCitizenEffect(
  input: CitizenRegisterInput,
  signal?: AbortSignal,
): Effect.Effect<CitizenAuthToken, AppError> {
  return Effect.gen(function* () {
    const validated = yield* decodeWithZod(CitizenRegisterSchema, input, 'CitizenRegisterInput');
    const api = yield* ApiClient;
    return yield* api.request({
      path: API_ENDPOINTS.authRegister,
      method: 'POST',
      body: validated,
      schema: CitizenAuthTokenSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}

export function fetchCitizenProfileEffect(
  accessToken: AccessToken,
  signal?: AbortSignal,
): Effect.Effect<CitizenProfile, AppError> {
  return Effect.gen(function* () {
    const api = yield* ApiClient;
    return yield* api.request({
      path: API_ENDPOINTS.usersMe,
      method: 'GET',
      accessToken,
      schema: CitizenProfileSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}

export function listCitizenTicketsEffect(
  accessToken: AccessToken,
  statusFilter?: TicketStatus,
  signal?: AbortSignal,
): Effect.Effect<readonly TicketSummary[], AppError> {
  return Effect.gen(function* () {
    const api = yield* ApiClient;
    return yield* api.request({
      path: buildApiUrl(API_ENDPOINTS.tickets, { status: statusFilter }),
      method: 'GET',
      accessToken,
      schema: CitizenTicketListSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}

export function getCitizenTicketEffect(
  accessToken: AccessToken,
  ticketId: TicketId,
  signal?: AbortSignal,
): Effect.Effect<TicketDetail, AppError> {
  return Effect.gen(function* () {
    const api = yield* ApiClient;
    return yield* api.request({
      path: API_ENDPOINTS.ticketById(ticketId),
      method: 'GET',
      accessToken,
      schema: TicketDetailSchema,
      signal,
    });
  }).pipe(Effect.provide(FetchApiClientLive));
}
