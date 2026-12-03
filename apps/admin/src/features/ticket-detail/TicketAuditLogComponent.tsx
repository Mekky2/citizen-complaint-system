'use client';

import { type AuditLogEntry, formatDateTime, formatTicketStatus } from '@ccs/core';
import { AppBidiText, AppCard, AppStatusPill, AppText } from '@ccs/ui/adaptive';
import { STATUS_TONE_MAP } from '../../shared/ticketPresentation';
import classes from './TicketDetail.module.css';

export interface TicketAuditLogComponentProps {
  readonly entries: ReadonlyArray<AuditLogEntry>;
}

export function TicketAuditLogComponent({ entries }: TicketAuditLogComponentProps) {
  const sortedEntries = [...entries].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  return (
    <AppCard
      title="Audit Trail"
      subtitle="Chronological lifecycle decisions and verification history"
      icon="clock"
    >
      {sortedEntries.length > 0 ? (
        <ul className={classes['auditList']}>
          {sortedEntries.map((entry, idx) => (
            <li
              key={entry.id ?? `${entry.ticket_id}-${entry.created_at}-${idx}`}
              className={classes['auditItem']}
            >
              <div className={classes['auditTop']}>
                <div className={classes['headerMeta']}>
                  {entry.from_status !== null ? (
                    <>
                      <AppStatusPill tone={STATUS_TONE_MAP[entry.from_status]}>
                        {formatTicketStatus(entry.from_status, 'en')}
                      </AppStatusPill>
                      <AppText size="xs" tone="muted">
                        to
                      </AppText>
                    </>
                  ) : null}
                  <AppStatusPill tone={STATUS_TONE_MAP[entry.to_status]}>
                    {formatTicketStatus(entry.to_status, 'en')}
                  </AppStatusPill>
                </div>
                <span className={classes['auditMeta']}>
                  {formatDateTime(entry.created_at, 'en')}
                </span>
              </div>

              <span className={classes['auditMeta']}>Actor: {entry.actor_id}</span>

              {entry.note !== undefined && entry.note !== null && entry.note.trim().length > 0 ? (
                <AppBidiText block>{entry.note}</AppBidiText>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <AppText size="sm" tone="muted">
          No audit log entries recorded yet.
        </AppText>
      )}
    </AppCard>
  );
}
