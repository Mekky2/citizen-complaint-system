'use client';

import {
  formatSeverity,
  formatTicketStatus,
  type InteractiveStatus,
  isSeverityLevel,
  isTicketStatus,
  SEVERITY_LEVELS,
  type SeverityLevel,
  VISIBLE_QUEUE_STATUSES,
  type VisibleQueueStatus,
} from '@ccs/core';
import { AppButton, AppIcon, AppSelect } from '@ccs/ui/adaptive';
import classes from './DepartmentQueue.module.css';

export interface QueueFiltersComponentProps {
  readonly statusFilter: VisibleQueueStatus | 'ALL';
  readonly severityFilter: SeverityLevel | 'ALL';
  readonly refreshStatus: InteractiveStatus;
  readonly onStatusChange: (status: VisibleQueueStatus | 'ALL') => void;
  readonly onSeverityChange: (severity: SeverityLevel | 'ALL') => void;
  readonly onRefresh: () => void;
}

const STATUS_OPTIONS = [
  { value: 'ALL', label: 'All statuses' },
  ...VISIBLE_QUEUE_STATUSES.map((status) => ({
    value: status,
    label: formatTicketStatus(status, 'en'),
  })),
];

const SEVERITY_OPTIONS = [
  { value: 'ALL', label: 'All severities' },
  ...SEVERITY_LEVELS.map((severity) => ({
    value: severity,
    label: formatSeverity(severity, 'en'),
  })),
];

function isVisibleQueueStatus(value: string): value is VisibleQueueStatus {
  return isTicketStatus(value) && VISIBLE_QUEUE_STATUSES.some((status) => status === value);
}

export function QueueFiltersComponent({
  statusFilter,
  severityFilter,
  refreshStatus,
  onStatusChange,
  onSeverityChange,
  onRefresh,
}: QueueFiltersComponentProps) {
  return (
    <div className={classes['filterBar']}>
      <div className={classes['filterInputs']}>
        <div className={classes['filterControl']}>
          <AppSelect
            label="Lifecycle Status"
            data={STATUS_OPTIONS}
            value={statusFilter}
            onChange={(value) => {
              if (value !== null && isVisibleQueueStatus(value)) {
                onStatusChange(value);
              } else {
                onStatusChange('ALL');
              }
            }}
          />
        </div>
        <div className={classes['filterControl']}>
          <AppSelect
            label="Severity"
            data={SEVERITY_OPTIONS}
            value={severityFilter}
            onChange={(value) => {
              if (value !== null && isSeverityLevel(value)) {
                onSeverityChange(value);
              } else {
                onSeverityChange('ALL');
              }
            }}
          />
        </div>
      </div>

      <AppButton
        variant="secondary"
        status={refreshStatus}
        workingLabel="Refreshing..."
        onClick={onRefresh}
        leftSection={<AppIcon name="refresh" size={16} />}
      >
        Refresh Queue
      </AppButton>
    </div>
  );
}
