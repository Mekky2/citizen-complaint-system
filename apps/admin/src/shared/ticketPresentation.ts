import {
  type AppError,
  assertNever,
  type InteractiveStatus,
  type SeverityLevel,
  type TicketStatus,
  type TicketSummary,
} from '@ccs/core';
import type { AppDevErrorDetails, AppTone } from '@ccs/ui/adaptive';
import { Cause } from 'effect';

export const SEVERITY_TONE_MAP: Readonly<Record<SeverityLevel, AppTone>> = {
  Critical: 'danger',
  High: 'danger',
  Medium: 'warning',
  Low: 'info',
  Unclassified: 'neutral',
};

export const STATUS_TONE_MAP: Readonly<Record<TicketStatus, AppTone>> = {
  Received: 'neutral',
  Declined: 'danger',
  Pending: 'warning',
  Approved: 'brand',
  Dismissed: 'danger',
  'In Progress': 'brand',
  Verifying: 'brand',
  Done: 'success',
};

/**
 * Operational priority order (`docs/plan.md` Task 5.1):
 * Critical -> High -> Unclassified -> Medium -> Low
 */
export const SEVERITY_SORT_ORDER: Readonly<Record<SeverityLevel, number>> = {
  Critical: 0,
  High: 1,
  Unclassified: 2,
  Medium: 3,
  Low: 4,
};

export function sortTicketsBySeverity(
  tickets: ReadonlyArray<TicketSummary>,
): ReadonlyArray<TicketSummary> {
  return [...tickets].sort((a, b) => {
    const rankDiff = SEVERITY_SORT_ORDER[a.severity] - SEVERITY_SORT_ORDER[b.severity];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
  });
}

export function isAppError(error: AppError | Error): error is AppError {
  return '_tag' in error;
}

function appendErrorTruthParts(
  baseMessage: string,
  error: AppError,
  extraDetails?: string,
): string {
  const headline = error.code ? `[${error.code}] ${baseMessage}` : baseMessage;
  const parts: string[] = [headline];

  if (extraDetails !== undefined && extraDetails.length > 0) {
    parts.push(extraDetails);
  }
  if (
    error.violation !== undefined &&
    error.violation.length > 0 &&
    error.violation !== baseMessage
  ) {
    parts.push(`Violation: ${error.violation}`);
  }
  if (error.fix !== undefined && error.fix.length > 0) {
    parts.push(`Fix: ${error.fix}`);
  }

  return parts.join(' — ');
}

export function formatAppErrorMessage(error: AppError | Error): string {
  if (!isAppError(error)) {
    return error.message || 'An unexpected error occurred.';
  }

  switch (error._tag) {
    case 'UnauthorizedError': {
      const base =
        error.message && error.message !== 'HTTP 401'
          ? error.message
          : 'Your staff session is missing or expired. Please sign in again.';
      return appendErrorTruthParts(base, error);
    }
    case 'ForbiddenError': {
      const base =
        error.message && error.message !== 'HTTP 403'
          ? error.message
          : 'You do not have permission to view or mutate tickets outside your assigned scope.';
      return appendErrorTruthParts(base, error);
    }
    case 'NotFoundError': {
      const base =
        error.message && error.message !== 'HTTP 404'
          ? error.message
          : 'The requested ticket or resource could not be found.';
      return appendErrorTruthParts(base, error);
    }
    case 'ConsistencyRejectionError':
      return appendErrorTruthParts(error.reason || error.message, error);
    case 'ValidationError': {
      const fieldEntries = error.fieldErrors
        ? Object.entries(error.fieldErrors)
            .filter(([, messages]) => messages.length > 0)
            .map(([field, messages]) => `${field}: ${messages.join(', ')}`)
        : [];
      const fieldsSummary =
        fieldEntries.length > 0 ? `Fields: ${fieldEntries.join('; ')}` : undefined;
      return appendErrorTruthParts(error.message, error, fieldsSummary);
    }
    case 'RateLimitError': {
      const base =
        error.message && error.message !== 'HTTP 429'
          ? error.message
          : 'Too many requests. Please wait before trying again.';
      const retryNote =
        error.retryAfterSeconds !== undefined
          ? `Retry after ${error.retryAfterSeconds}s`
          : undefined;
      return appendErrorTruthParts(base, error, retryNote);
    }
    case 'ServiceUnavailableError': {
      const base =
        error.message && !error.message.startsWith('HTTP ')
          ? error.message
          : 'The backend service is temporarily unavailable. Please try again.';
      return appendErrorTruthParts(base, error);
    }
    case 'BoundaryDecodeError':
      return appendErrorTruthParts(
        `Unexpected response format from server: ${error.message}`,
        error,
      );
    case 'NetworkError':
      return appendErrorTruthParts(`Network request failed: ${error.message}`, error);
    default:
      return assertNever(error);
  }
}

export function toDevErrorDetails(
  error: AppError | Error | null | undefined,
): AppDevErrorDetails | null {
  if (!error) {
    return null;
  }
  if (!isAppError(error)) {
    return {
      code: error.name || 'Error',
      message: error.message || String(error),
    };
  }

  const fieldFallback =
    error._tag === 'ValidationError' && error.fieldErrors
      ? Object.keys(error.fieldErrors).join(', ')
      : undefined;

  return {
    code: error.code ?? error._tag,
    field: error.field ?? (fieldFallback && fieldFallback.length > 0 ? fieldFallback : undefined),
    violation: error.violation,
    fix: error.fix,
    retryable: error.retryable,
    message: error.message,
    debugTraceback: error.debugTraceback,
  };
}

export function toMutationInteractiveStatus(
  status: 'idle' | 'loading' | 'success' | 'error',
  disabled = false,
): InteractiveStatus {
  if (disabled) {
    return 'disabled';
  }
  switch (status) {
    case 'idle':
      return 'idle';
    case 'loading':
      return 'working';
    case 'success':
      return 'success';
    case 'error':
      return 'failure';
  }
}

export function toRefreshInteractiveStatus(
  isLoading: boolean,
  isError: boolean,
): InteractiveStatus {
  if (isLoading) {
    return 'working';
  }
  if (isError) {
    return 'failure';
  }
  return 'idle';
}

export function extractCauseError(
  cause: Cause.Cause<AppError | Error>,
): AppError | Error | undefined {
  const err = Cause.findError(cause);
  if (err._tag === 'Success') {
    return err.success;
  }
  const squashed = Cause.squash(cause);
  if (squashed instanceof Error) {
    return squashed;
  }
  return undefined;
}

export function extractCauseErrorMessage(
  cause: Cause.Cause<AppError | Error>,
  fallback: string,
): string {
  const err = extractCauseError(cause);
  if (err !== undefined) {
    return formatAppErrorMessage(err);
  }
  return fallback;
}
