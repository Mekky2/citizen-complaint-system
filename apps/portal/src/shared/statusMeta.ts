import type { InteractiveStatus, SeverityLevel, TicketStatus } from '@ccs/core/types';
import type { AppTone } from '@ccs/ui/adaptive';

export const TICKET_STATUS_TONE_MAP: Readonly<Record<TicketStatus, AppTone>> = {
  Received: 'neutral',
  Declined: 'danger',
  Pending: 'warning',
  Approved: 'info',
  Dismissed: 'danger',
  'In Progress': 'info',
  Verifying: 'warning',
  Done: 'success',
};

export const SEVERITY_TONE_MAP: Readonly<Record<SeverityLevel, AppTone>> = {
  Critical: 'danger',
  High: 'warning',
  Medium: 'info',
  Low: 'neutral',
  Unclassified: 'neutral',
};

export function toMutationInteractiveStatus(options: {
  readonly isLoading: boolean;
  readonly isSuccess: boolean;
  readonly isError: boolean;
  readonly isDisabled?: boolean | undefined;
}): InteractiveStatus {
  if (options.isLoading) {
    return 'working';
  }
  if (options.isDisabled) {
    return 'disabled';
  }
  if (options.isSuccess) {
    return 'success';
  }
  if (options.isError) {
    return 'failure';
  }
  return 'idle';
}
