'use client';

import { type AuditLogEntry, formatDateTime, formatTicketStatus } from '@ccs/core';
import { AppBidiText, AppCard, AppText, AppTimeline, type AppTimelineStep } from '@ccs/ui/adaptive';

export interface TicketAuditLogComponentProps {
  readonly entries: ReadonlyArray<AuditLogEntry>;
}

export function TicketAuditLogComponent({ entries }: TicketAuditLogComponentProps) {
  const sortedEntries = [...entries].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  const steps: ReadonlyArray<AppTimelineStep> = sortedEntries.map((entry, idx) => {
    const isLatest = idx === sortedEntries.length - 1;
    const isTerminal =
      entry.to_status === 'Done' ||
      entry.to_status === 'Dismissed' ||
      entry.to_status === 'Declined';
    const title =
      entry.from_status !== null
        ? `${formatTicketStatus(entry.from_status, 'en')} → ${formatTicketStatus(entry.to_status, 'en')}`
        : formatTicketStatus(entry.to_status, 'en');
    const noteText = entry.note?.trim();

    return {
      key: entry.id ?? `${entry.ticket_id}-${entry.created_at}-${idx}`,
      title,
      ...(noteText ? { description: <AppBidiText block>{noteText}</AppBidiText> } : {}),
      timestamp: formatDateTime(entry.created_at, 'en'),
      actor: `Actor: ${entry.actor_id}`,
      status: isLatest && !isTerminal ? 'active' : 'completed',
    };
  });

  return (
    <AppCard
      title="Audit Log"
      subtitle="Chronological lifecycle decisions and verification history"
      icon="history"
    >
      {steps.length > 0 ? (
        <AppTimeline steps={steps} />
      ) : (
        <AppText size="sm" tone="muted">
          No audit log entries recorded yet.
        </AppText>
      )}
    </AppCard>
  );
}
