'use client';

import {
  adminPaths,
  formatDateTime,
  formatSeverity,
  formatTicketStatus,
  getCategoryLabel,
  getDepartmentLabel,
  type QueueStats,
  type SeverityLevel,
  type TicketSummary,
  type UserProfile,
  type VisibleQueueStatus,
} from '@ccs/core';
import {
  AppBidiText,
  AppCopyButton,
  AppDataTable,
  type AppDataTableColumn,
  AppEmptyState,
  AppErrorBanner,
  AppIcon,
  AppPageHeader,
  AppStatusPill,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { AdminShell } from '../../shared/AdminShell';
import { SEVERITY_TONE_MAP, STATUS_TONE_MAP } from '../../shared/ticketPresentation';
import classes from './DepartmentQueue.module.css';
import { QueueFiltersComponent } from './QueueFiltersComponent';
import { QueueKpiRowComponent } from './QueueKpiRowComponent';

export interface DepartmentQueueRenditionProps {
  readonly profile: UserProfile;
  readonly isOnline: boolean;
  readonly signingOut: boolean;
  readonly onSignOut: () => void;
  readonly stats: QueueStats | undefined;
  readonly statsLoading: boolean;
  readonly statsError: string | undefined;
  readonly tickets: ReadonlyArray<TicketSummary>;
  readonly ticketsLoading: boolean;
  readonly ticketsError: string | undefined;
  readonly statusFilter: VisibleQueueStatus | 'ALL';
  readonly severityFilter: SeverityLevel | 'ALL';
  readonly onStatusChange: (status: VisibleQueueStatus | 'ALL') => void;
  readonly onSeverityChange: (severity: SeverityLevel | 'ALL') => void;
  readonly onRefresh: () => void;
}

const QUEUE_COLUMNS: ReadonlyArray<AppDataTableColumn<TicketSummary>> = [
  {
    key: 'ticket_id',
    header: 'Ticket ID',
    tabularNums: true,
    render: (ticket) => (
      <div className={classes['ticketIdCell']}>
        <Link href={adminPaths.ticketDetail(ticket.ticket_id)} className={classes['inspectLink']}>
          {ticket.ticket_id}
        </Link>
        <AppCopyButton value={ticket.ticket_id} copyLabel="Copy Ticket ID" copiedLabel="Copied" />
      </div>
    ),
  },
  {
    key: 'category_and_location',
    header: 'Category & Citizen Location',
    render: (ticket) => (
      <div className={classes['categoryCell']}>
        <span className={classes['categoryTitle']}>
          {ticket.category ? getCategoryLabel(ticket.category, 'en') : 'Unclassified Category'}
        </span>
        {ticket.address_text ? (
          <AppBidiText block className={classes['addressText']}>
            {ticket.address_text}
          </AppBidiText>
        ) : (
          <span className={classes['addressText']}>No landmark text provided</span>
        )}
      </div>
    ),
  },
  {
    key: 'severity',
    header: 'Severity',
    render: (ticket) => (
      <AppStatusPill tone={SEVERITY_TONE_MAP[ticket.severity]}>
        {formatSeverity(ticket.severity, 'en')}
      </AppStatusPill>
    ),
  },
  {
    key: 'status',
    header: 'Lifecycle & Review',
    render: (ticket) => (
      <div className={classes['statusCell']}>
        <AppStatusPill tone={STATUS_TONE_MAP[ticket.status]}>
          {formatTicketStatus(ticket.status, 'en')}
        </AppStatusPill>
        {ticket.needs_manual_review ? (
          <AppStatusPill tone="warning">Needs Manual Review</AppStatusPill>
        ) : null}
      </div>
    ),
  },
  {
    key: 'updated_at',
    header: 'Updated',
    tabularNums: true,
    render: (ticket) => formatDateTime(ticket.updated_at, 'en'),
  },
  {
    key: 'action',
    header: 'Details',
    align: 'end',
    render: (ticket) => (
      <Link href={adminPaths.ticketDetail(ticket.ticket_id)} className={classes['inspectLink']}>
        <span>Open</span>
        <AppIcon name="chevronRight" size={14} />
      </Link>
    ),
  },
];

export function DepartmentQueueRendition({
  profile,
  isOnline,
  signingOut,
  onSignOut,
  stats,
  statsLoading,
  statsError,
  tickets,
  ticketsLoading,
  ticketsError,
  statusFilter,
  severityFilter,
  onStatusChange,
  onSeverityChange,
  onRefresh,
}: DepartmentQueueRenditionProps) {
  const departmentName = profile.department_key
    ? getDepartmentLabel(profile.department_key, 'en')
    : profile.department_id;
  const fallbackManualReviewCount = tickets.filter((ticket) => ticket.needs_manual_review).length;
  const combinedError = ticketsError ?? statsError;
  const openQueueCount =
    statusFilter === 'ALL' && severityFilter === 'ALL' && !ticketsLoading
      ? tickets.filter((ticket) => ticket.status !== 'Done' && ticket.status !== 'Dismissed').length
      : stats !== undefined
        ? stats.pending + stats.in_progress + stats.verifying
        : undefined;

  return (
    <AdminShell
      profile={profile}
      isOnline={isOnline}
      onSignOut={onSignOut}
      signingOut={signingOut}
      openQueueCount={openQueueCount}
    >
      <div className={classes['stack']}>
        <AppPageHeader
          title="Department Queue"
          subtitle={`Active complaints routed to ${departmentName}. Tickets in Received processing are hidden until analysis finishes.`}
          icon="clipboardList"
        />

        <QueueKpiRowComponent
          stats={stats}
          loading={statsLoading}
          fallbackManualReviewCount={fallbackManualReviewCount}
        />

        <QueueFiltersComponent
          statusFilter={statusFilter}
          severityFilter={severityFilter}
          loading={ticketsLoading || statsLoading}
          onStatusChange={onStatusChange}
          onSeverityChange={onSeverityChange}
          onRefresh={onRefresh}
        />

        {combinedError !== undefined ? (
          <AppErrorBanner
            tone="danger"
            title="Failed to load department queue"
            message={combinedError}
            retryLabel="Retry"
            onRetry={onRefresh}
            retrying={ticketsLoading || statsLoading}
          />
        ) : null}

        <AppDataTable
          columns={QUEUE_COLUMNS}
          rows={tickets}
          getRowKey={(ticket) => ticket.ticket_id}
          loading={ticketsLoading}
          stickyHeader
          maxBlockSize
          emptyState={
            <AppEmptyState
              icon="inbox"
              title="No matching complaints"
              description="No department tickets match the selected status and severity filters."
            />
          }
        />
      </div>
    </AdminShell>
  );
}
