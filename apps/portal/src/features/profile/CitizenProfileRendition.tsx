'use client';

import { maskNationalId } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { Locale, OperationalState } from '@ccs/core/types';
import {
  AppBidiText,
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppEmptyState,
  AppIcon,
  AppPageHeader,
  AppSystemStateBanner,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import type { CitizenProfile } from '../../lib/schemas';
import { getPortalCopy } from '../../shared/messages';
import classes from './CitizenProfile.module.css';

export type ProfileOutcome =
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
      readonly profile: CitizenProfile;
      readonly operationalState: OperationalState;
      readonly isRefreshing: boolean;
      readonly refreshError?: string | undefined;
      readonly devError?: AppDevErrorDetails | undefined;
    };

export interface CitizenProfileRenditionProps {
  readonly locale: Locale;
  readonly outcome: ProfileOutcome;
  readonly onRetry: () => void;
}

export function CitizenProfileRendition({
  locale,
  outcome,
  onRetry,
}: CitizenProfileRenditionProps) {
  const copy = getPortalCopy(locale);

  return (
    <div className={classes['root']}>
      <AppPageHeader title={copy.profileTitle} subtitle={copy.profileSubtitle} icon="user" />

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
          <AppCard title={copy.profileCardTitle} icon="user">
            <div className={classes['skeletonGrid']}>
              <AppText loading skeletonHeight={54} skeletonWidth="100%" />
              <AppText loading skeletonHeight={54} skeletonWidth="100%" />
              <AppText loading skeletonHeight={54} skeletonWidth="100%" />
              <AppText loading skeletonHeight={54} skeletonWidth="100%" />
            </div>
          </AppCard>
        </>
      ) : null}

      {outcome.kind === 'ready' ? (
        <>
          {outcome.isRefreshing || outcome.operationalState === 'bootstrapping' ? (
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

          <AppCard title={copy.profileCardTitle} icon="user">
            <dl className={classes['fieldGrid']}>
              <div className={classes['fieldItem']}>
                <dt className={classes['fieldHeader']}>
                  <AppIcon name="user" size={14} />
                  <span>{copy.citizenNameLabel}</span>
                </dt>
                <dd className={classes['fieldValue']}>
                  <AppBidiText>{outcome.profile.name}</AppBidiText>
                </dd>
              </div>

              <div className={classes['fieldItem']}>
                <dt className={classes['fieldHeader']}>
                  <AppIcon name="shieldAlert" size={14} />
                  <span>{copy.profileAccountType}</span>
                </dt>
                <dd className={classes['fieldValue']}>{copy.profileCitizenRole}</dd>
              </div>

              <div className={classes['fieldItem']}>
                <dt className={classes['fieldHeader']}>
                  <AppIcon name="phone" size={14} />
                  <span>{copy.registerPhoneLabel}</span>
                </dt>
                <dd className={classes['fieldValue']} dir="ltr">
                  {outcome.profile.phone ?? copy.notProvided}
                </dd>
              </div>

              <div className={classes['fieldItem']}>
                <dt className={classes['fieldHeader']}>
                  <AppIcon name="mail" size={14} />
                  <span>{copy.registerEmailLabel}</span>
                </dt>
                <dd className={classes['fieldValue']} dir="ltr">
                  {outcome.profile.email ?? copy.notProvided}
                </dd>
              </div>

              {outcome.profile.national_id ? (
                <div className={classes['fieldItem']}>
                  <dt className={classes['fieldHeader']}>
                    <AppIcon name="fileText" size={14} />
                    <span>{copy.nationalIdLabel}</span>
                  </dt>
                  <dd className={classes['fieldValue']} dir="ltr">
                    {maskNationalId(outcome.profile.national_id)}
                  </dd>
                </div>
              ) : null}
            </dl>
          </AppCard>

          <AppText size="xs" tone="muted">
            {copy.profileReadOnlyNote}
          </AppText>
        </>
      ) : null}
    </div>
  );
}
