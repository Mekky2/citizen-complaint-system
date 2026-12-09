'use client';

import { formatDateTime, formatNumber, formatTicketStatus, getGoogleMapsUrl } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { TicketDetail } from '@ccs/core/schemas';
import { getCategoryLabel, getDepartmentLabel } from '@ccs/core/taxonomy';
import type { Locale } from '@ccs/core/types';
import {
  AppBadge,
  AppBidiText,
  AppButton,
  AppCard,
  AppCopyButton,
  AppDevErrorDebugger,
  AppEmptyState,
  AppErrorBanner,
  AppIcon,
  AppStatusPill,
  AppSystemStateBanner,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { getPortalCopy } from '../../shared/messages';
import type { QueryOutcome } from '../../shared/queryOutcome';
import { StatusTimelineComponent } from '../../shared/StatusTimelineComponent';
import { TICKET_STATUS_TONE_MAP } from '../../shared/statusMeta';
import { MapPinFieldComponent } from '../complaint-submit/MapPinFieldComponent';
import classes from './CitizenTickets.module.css';

export type TicketDetailOutcome = QueryOutcome<TicketDetail> | { readonly kind: 'not-found' };

export interface TicketDetailRenditionProps {
  readonly locale: Locale;
  readonly outcome: TicketDetailOutcome;
  readonly onRetry: () => void;
}

export function TicketDetailRendition({ locale, outcome, onRetry }: TicketDetailRenditionProps) {
  const copy = getPortalCopy(locale);

  return (
    <div className={classes['root']}>
      <Link href={portalPaths.tickets()} className={classes['backLink']}>
        <AppIcon name={locale === 'ar' ? 'arrowRight' : 'arrowLeft'} size={16} />
        <span>{copy.backToTickets}</span>
      </Link>

      {outcome.kind === 'unauthenticated' ? (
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
      ) : null}

      {outcome.kind === 'not-found' ? (
        <AppEmptyState
          icon="search"
          title={copy.trackNotFoundTitle}
          description={copy.trackNotFoundBody}
        />
      ) : null}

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
            <AppText loading skeletonHeight={120} skeletonWidth="100%" />
            <AppText loading skeletonHeight={180} skeletonWidth="100%" />
          </div>
        </>
      ) : null}

      {outcome.kind === 'ready' ? (
        <>
          {outcome.isRefreshing ? (
            <AppSystemStateBanner state={outcome.operationalState} message={copy.refreshingData} />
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
          <AppCard
            title={`${copy.detailHeadingPrefix} ${outcome.data.ticket_id}`}
            subtitle={getDepartmentLabel(outcome.data.department, locale)}
            icon="fileText"
            actions={
              <div className={classes['badgesRow']}>
                <AppCopyButton
                  value={outcome.data.ticket_id}
                  copyLabel={copy.copyTicketId}
                  copiedLabel={copy.copiedTicketId}
                  label={copy.copyTicketId}
                />
                <AppStatusPill tone={TICKET_STATUS_TONE_MAP[outcome.data.status]}>
                  {formatTicketStatus(outcome.data.status, locale)}
                </AppStatusPill>
              </div>
            }
          >
            <div className={classes['detailStack']}>
              <StatusTimelineComponent status={outcome.data.status} locale={locale} />

              {outcome.data.status === 'Pending' ? (
                <AppErrorBanner tone="info" message={copy.detailPendingReviewNotice} />
              ) : null}

              {outcome.data.status === 'Declined' && outcome.data.decline_reason ? (
                <AppErrorBanner
                  tone="danger"
                  title={copy.trackDeclineReasonLabel}
                  message={<AppBidiText>{outcome.data.decline_reason}</AppBidiText>}
                />
              ) : null}
            </div>
          </AppCard>

          <div className={classes['detailGrid']}>
            <div className={classes['detailStack']}>
              <AppCard title={copy.detailDescriptionTitle} icon="fileText">
                <div className={classes['detailStack']}>
                  <AppText size="sm">
                    <AppBidiText block>{outcome.data.description}</AppBidiText>
                  </AppText>

                  <dl className={classes['metaGrid']}>
                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackDepartmentLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {getDepartmentLabel(outcome.data.department, locale)}
                      </dd>
                    </div>

                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackCategoryLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {outcome.data.category
                          ? getCategoryLabel(outcome.data.category, locale)
                          : copy.trackPendingClassification}
                      </dd>
                    </div>

                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackCreatedLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {formatDateTime(outcome.data.created_at, locale)}
                      </dd>
                    </div>

                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackUpdatedLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {formatDateTime(outcome.data.updated_at, locale)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </AppCard>

              <AppCard title={copy.detailAuditTitle} icon="history">
                {outcome.data.audit_log.length > 0 ? (
                  <ol className={classes['auditList']}>
                    {[...outcome.data.audit_log].reverse().map((entry, idx) => (
                      <li
                        key={entry.id ?? `${entry.created_at}-${idx}`}
                        className={classes['auditItem']}
                      >
                        <span className={classes['auditDot']} aria-hidden="true" />
                        <div className={classes['auditContent']}>
                          <AppText size="sm" fw={700}>
                            {formatTicketStatus(entry.to_status, locale)}
                          </AppText>
                          <AppText size="xs" tone="muted" tabularNums>
                            {formatDateTime(entry.created_at, locale)}
                          </AppText>
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <AppText size="sm" tone="muted">
                    {copy.detailNoAudit}
                  </AppText>
                )}
              </AppCard>
            </div>

            <div className={classes['detailStack']}>
              <AppCard
                title={copy.detailLocationTitle}
                icon="mapPin"
                actions={
                  <a
                    href={getGoogleMapsUrl(outcome.data.location.lat, outcome.data.location.lon)}
                    target="_blank"
                    rel="noreferrer"
                    className={classes['backLink']}
                  >
                    <span>{copy.detailOpenMaps}</span>
                    <AppIcon name="externalLink" size={14} />
                  </a>
                }
              >
                <div className={classes['detailStack']}>
                  <MapPinFieldComponent
                    locale={locale}
                    value={{
                      lat: outcome.data.location.lat,
                      lon: outcome.data.location.lon,
                    }}
                    autoLocate={false}
                  />
                  {outcome.data.location.address_text ? (
                    <AppText size="sm" tone="muted">
                      <AppBidiText>{outcome.data.location.address_text}</AppBidiText>
                    </AppText>
                  ) : null}
                </div>
              </AppCard>

              {outcome.data.attachments.length > 0 ? (
                <AppCard title={copy.detailAttachmentsTitle} icon="image">
                  <ul className={classes['attachmentList']}>
                    {outcome.data.attachments.map((attachment, idx) => (
                      <li
                        key={attachment.id ?? attachment.object_key}
                        className={classes['attachmentRow']}
                      >
                        <AppText size="sm" fw={600}>
                          {`${copy.detailAttachmentsTitle} #${formatNumber(idx + 1, locale)}`}
                        </AppText>
                        <AppBadge tone="neutral">{attachment.mime_type}</AppBadge>
                      </li>
                    ))}
                  </ul>
                </AppCard>
              ) : null}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
