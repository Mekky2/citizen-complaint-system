'use client';

import { formatNumber } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { TicketSummary } from '@ccs/core/schemas';
import type { Locale, OperationalState } from '@ccs/core/types';
import {
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppEmptyState,
  AppIcon,
  AppPageHeader,
  AppStatCard,
  AppSystemStateBanner,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { getPortalCopy } from '../../shared/messages';
import classes from './CitizenTickets.module.css';
import { TicketRowComponent } from './TicketRowComponent';

export type CitizenHomeOutcome =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'loading'; readonly operationalState: OperationalState }
  | {
      readonly kind: 'error';
      readonly operationalState: OperationalState;
      readonly message: string;
      readonly devError?: AppDevErrorDetails | undefined;
    }
  | {
      readonly kind: 'ready';
      readonly tickets: readonly TicketSummary[];
      readonly operationalState: OperationalState;
      readonly isRefreshing: boolean;
      readonly refreshError?: string | undefined;
      readonly devError?: AppDevErrorDetails | undefined;
    };

export interface CitizenHomeRenditionProps {
  readonly locale: Locale;
  readonly citizenName?: string | undefined;
  readonly outcome: CitizenHomeOutcome;
  readonly onRetry: () => void;
}

function isActiveStatus(status: TicketSummary['status']): boolean {
  return (
    status === 'Received' ||
    status === 'Pending' ||
    status === 'Approved' ||
    status === 'In Progress' ||
    status === 'Verifying'
  );
}

export function CitizenHomeRendition({
  locale,
  citizenName,
  outcome,
  onRetry,
}: CitizenHomeRenditionProps) {
  const copy = getPortalCopy(locale);

  const greetingTitle = citizenName
    ? `${copy.citizenHomeGreeting} — ${citizenName}`
    : copy.citizenHomeGreeting;

  if (outcome.kind === 'unauthenticated') {
    return (
      <div className={classes['root']}>
        <AppPageHeader
          title={copy.citizenHomeGreeting}
          subtitle={copy.citizenHomeSubtitle}
          icon="clipboardList"
        />
        <AppEmptyState
          icon="lock"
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

  const tickets = outcome.kind === 'ready' ? outcome.tickets : [];
  const totalCount = tickets.length;
  const activeCount = tickets.filter((ticket) => isActiveStatus(ticket.status)).length;
  const completedCount = tickets.filter((ticket) => ticket.status === 'Done').length;
  const isLoading = outcome.kind === 'loading';

  return (
    <div className={classes['root']}>
      <AppPageHeader
        title={greetingTitle}
        subtitle={copy.citizenHomeSubtitle}
        icon="clipboardList"
        actions={
          <Link href={portalPaths.submit()} className={classes['linkButton']}>
            <AppButton variant="primary" leftSection={<AppIcon name="plus" size={16} />}>
              {copy.navSubmit}
            </AppButton>
          </Link>
        }
      />

      <div className={classes['statsGrid']}>
        <AppStatCard
          label={copy.statTotalLabel}
          value={formatNumber(totalCount, locale)}
          icon="clipboardList"
          tone="info"
          loading={isLoading}
        />
        <AppStatCard
          label={copy.statActiveLabel}
          value={formatNumber(activeCount, locale)}
          icon="clock"
          tone="warning"
          loading={isLoading}
        />
        <AppStatCard
          label={copy.statCompletedLabel}
          value={formatNumber(completedCount, locale)}
          icon="checkCircle"
          tone="success"
          loading={isLoading}
        />
      </div>

      <AppCard
        title={copy.recentTicketsTitle}
        icon="fileText"
        actions={
          <Link href={portalPaths.tickets()} className={classes['backLink']}>
            {copy.viewAllTickets}
          </Link>
        }
      >
        <div className={classes['detailStack']}>
          {outcome.kind === 'error' ? (
            <>
              <AppSystemStateBanner
                state={outcome.operationalState}
                message={outcome.message}
                retryLabel={copy.retryLabel}
                onRetry={onRetry}
              />
              <AppDevErrorDebugger error={outcome.devError} />
            </>
          ) : null}

          {outcome.kind === 'loading' ? (
            <>
              <AppSystemStateBanner state={outcome.operationalState} message={copy.loadingData} />
              <div className={classes['skeletonStack']}>
                <AppText loading skeletonHeight={84} skeletonWidth="100%" />
                <AppText loading skeletonHeight={84} skeletonWidth="100%" />
              </div>
            </>
          ) : null}

          {outcome.kind === 'ready' ? (
            <>
              {outcome.isRefreshing ? (
                <AppSystemStateBanner
                  state={outcome.operationalState}
                  message={copy.refreshingData}
                />
              ) : outcome.refreshError ? (
                <>
                  <AppSystemStateBanner
                    state={outcome.operationalState}
                    message={outcome.refreshError}
                    retryLabel={copy.retryLabel}
                    onRetry={onRetry}
                    retrying={outcome.isRefreshing}
                  />
                  <AppDevErrorDebugger error={outcome.devError} />
                </>
              ) : null}

              {tickets.length === 0 ? (
                <AppEmptyState
                  icon="inbox"
                  title={copy.emptyTicketsTitle}
                  description={copy.emptyTicketsBody}
                  action={
                    <Link href={portalPaths.submit()} className={classes['linkButton']}>
                      <AppButton
                        variant="primary"
                        size="sm"
                        leftSection={<AppIcon name="plus" size={14} />}
                      >
                        {copy.navSubmit}
                      </AppButton>
                    </Link>
                  }
                />
              ) : (
                <ul className={classes['ticketList']}>
                  {tickets.slice(0, 5).map((ticket) => (
                    <li key={ticket.ticket_id}>
                      <TicketRowComponent ticket={ticket} locale={locale} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </div>
      </AppCard>
    </div>
  );
}
