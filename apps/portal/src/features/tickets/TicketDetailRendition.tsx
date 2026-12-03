'use client';

import { formatDateTime, formatNumber, formatTicketStatus, getGoogleMapsUrl } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { TicketDetail } from '@ccs/core/schemas';
import { getCategoryLabel, getDepartmentLabel } from '@ccs/core/taxonomy';
import type { Locale, OperationalState } from '@ccs/core/types';
import {
  AppBadge,
  AppBidiText,
  AppButton,
  AppCard,
  AppCopyButton,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppEmptyState,
  AppErrorBanner,
  AppIcon,
  AppStatusPill,
  AppSystemStateBanner,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { getPortalCopy } from '../../shared/messages';
import { StatusTimelineComponent } from '../../shared/StatusTimelineComponent';
import { TICKET_STATUS_TONE_MAP } from '../../shared/statusMeta';
import { MapPinFieldComponent } from '../complaint-submit/MapPinFieldComponent';
import classes from './CitizenTickets.module.css';

export type TicketDetailOutcome =
  | { readonly kind: 'unauthenticated' }
  | { readonly kind: 'not-found' }
  | { readonly kind: 'loading'; readonly operationalState: OperationalState }
  | {
      readonly kind: 'error';
      readonly operationalState: OperationalState;
      readonly message: string;
      readonly devError?: AppDevErrorDetails | undefined;
    }
  | {
      readonly kind: 'ready';
      readonly ticket: TicketDetail;
      readonly operationalState: OperationalState;
      readonly isRefreshing: boolean;
      readonly refreshError?: string | undefined;
      readonly devError?: AppDevErrorDetails | undefined;
    };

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
            title={`${copy.detailHeadingPrefix} ${outcome.ticket.ticket_id}`}
            subtitle={getDepartmentLabel(outcome.ticket.department, locale)}
            icon="fileText"
            actions={
              <div className={classes['badgesRow']}>
                <AppCopyButton
                  value={outcome.ticket.ticket_id}
                  copyLabel={copy.copyTicketId}
                  copiedLabel={copy.copiedTicketId}
                  label={copy.copyTicketId}
                />
                <AppStatusPill tone={TICKET_STATUS_TONE_MAP[outcome.ticket.status]}>
                  {formatTicketStatus(outcome.ticket.status, locale)}
                </AppStatusPill>
              </div>
            }
          >
            <div className={classes['detailStack']}>
              <StatusTimelineComponent status={outcome.ticket.status} locale={locale} />

              {outcome.ticket.status === 'Pending' ? (
                <AppErrorBanner tone="info" message={copy.detailPendingReviewNotice} />
              ) : null}

              {outcome.ticket.status === 'Declined' && outcome.ticket.decline_reason ? (
                <AppErrorBanner
                  tone="danger"
                  title={copy.trackDeclineReasonLabel}
                  message={<AppBidiText>{outcome.ticket.decline_reason}</AppBidiText>}
                />
              ) : null}
            </div>
          </AppCard>

          <div className={classes['detailGrid']}>
            <div className={classes['detailStack']}>
              <AppCard title={copy.detailDescriptionTitle} icon="fileText">
                <div className={classes['detailStack']}>
                  <AppText size="sm">
                    <AppBidiText block>{outcome.ticket.description}</AppBidiText>
                  </AppText>

                  <dl className={classes['metaGrid']}>
                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackDepartmentLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {getDepartmentLabel(outcome.ticket.department, locale)}
                      </dd>
                    </div>

                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackCategoryLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {outcome.ticket.category
                          ? getCategoryLabel(outcome.ticket.category, locale)
                          : copy.trackPendingClassification}
                      </dd>
                    </div>

                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackCreatedLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {formatDateTime(outcome.ticket.created_at, locale)}
                      </dd>
                    </div>

                    <div className={classes['metaItem']}>
                      <dt className={classes['metaLabel']}>{copy.trackUpdatedLabel}</dt>
                      <dd className={classes['metaValue']}>
                        {formatDateTime(outcome.ticket.updated_at, locale)}
                      </dd>
                    </div>
                  </dl>
                </div>
              </AppCard>

              <AppCard title={copy.detailAuditTitle} icon="history">
                {outcome.ticket.audit_log.length > 0 ? (
                  <ol className={classes['auditList']}>
                    {[...outcome.ticket.audit_log].reverse().map((entry, idx) => (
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
                    href={getGoogleMapsUrl(
                      outcome.ticket.location.lat,
                      outcome.ticket.location.lon,
                    )}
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
                      lat: outcome.ticket.location.lat,
                      lon: outcome.ticket.location.lon,
                    }}
                    autoLocate={false}
                  />
                  {outcome.ticket.location.address_text ? (
                    <AppText size="sm" tone="muted">
                      <AppBidiText>{outcome.ticket.location.address_text}</AppBidiText>
                    </AppText>
                  ) : null}
                </div>
              </AppCard>

              {outcome.ticket.attachments.length > 0 ? (
                <AppCard title={copy.detailAttachmentsTitle} icon="image">
                  <ul className={classes['attachmentList']}>
                    {outcome.ticket.attachments.map((attachment, idx) => (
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
