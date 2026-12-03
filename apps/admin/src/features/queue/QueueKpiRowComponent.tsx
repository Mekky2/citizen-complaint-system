'use client';

import { formatNumber, type QueueStats } from '@ccs/core';
import { AppStatCard } from '@ccs/ui/adaptive';
import classes from './DepartmentQueue.module.css';

export interface QueueKpiRowComponentProps {
  readonly stats: QueueStats | undefined;
  readonly loading: boolean;
  readonly fallbackManualReviewCount: number;
}

export function QueueKpiRowComponent({
  stats,
  loading,
  fallbackManualReviewCount,
}: QueueKpiRowComponentProps) {
  const manualReviewCount = stats?.needs_manual_review ?? fallbackManualReviewCount;

  return (
    <section className={classes['kpiGrid']} aria-label="Department queue KPI summary">
      <AppStatCard
        label="Total"
        value={stats ? formatNumber(stats.total, 'en') : '—'}
        hint="Department tickets in queue"
        icon="layoutDashboard"
        tone="info"
        loading={loading}
      />
      <AppStatCard
        label="Needs Manual Review"
        value={stats ? formatNumber(manualReviewCount, 'en') : '—'}
        hint="Pipeline fallback or unclassified"
        icon="shieldAlert"
        tone="warning"
        loading={loading}
      />
      <AppStatCard
        label="In Progress"
        value={stats ? formatNumber(stats.in_progress, 'en') : '—'}
        hint="Assigned to maintenance teams"
        icon="wrench"
        tone="neutral"
        loading={loading}
      />
      <AppStatCard
        label="Verifying"
        value={stats ? formatNumber(stats.verifying, 'en') : '—'}
        hint="Awaiting reviewer proof check"
        icon="clipboardCheck"
        tone="success"
        loading={loading}
      />
    </section>
  );
}
