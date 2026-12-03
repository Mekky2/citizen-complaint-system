'use client';

import { formatNumber, formatTicketStatus } from '@ccs/core/i18n';
import type { Locale, TicketStatus } from '@ccs/core/types';
import { AppIcon, AppText } from '@ccs/ui/adaptive';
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

function getStepState(
  step: TicketStatus,
  currentStatus: TicketStatus,
): 'completed' | 'current' | 'upcoming' {
  const currentIndex = HAPPY_PATH_STEPS.indexOf(currentStatus);
  const stepIndex = HAPPY_PATH_STEPS.indexOf(step);

  if (currentStatus === 'Done') {
    return 'completed';
  }
  if (stepIndex < currentIndex) {
    return 'completed';
  }
  if (stepIndex === currentIndex) {
    return 'current';
  }
  return 'upcoming';
}

const STEP_STATE_CLASS_MAP: Readonly<
  Record<'completed' | 'current' | 'upcoming', string | undefined>
> = {
  completed: classes['stepCompleted'],
  current: classes['stepCurrent'],
  upcoming: classes['stepUpcoming'],
};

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

  return (
    <ol className={classes['timeline']}>
      {HAPPY_PATH_STEPS.map((step, index) => {
        const state = getStepState(step, status);
        const stateClass = STEP_STATE_CLASS_MAP[state] ?? '';
        return (
          <li key={step} className={`${classes['step'] ?? ''} ${stateClass}`.trim()}>
            <div className={classes['stepRow']}>
              <span className={classes['stepIndex']}>
                {state === 'completed' ? (
                  <AppIcon name="check" size={12} />
                ) : (
                  formatNumber(index + 1, locale)
                )}
              </span>
              <AppText size="xs" fw={state === 'current' ? 700 : 600}>
                {formatTicketStatus(step, locale)}
              </AppText>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
