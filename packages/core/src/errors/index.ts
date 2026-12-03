import { Data } from 'effect';
import type { core } from 'zod';

/**
 * Transport-level failure (DNS, offline, CORS, timeout, or unexpected HTTP failure).
 */
export class NetworkError extends Data.TaggedError('NetworkError')<{
  readonly message: string;
  readonly status?: number | undefined;
  readonly url?: string | undefined;
  readonly cause?: unknown;
}> {}

/**
 * Runtime contract mismatch at an API or storage boundary (Zod parse failure).
 */
export class BoundaryDecodeError extends Data.TaggedError('BoundaryDecodeError')<{
  readonly message: string;
  readonly issues: readonly core.$ZodIssue[];
  readonly source?: string | undefined;
}> {}

/**
 * HTTP 409 conflict: synchronous authority validation decline or invalid state transition.
 */
export class ConsistencyRejectionError extends Data.TaggedError('ConsistencyRejectionError')<{
  readonly message: string;
  readonly reason: string;
}> {}

/**
 * HTTP 400 / 422 payload or domain validation failure.
 */
export class ValidationError extends Data.TaggedError('ValidationError')<{
  readonly message: string;
  readonly status?: number | undefined;
  readonly fieldErrors?: Readonly<Record<string, readonly string[]>> | undefined;
}> {}

/**
 * HTTP 401 missing, expired, or invalid staff Bearer JWT.
 */
export class UnauthorizedError extends Data.TaggedError('UnauthorizedError')<{
  readonly message: string;
}> {}

/**
 * HTTP 403 insufficient role, department, or team authorization.
 */
export class ForbiddenError extends Data.TaggedError('ForbiddenError')<{
  readonly message: string;
}> {}

/**
 * HTTP 404 resource not found.
 */
export class NotFoundError extends Data.TaggedError('NotFoundError')<{
  readonly message: string;
  readonly resource?: string | undefined;
}> {}

/**
 * HTTP 502 / 503 / 504 upstream or fail-closed service unavailability.
 */
export class ServiceUnavailableError extends Data.TaggedError('ServiceUnavailableError')<{
  readonly message: string;
  readonly retryable: boolean;
}> {}

/**
 * Closed union of all typed application errors across `@ccs/core`.
 */
export type AppError =
  | NetworkError
  | BoundaryDecodeError
  | ConsistencyRejectionError
  | ValidationError
  | UnauthorizedError
  | ForbiddenError
  | NotFoundError
  | ServiceUnavailableError;
