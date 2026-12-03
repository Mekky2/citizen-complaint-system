'use client';

import { formatTicketStatus } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { TicketSummary } from '@ccs/core/schemas';
import { type Locale, TICKET_STATUSES, type TicketStatus } from '@ccs/core/types';
import {
  AppButton,
  AppCard,
  AppEmptyState,
  AppErrorBanner,
  AppIcon,
  AppPageHeader,
  AppSelect,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { formatTicketCount, getPortalCopy } from '../../shared/messages';
import classes from './CitizenTickets.module.css';
import { TicketRowComponent } from './TicketRowComponent';

export type MyTicketsOutcome =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'error'; readonly message: string }
  | { readonly kind: 'ready'; readonly tickets: readonly TicketSummary[] };

export interface MyTicketsRenditionProps {
  readonly locale: Locale;
  readonly selectedStatus: TicketStatus | '';
  readonly outcome: MyTicketsOutcome;
  readonly onStatusChange: (status: TicketStatus | '') => void;
  readonly onRetry: () => void;
}

export function MyTicketsRendition({
  locale,
  selectedStatus,
  outcome,
  onStatusChange,
  onRetry,
}: MyTicketsRenditionProps) {
  const copy = getPortalCopy(locale);

  if (outcome.kind === 'unauthenticated') {
    return (
      <div className={classes['root']}>
        <AppPageHeader
          title={copy.myTicketsTitle}
          subtitle={copy.myTicketsSubtitle}
          icon="fileText"
        />
        <AppEmptyState
          icon="user"
          title={copy.authRequiredTitle}
          description={copy.authRequiredBody}
          action={
            <Link href={portalPaths.login()} className={classes['linkButton']}>
              <AppButton variant="primary" size="sm">
                {copy.navLogin}
              </AppButton>
            </Link>
          }
        />
      </div>
    );
  }

  const statusOptions = [
    { value: '', label: copy.statusFilterAll },
    ...TICKET_STATUSES.map((status) => ({
      value: status,
      label: formatTicketStatus(status, locale),
    })),
  ];

  const handleSelectChange = (val: string | null): void => {
    if (!val) {
      onStatusChange('');
      return;
    }
    const matched = TICKET_STATUSES.find((item) => item === val);
    onStatusChange(matched ?? '');
  };

  return (
    <div className={classes['root']}>
      <AppPageHeader
        title={copy.myTicketsTitle}
        subtitle={
          outcome.kind === 'ready'
            ? `${copy.myTicketsSubtitle} (${formatTicketCount(outcome.tickets.length, locale)})`
            : copy.myTicketsSubtitle
        }
        icon="fileText"
        actions={
          <div className={classes['filterBar']}>
            <div className={classes['filterSelect']}>
              <AppSelect
                aria-label={copy.statusFilterLabel}
                placeholder={copy.statusFilterAll}
                data={statusOptions}
                value={selectedStatus}
                onChange={handleSelectChange}
              />
            </div>
            <AppButton
              variant="secondary"
              size="sm"
              onClick={onRetry}
              leftSection={<AppIcon name="refresh" size={14} />}
            >
              {copy.refreshLabel}
            </AppButton>
          </div>
        }
      />

      <AppCard>
        {outcome.kind === 'error' ? (
          <AppErrorBanner
            tone="danger"
            message={outcome.message}
            retryLabel={copy.retryLabel}
            onRetry={onRetry}
          />
        ) : null}

        {outcome.kind === 'loading' ? (
          <div className={classes['skeletonStack']}>
            <AppText loading skeletonHeight={84} skeletonWidth="100%" />
            <AppText loading skeletonHeight={84} skeletonWidth="100%" />
            <AppText loading skeletonHeight={84} skeletonWidth="100%" />
          </div>
        ) : null}

        {outcome.kind === 'ready' && outcome.tickets.length === 0 ? (
          <AppEmptyState
            icon="inbox"
            title={selectedStatus ? copy.emptyFilteredTitle : copy.emptyTicketsTitle}
            description={selectedStatus ? undefined : copy.emptyTicketsBody}
            action={
              !selectedStatus ? (
                <Link href={portalPaths.submit()} className={classes['linkButton']}>
                  <AppButton
                    variant="primary"
                    size="sm"
                    leftSection={<AppIcon name="plus" size={14} />}
                  >
                    {copy.navSubmit}
                  </AppButton>
                </Link>
              ) : undefined
            }
          />
        ) : null}

        {outcome.kind === 'ready' && outcome.tickets.length > 0 ? (
          <ul className={classes['ticketList']}>
            {outcome.tickets.map((ticket) => (
              <li key={ticket.ticket_id}>
                <TicketRowComponent ticket={ticket} locale={locale} />
              </li>
            ))}
          </ul>
        ) : null}
      </AppCard>
    </div>
  );
}
