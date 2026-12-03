'use client';

import type { Locale, OperationalState } from '@ccs/core/types';
import { AppCard, AppSystemStateBanner, AppText } from '@ccs/ui/adaptive';
import { getPortalCopy } from '../../shared/messages';
import classes from './SystemPages.module.css';

export interface RouteLoadingRenditionProps {
  readonly locale: Locale;
  readonly operationalState: OperationalState;
}

export function RouteLoadingRendition({ locale, operationalState }: RouteLoadingRenditionProps) {
  const copy = getPortalCopy(locale);

  return (
    <div className={classes['root']}>
      <AppSystemStateBanner state={operationalState} message={copy.loadingData} />
      <AppCard>
        <div className={classes['skeletonStack']}>
          <AppText loading skeletonHeight={28} skeletonWidth="45%" />
          <AppText loading skeletonHeight={84} skeletonWidth="100%" />
          <AppText loading skeletonHeight={84} skeletonWidth="100%" />
        </div>
      </AppCard>
    </div>
  );
}
