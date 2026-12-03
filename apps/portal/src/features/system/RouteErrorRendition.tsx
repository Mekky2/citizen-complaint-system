'use client';

import { portalPaths } from '@ccs/core/routing';
import type { Locale, OperationalState } from '@ccs/core/types';
import {
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppIcon,
  AppSystemStateBanner,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { getPortalCopy } from '../../shared/messages';
import classes from './SystemPages.module.css';

export interface RouteErrorRenditionProps {
  readonly locale: Locale;
  readonly operationalState: OperationalState;
  readonly message: string;
  readonly devError?: AppDevErrorDetails | undefined;
  readonly onReset: () => void;
}

export function RouteErrorRendition({
  locale,
  operationalState,
  message,
  devError,
  onReset,
}: RouteErrorRenditionProps) {
  const copy = getPortalCopy(locale);

  return (
    <div className={classes['root']}>
      <AppCard>
        <div className={classes['skeletonStack']}>
          <AppSystemStateBanner
            state={operationalState}
            title={copy.routeErrorTitle}
            message={message}
            retryLabel={copy.retryLabel}
            onRetry={onReset}
          />
          <AppDevErrorDebugger error={devError} />
          <div className={classes['actions']}>
            <Link href={portalPaths.landing()} className={classes['linkButton']}>
              <AppButton
                variant="secondary"
                size="sm"
                leftSection={<AppIcon name="building" size={14} />}
              >
                {copy.backToHome}
              </AppButton>
            </Link>
          </div>
        </div>
      </AppCard>
    </div>
  );
}
