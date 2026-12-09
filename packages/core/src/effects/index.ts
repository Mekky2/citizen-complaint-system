import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Context, Effect, Layer } from 'effect';
import type { z } from 'zod';
import { getPublicEnv } from '../env';
import {
  type AppError,
  BoundaryDecodeError,
  ConsistencyRejectionError,
  type ErrorTruthFields,
  ForbiddenError,
  NetworkError,
  NotFoundError,
  RateLimitError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from '../errors';
import type { PublicEnv } from '../schemas';
import { type AccessToken, toErrorCode } from '../types';

/**
 * Parses and brands an untrusted boundary value with Zod v4, failing into the
 * typed Effect `BoundaryDecodeError` channel on mismatch.
 */
export function decodeWithZod<A>(
  schema: z.ZodType<A>,
  input: unknown,
  source?: string,
): Effect.Effect<A, BoundaryDecodeError> {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return Effect.succeed(parsed.data);
  }
  const summary = parsed.error.issues
    .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
    .join('; ');
  return Effect.fail(
    new BoundaryDecodeError({
      message: source ? `Boundary decode failed for ${source}: ${summary}` : summary,
      issues: parsed.error.issues,
      source,
    }),
  );
}

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface ApiRequestOptions<A> {
  readonly path: string;
  readonly method?: HttpMethod | undefined;
  readonly body?: unknown;
  readonly schema: z.ZodType<A>;
  readonly accessToken?: AccessToken | undefined;
  readonly headers?: Readonly<Record<string, string>> | undefined;
  readonly signal?: AbortSignal | undefined;
}

export interface ApiClientShape {
  readonly request: <A>(options: ApiRequestOptions<A>) => Effect.Effect<A, AppError>;
}

/**
 * Effect v4 service key for typed HTTP API calls to `apps/backend/`.
 */
export class ApiClient extends Context.Service<ApiClient, ApiClientShape>()(
  '@ccs/core/ApiClient',
) {}

export interface FetchApiClientConfig {
  readonly baseUrl: string;
  readonly fetchImpl?: typeof fetch | undefined;
}

function joinBaseAndPath(baseUrl: string, path: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function extractStringField(record: Record<string, unknown>, key: string): string | undefined {
  const value = record[key];
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function extractNumberField(record: Record<string, unknown>, key: string): number | undefined {
  const value = record[key];
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    const parsed = Number(value.trim());
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function appendFieldError(
  grouped: Record<string, string[]>,
  fieldKey: string,
  message: string,
): void {
  const existing = grouped[fieldKey];
  if (existing) {
    if (!existing.includes(message)) {
      existing.push(message);
    }
  } else {
    grouped[fieldKey] = [message];
  }
}

function extractEnvelopeRecord(payload: unknown): Record<string, unknown> | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  const inner = payload['error'];
  return isRecord(inner) ? inner : undefined;
}

function extractTruthFields(envelope: Record<string, unknown> | undefined): ErrorTruthFields {
  if (!envelope) {
    return {};
  }
  const rawCode = extractStringField(envelope, 'code');
  return {
    code: rawCode !== undefined ? toErrorCode(rawCode) : undefined,
    field: extractStringField(envelope, 'field'),
    violation: extractStringField(envelope, 'violation'),
    fix: extractStringField(envelope, 'fix'),
    retryable: typeof envelope['retryable'] === 'boolean' ? envelope['retryable'] : undefined,
    debugTraceback:
      extractStringField(envelope, 'debug_traceback') ??
      extractStringField(envelope, 'debugTraceback'),
  };
}

function extractFieldErrors(
  payload: unknown,
  envelope: Record<string, unknown> | undefined,
): Readonly<Record<string, readonly string[]>> | undefined {
  const grouped: Record<string, string[]> = {};

  // 1. Error-as-Truth envelope: error.details.field_errors
  const details = envelope?.['details'];
  if (isRecord(details)) {
    const rawFieldErrors = details['field_errors'];
    if (isRecord(rawFieldErrors)) {
      for (const [fieldKey, value] of Object.entries(rawFieldErrors)) {
        if (typeof value === 'string' && value.trim().length > 0) {
          appendFieldError(grouped, fieldKey, value.trim());
        } else if (Array.isArray(value)) {
          for (const item of value) {
            if (typeof item === 'string' && item.trim().length > 0) {
              appendFieldError(grouped, fieldKey, item.trim());
            }
          }
        }
      }
    }
  }

  // 2. FastAPI default 422 payload: detail[]
  if (isRecord(payload)) {
    const detail = payload['detail'];
    if (Array.isArray(detail)) {
      for (const item of detail) {
        if (!isRecord(item)) {
          continue;
        }
        const msg = extractStringField(item, 'msg');
        if (!msg) {
          continue;
        }
        const loc = item['loc'];
        const pathKey = Array.isArray(loc) ? loc.map((part) => String(part)).join('.') : 'body';
        appendFieldError(grouped, pathKey, msg);
      }
    }
  }

  return Object.keys(grouped).length > 0 ? grouped : undefined;
}

function extractErrorMessage(
  payload: unknown,
  envelope: Record<string, unknown> | undefined,
  fallback: string,
): string {
  if (typeof payload === 'string' && payload.trim().length > 0) {
    return payload.trim();
  }
  if (envelope) {
    const envMsg = extractStringField(envelope, 'message');
    if (envMsg) {
      return envMsg;
    }
  }
  if (!isRecord(payload)) {
    return fallback;
  }
  return (
    extractStringField(payload, 'reason') ??
    extractStringField(payload, 'message') ??
    (typeof payload['detail'] === 'string' && payload['detail'].trim().length > 0
      ? payload['detail'].trim()
      : undefined) ??
    fallback
  );
}

function extractRetryAfterSeconds(
  payload: unknown,
  envelope: Record<string, unknown> | undefined,
  headerSeconds: number | undefined,
): number | undefined {
  if (envelope) {
    const details = envelope['details'];
    if (isRecord(details)) {
      const fromDetails = extractNumberField(details, 'retry_after_seconds');
      if (fromDetails !== undefined) {
        return fromDetails;
      }
    }
    const fromEnv = extractNumberField(envelope, 'retry_after_seconds');
    if (fromEnv !== undefined) {
      return fromEnv;
    }
  }
  if (isRecord(payload)) {
    const fromPayload = extractNumberField(payload, 'retry_after_seconds');
    if (fromPayload !== undefined) {
      return fromPayload;
    }
  }
  return headerSeconds;
}

export function mapHttpError(
  status: number,
  payload: unknown,
  url: string,
  retryAfterHeaderSeconds?: number | undefined,
): AppError {
  const fallback = `HTTP ${status}`;
  const envelope = extractEnvelopeRecord(payload);
  const truth = extractTruthFields(envelope);
  const message = extractErrorMessage(payload, envelope, fallback);

  if (status === 401) {
    return new UnauthorizedError({ ...truth, message });
  }
  if (status === 403) {
    return new ForbiddenError({ ...truth, message });
  }
  if (status === 404) {
    return new NotFoundError({ ...truth, message, resource: url });
  }
  if (status === 409) {
    const flatReason = isRecord(payload) ? extractStringField(payload, 'reason') : undefined;
    const reason = flatReason ?? truth.violation ?? message;
    return new ConsistencyRejectionError({ ...truth, message, reason });
  }
  if (status === 429) {
    const retryAfterSeconds = extractRetryAfterSeconds(payload, envelope, retryAfterHeaderSeconds);
    return new RateLimitError({
      ...truth,
      retryable: truth.retryable ?? true,
      message,
      retryAfterSeconds,
    });
  }
  if (status === 400 || status === 422) {
    return new ValidationError({
      ...truth,
      message,
      status,
      fieldErrors: extractFieldErrors(payload, envelope),
    });
  }
  if (status === 502 || status === 503 || status === 504 || status >= 500) {
    return new ServiceUnavailableError({
      code: truth.code,
      field: truth.field,
      violation: truth.violation,
      fix: truth.fix,
      debugTraceback: truth.debugTraceback,
      message,
      retryable: truth.retryable ?? true,
    });
  }
  return new NetworkError({
    ...truth,
    message,
    status,
    url,
  });
}

function parseRetryAfterHeader(response: Response): number | undefined {
  const raw = response.headers.get('retry-after');
  if (!raw) {
    return undefined;
  }
  const seconds = Number(raw.trim());
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

async function readResponsePayload(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? '';
  if (response.status === 204) {
    return null;
  }
  if (contentType.includes('application/json')) {
    return response.json().catch(() => null);
  }
  const text = await response.text().catch(() => '');
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function linkAbortSignals(
  effectSignal: AbortSignal,
  callerSignal: AbortSignal | undefined,
): { readonly signal: AbortSignal; readonly cleanup: () => void } {
  if (!callerSignal) {
    return { signal: effectSignal, cleanup: () => {} };
  }
  const controller = new AbortController();
  const onEffectAbort = (): void => controller.abort(effectSignal.reason);
  const onCallerAbort = (): void => controller.abort(callerSignal.reason);

  if (effectSignal.aborted) {
    controller.abort(effectSignal.reason);
  } else if (callerSignal.aborted) {
    controller.abort(callerSignal.reason);
  } else {
    effectSignal.addEventListener('abort', onEffectAbort, { once: true });
    callerSignal.addEventListener('abort', onCallerAbort, { once: true });
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      effectSignal.removeEventListener('abort', onEffectAbort);
      callerSignal.removeEventListener('abort', onCallerAbort);
    },
  };
}

/**
 * Constructs a `FetchApiClientLive` Layer for a given API base URL and
 * optional `fetch` implementation (useful for tests).
 */
export function makeFetchApiClientLive(config: FetchApiClientConfig): Layer.Layer<ApiClient> {
  const fetchFn = config.fetchImpl ?? globalThis.fetch;

  return Layer.succeed(ApiClient, {
    request: <A>(options: ApiRequestOptions<A>): Effect.Effect<A, AppError> =>
      Effect.gen(function* () {
        const url = joinBaseAndPath(config.baseUrl, options.path);
        const headers: Record<string, string> = {
          Accept: 'application/json',
          ...options.headers,
        };
        if (options.body !== undefined) {
          headers['Content-Type'] = headers['Content-Type'] ?? 'application/json';
        }
        if (options.accessToken !== undefined) {
          headers['Authorization'] = `Bearer ${options.accessToken}`;
        }

        const response = yield* Effect.tryPromise({
          try: async (effectSignal) => {
            const linked = linkAbortSignals(effectSignal, options.signal);
            try {
              const init: RequestInit = {
                method: options.method ?? 'GET',
                headers,
                signal: linked.signal,
              };
              if (options.body !== undefined) {
                init.body = JSON.stringify(options.body);
              }
              return await fetchFn(url, init);
            } catch (cause) {
              // Effect interruption aborts the linked signal. Resolve to a
              // synthetic closed-request response instead of letting the
              // aborted fetch promise reject unhandled after the fiber stops
              // observing it (shows up as a noisy `unhandledRejection`).
              if (linked.signal.aborted) {
                return new Response(null, {
                  status: 499,
                  statusText: 'Client Closed Request',
                });
              }
              throw cause;
            } finally {
              linked.cleanup();
            }
          },
          catch: (cause) =>
            new NetworkError({
              message: cause instanceof Error ? cause.message : 'Network request failed',
              url,
              cause,
            }),
        });

        const payload = yield* Effect.tryPromise({
          try: () => readResponsePayload(response),
          catch: (cause) =>
            new NetworkError({
              message: 'Failed to read API response body',
              status: response.status,
              url,
              cause,
            }),
        });

        if (!response.ok) {
          return yield* Effect.fail(
            mapHttpError(response.status, payload, url, parseRetryAfterHeader(response)),
          );
        }

        return yield* decodeWithZod(options.schema, payload, options.path);
      }),
  });
}

/**
 * Default live `ApiClient` layer reading `NEXT_PUBLIC_API_URL` from `getPublicEnv()`.
 */
export const FetchApiClientLive: Layer.Layer<ApiClient> = Layer.unwrap(
  Effect.sync(() =>
    makeFetchApiClientLive({
      baseUrl: getPublicEnv().NEXT_PUBLIC_API_URL,
    }),
  ),
);

/**
 * Creates a browser Supabase client exclusively for Auth (`apps/admin`) and
 * Storage uploads (`complaints` & `proofs` buckets), using the modern
 * `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_...`), never legacy
 * `anon` keys or PostgREST table queries.
 */
export function createBrowserSupabaseClient(env: PublicEnv = getPublicEnv()): SupabaseClient {
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  });
}
