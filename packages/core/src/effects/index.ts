import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { Context, Effect, Layer } from 'effect';
import type { z } from 'zod';
import { getPublicEnv } from '../env';
import {
  type AppError,
  BoundaryDecodeError,
  ConsistencyRejectionError,
  ForbiddenError,
  NetworkError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
  ValidationError,
} from '../errors';
import type { PublicEnv } from '../schemas';
import type { AccessToken } from '../types';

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
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function extractFieldErrors(
  payload: unknown,
): Readonly<Record<string, readonly string[]>> | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  const detail = payload['detail'];
  if (!Array.isArray(detail)) {
    return undefined;
  }
  const grouped: Record<string, string[]> = {};
  for (const item of detail) {
    if (!isRecord(item)) {
      continue;
    }
    const msg = extractStringField(item, 'msg');
    const loc = item['loc'];
    if (!msg) {
      continue;
    }
    const pathKey = Array.isArray(loc) ? loc.map((part) => String(part)).join('.') : 'body';
    const existing = grouped[pathKey];
    if (existing) {
      existing.push(msg);
    } else {
      grouped[pathKey] = [msg];
    }
  }
  return Object.keys(grouped).length > 0 ? grouped : undefined;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (typeof payload === 'string' && payload.length > 0) {
    return payload;
  }
  if (!isRecord(payload)) {
    return fallback;
  }
  return (
    extractStringField(payload, 'reason') ??
    extractStringField(payload, 'message') ??
    (typeof payload['detail'] === 'string' ? payload['detail'] : undefined) ??
    fallback
  );
}

function mapHttpError(status: number, payload: unknown, url: string): AppError {
  const fallback = `HTTP ${status}`;
  const message = extractErrorMessage(payload, fallback);

  if (status === 401) {
    return new UnauthorizedError({ message });
  }
  if (status === 403) {
    return new ForbiddenError({ message });
  }
  if (status === 404) {
    return new NotFoundError({ message, resource: url });
  }
  if (status === 409) {
    const reason = isRecord(payload) ? (extractStringField(payload, 'reason') ?? message) : message;
    return new ConsistencyRejectionError({ message, reason });
  }
  if (status === 400 || status === 422) {
    return new ValidationError({
      message,
      status,
      fieldErrors: extractFieldErrors(payload),
    });
  }
  if (status === 502 || status === 503 || status === 504 || status >= 500) {
    return new ServiceUnavailableError({
      message,
      retryable: true,
    });
  }
  return new NetworkError({
    message,
    status,
    url,
  });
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
          return yield* Effect.fail(mapHttpError(response.status, payload, url));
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
