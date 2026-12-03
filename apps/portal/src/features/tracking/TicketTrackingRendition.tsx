'use client';

import { formatDateTime, formatTicketStatus } from '@ccs/core/i18n';
import type { TrackingResponse } from '@ccs/core/schemas';
import { getCategoryLabel, getDepartmentLabel } from '@ccs/core/taxonomy';
import type { InteractiveStatus, Locale } from '@ccs/core/types';
import {
  AppBidiText,
  AppButton,
  AppCard,
  AppCopyButton,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppEmptyState,
  AppErrorBanner,
  AppIcon,
  AppPageHeader,
  AppStatusPill,
  AppText,
  AppTextInput,
} from '@ccs/ui/adaptive';
import type { FormEvent } from 'react';
import { getPortalCopy } from '../../shared/messages';
import { StatusTimelineComponent } from '../../shared/StatusTimelineComponent';
import { TICKET_STATUS_TONE_MAP } from '../../shared/statusMeta';
import classes from './TicketTracking.module.css';

export type TrackingOutcome =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  | { readonly kind: 'found'; readonly result: TrackingResponse }
  | { readonly kind: 'not-found' }
  | {
      readonly kind: 'error';
      readonly message: string;
      readonly devError?: AppDevErrorDetails | undefined;
    };

export interface TicketTrackingRenditionProps {
  readonly locale: Locale;
  readonly query: string;
  readonly outcome: TrackingOutcome;
  readonly trackStatus: InteractiveStatus;
  readonly onQueryChange: (value: string) => void;
  readonly onSearch: () => void;
}

export function TicketTrackingRendition({
  locale,
  query,
  outcome,
  trackStatus,
  onQueryChange,
  onSearch,
}: TicketTrackingRenditionProps) {
  const copy = getPortalCopy(locale);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onSearch();
  };

  return (
    <div className={classes['root']}>
      <AppPageHeader title={copy.trackTitle} subtitle={copy.trackSubtitle} icon="history" />

      <AppCard>
        <form onSubmit={handleSubmit} className={classes['searchForm']} noValidate>
          <div className={classes['searchInputWrap']}>
            <AppTextInput
              label={copy.ticketIdLabel}
              placeholder={copy.ticketIdPlaceholder}
              value={query}
              onChange={(event) => onQueryChange(event.currentTarget.value.toUpperCase())}
              dir="ltr"
              maxLength={8}
            />
          </div>
          <AppButton
            type="submit"
            variant="primary"
            size="md"
            status={trackStatus}
            workingLabel={copy.trackSearching}
            leftSection={<AppIcon name="search" size={16} />}
          >
            {copy.trackButton}
          </AppButton>
        </form>
      </AppCard>

      {outcome.kind === 'error' ? (
        <>
          <AppErrorBanner
            tone="danger"
            message={outcome.message}
            retryLabel={copy.retryLabel}
            onRetry={onSearch}
          />
          <AppDevErrorDebugger error={outcome.devError} />
        </>
      ) : null}

      {outcome.kind === 'not-found' ? (
        <AppEmptyState
          icon="search"
          title={copy.trackNotFoundTitle}
          description={copy.trackNotFoundBody}
        />
      ) : null}

      {outcome.kind === 'found' ? (
        <AppCard>
          <div className={classes['resultStack']}>
            <div className={classes['resultHeader']}>
              <div className={classes['ticketIdRow']}>
                <span className={classes['ticketCode']} dir="ltr">
                  {outcome.result.ticket_id}
                </span>
                <AppCopyButton
                  value={outcome.result.ticket_id}
                  copyLabel={copy.copyTicketId}
                  copiedLabel={copy.copiedTicketId}
                />
              </div>

              <AppStatusPill tone={TICKET_STATUS_TONE_MAP[outcome.result.status]}>
                {formatTicketStatus(outcome.result.status, locale)}
              </AppStatusPill>
            </div>

            <StatusTimelineComponent status={outcome.result.status} locale={locale} />

            {outcome.result.status === 'Declined' && outcome.result.decline_reason ? (
              <AppErrorBanner
                tone="danger"
                title={copy.trackDeclineReasonLabel}
                message={<AppBidiText>{outcome.result.decline_reason}</AppBidiText>}
              />
            ) : null}

            <dl className={classes['metaGrid']}>
              {outcome.result.department ? (
                <div className={classes['metaItem']}>
                  <dt className={classes['metaLabel']}>{copy.trackDepartmentLabel}</dt>
                  <dd className={classes['metaValue']}>
                    {getDepartmentLabel(outcome.result.department, locale)}
                  </dd>
                </div>
              ) : null}

              <div className={classes['metaItem']}>
                <dt className={classes['metaLabel']}>{copy.trackCategoryLabel}</dt>
                <dd className={classes['metaValue']}>
                  {outcome.result.category
                    ? getCategoryLabel(outcome.result.category, locale)
                    : copy.trackPendingClassification}
                </dd>
              </div>

              <div className={classes['metaItem']}>
                <dt className={classes['metaLabel']}>{copy.trackCreatedLabel}</dt>
                <dd className={classes['metaValue']}>
                  <AppText size="sm" fw={700} tabularNums>
                    {formatDateTime(outcome.result.created_at, locale)}
                  </AppText>
                </dd>
              </div>

              <div className={classes['metaItem']}>
                <dt className={classes['metaLabel']}>{copy.trackUpdatedLabel}</dt>
                <dd className={classes['metaValue']}>
                  <AppText size="sm" fw={700} tabularNums>
                    {formatDateTime(outcome.result.updated_at, locale)}
                  </AppText>
                </dd>
              </div>
            </dl>
          </div>
        </AppCard>
      ) : null}
    </div>
  );
}
