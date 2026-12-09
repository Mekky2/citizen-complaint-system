import type { AppError } from '@ccs/core/errors';
import type { Locale, OperationalState } from '@ccs/core/types';
import type { AppDevErrorDetails } from '@ccs/ui/adaptive';
import { formatAppErrorMessage, toDevErrorDetails } from '../lib/errorMessages';

/**
 * Shared loading / error / ready / unauthenticated seam for citizen screens
 * backed by `useAsyncState` + a session condition. One decision table instead
 * of one copy-pasted union + IIFE per screen.
 */
export type QueryOutcome<T> =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'loading'; readonly operationalState: OperationalState }
  | {
      readonly kind: 'error';
      readonly operationalState: OperationalState;
      readonly message: string;
      readonly devError?: AppDevErrorDetails | undefined;
    }
  | {
      readonly kind: 'ready';
      readonly data: T;
      readonly operationalState: OperationalState;
      readonly isRefreshing: boolean;
      readonly refreshError?: string | undefined;
      readonly devError?: AppDevErrorDetails | undefined;
    };

export interface QueryOutcomeSource<T> {
  readonly authenticated: boolean;
  readonly data: T | undefined;
  readonly operationalState: OperationalState;
  readonly isRefreshing: boolean;
  readonly isError: boolean;
  readonly error?: AppError | Error | undefined;
  readonly locale: Locale;
}

export function buildQueryOutcome<T>(source: QueryOutcomeSource<T>): QueryOutcome<T> {
  if (!source.authenticated) {
    return { kind: 'unauthenticated' };
  }
  if (source.data !== undefined) {
    return {
      kind: 'ready',
      data: source.data,
      operationalState: source.operationalState,
      isRefreshing: source.isRefreshing,
      ...(source.isError
        ? {
            refreshError: formatAppErrorMessage(source.error, source.locale),
            devError: toDevErrorDetails(source.error),
          }
        : {}),
    };
  }
  if (source.isError) {
    return {
      kind: 'error',
      operationalState: source.operationalState,
      message: formatAppErrorMessage(source.error, source.locale),
      devError: toDevErrorDetails(source.error),
    };
  }
  return { kind: 'loading', operationalState: source.operationalState };
}
