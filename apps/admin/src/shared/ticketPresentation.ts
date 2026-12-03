import {
  type AppError,
  assertNever,
  type SeverityLevel,
  type TicketStatus,
  type TicketSummary,
} from '@ccs/core';
import type { AppTone } from '@ccs/ui/adaptive';
import { Cause } from 'effect';

export const SEVERITY_TONE_MAP: Readonly<Record<SeverityLevel, AppTone>> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'neutral',
  Unclassified: 'warning',
};

export const STATUS_TONE_MAP: Readonly<Record<TicketStatus, AppTone>> = {
  Received: 'neutral',
  Declined: 'danger',
  Pending: 'warning',
  Approved: 'info',
  Dismissed: 'neutral',
  'In Progress': 'info',
  Verifying: 'warning',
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

export function formatAppErrorMessage(error: AppError | Error): string {
  if (!isAppError(error)) {
    return error.message || 'An unexpected error occurred.';
  }

  switch (error._tag) {
    case 'UnauthorizedError':
      return 'Your staff session is missing or expired. Please sign in again.';
    case 'ForbiddenError':
      return 'You do not have permission to view or mutate tickets outside your assigned scope.';
    case 'NotFoundError':
      return 'The requested ticket or resource could not be found.';
    case 'ConsistencyRejectionError':
      return error.reason || error.message;
    case 'ValidationError':
      return error.message;
    case 'ServiceUnavailableError':
      return 'The backend service is temporarily unavailable. Please try again.';
    case 'BoundaryDecodeError':
      return `Unexpected response format from server: ${error.message}`;
    case 'NetworkError':
      return `Network request failed: ${error.message}`;
    default:
      return assertNever(error);
  }
}

export function extractCauseErrorMessage(
  cause: Cause.Cause<AppError | Error>,
  fallback: string,
): string {
  const err = Cause.findError(cause);
  if (err._tag === 'Success') {
    return formatAppErrorMessage(err.success);
  }
  const squashed = Cause.squash(cause);
  if (squashed instanceof Error) {
    return squashed.message;
  }
  return fallback;
}
