'use client';

import { formatRelativeTime, formatTicketStatus } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { TicketSummary } from '@ccs/core/schemas';
import { getCategoryLabel, getDepartmentLabel } from '@ccs/core/taxonomy';
import type { Locale } from '@ccs/core/types';
import { AppBadge, AppBidiText, AppIcon, AppStatusPill, AppText } from '@ccs/ui/adaptive';
import Link from 'next/link';
import { StatusTimelineComponent } from '../../shared/StatusTimelineComponent';
import { TICKET_STATUS_TONE_MAP } from '../../shared/statusMeta';
import classes from './CitizenTickets.module.css';

export interface TicketRowComponentProps {
  readonly ticket: TicketSummary;
  readonly locale: Locale;
}

export function TicketRowComponent({ ticket, locale }: TicketRowComponentProps) {
  const departmentLabel = getDepartmentLabel(ticket.department, locale);
  const categoryLabel = ticket.category ? getCategoryLabel(ticket.category, locale) : undefined;

  return (
    <Link href={portalPaths.ticketDetail(ticket.ticket_id)} className={classes['ticketRowLink']}>
      <div className={classes['ticketRowHeader']}>
        <div className={classes['ticketRowMeta']}>
          <span className={classes['ticketCode']} dir="ltr">
            {ticket.ticket_id}
          </span>
          <AppBadge tone="neutral">{departmentLabel}</AppBadge>
          {categoryLabel ? <AppBadge tone="info">{categoryLabel}</AppBadge> : null}
        </div>

        <div className={classes['badgesRow']}>
          <AppStatusPill tone={TICKET_STATUS_TONE_MAP[ticket.status]}>
            {formatTicketStatus(ticket.status, locale)}
          </AppStatusPill>
          <AppIcon name={locale === 'ar' ? 'chevronLeft' : 'chevronRight'} size={16} />
        </div>
      </div>

      <div className={classes['ticketRowMeta']}>
        <AppText size="xs" tone="muted">
          {formatRelativeTime(ticket.created_at, locale)}
        </AppText>
        {ticket.address_text ? (
          <AppText size="xs" tone="muted" lineClamp={1}>
            <AppBidiText>{ticket.address_text}</AppBidiText>
          </AppText>
        ) : null}
      </div>

      <StatusTimelineComponent status={ticket.status} locale={locale} />
    </Link>
  );
}
