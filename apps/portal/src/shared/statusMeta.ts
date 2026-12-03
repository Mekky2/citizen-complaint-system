import type { SeverityLevel, TicketStatus } from '@ccs/core/types';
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
