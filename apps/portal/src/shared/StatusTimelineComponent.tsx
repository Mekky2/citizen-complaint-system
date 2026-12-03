'use client';

import { formatTicketStatus } from '@ccs/core/i18n';
import type { Locale, TicketStatus } from '@ccs/core/types';
import {
  AppIcon,
  AppText,
  AppTimeline,
  type AppTimelineStep,
  type AppTimelineStepStatus,
} from '@ccs/ui/adaptive';
import classes from './StatusTimelineComponent.module.css';

const HAPPY_PATH_STEPS: readonly TicketStatus[] = [
  'Received',
  'Pending',
  'Approved',
  'In Progress',
  'Verifying',
  'Done',
];

export interface StatusTimelineComponentProps {
  readonly status: TicketStatus;
  readonly locale: Locale;
}

function getStepStatus(step: TicketStatus, currentStatus: TicketStatus): AppTimelineStepStatus {
  const currentIndex = HAPPY_PATH_STEPS.indexOf(currentStatus);
  const stepIndex = HAPPY_PATH_STEPS.indexOf(step);

  if (currentStatus === 'Done') {
    return 'completed';
  }
  if (stepIndex < currentIndex) {
    return 'completed';
  }
  if (stepIndex === currentIndex) {
    return 'active';
  }
  return 'pending';
}

export function StatusTimelineComponent({ status, locale }: StatusTimelineComponentProps) {
  if (status === 'Declined' || status === 'Dismissed') {
    return (
      <div className={classes['terminalBox']} role="status">
        <AppIcon name="xCircle" size={18} />
        <AppText size="sm" fw={600} tone="danger">
          {formatTicketStatus(status, locale)}
        </AppText>
      </div>
    );
  }

  const steps: readonly AppTimelineStep[] = HAPPY_PATH_STEPS.map((step) => ({
    key: step,
    title: formatTicketStatus(step, locale),
    status: getStepStatus(step, status),
  }));

  return <AppTimeline steps={steps} />;
}
