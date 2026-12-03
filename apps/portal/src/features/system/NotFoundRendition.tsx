'use client';

import { portalPaths } from '@ccs/core/routing';
import type { Locale } from '@ccs/core/types';
import { AppButton, AppEmptyState, AppIcon } from '@ccs/ui/adaptive';
import Link from 'next/link';
import { getPortalCopy } from '../../shared/messages';
import classes from './SystemPages.module.css';

export interface NotFoundRenditionProps {
  readonly locale: Locale;
}

export function NotFoundRendition({ locale }: NotFoundRenditionProps) {
  const copy = getPortalCopy(locale);

  return (
    <div className={classes['root']}>
      <AppEmptyState
        icon="search"
        title={copy.notFoundTitle}
        description={copy.notFoundBody}
        action={
          <div className={classes['actions']}>
            <Link href={portalPaths.landing()} className={classes['linkButton']}>
              <AppButton
                variant="primary"
                size="sm"
                leftSection={<AppIcon name="building" size={14} />}
              >
                {copy.backToHome}
              </AppButton>
            </Link>
            <Link href={portalPaths.track()} className={classes['linkButton']}>
              <AppButton
                variant="secondary"
                size="sm"
                leftSection={<AppIcon name="history" size={14} />}
              >
                {copy.navTrack}
              </AppButton>
            </Link>
          </div>
        }
      />
    </div>
  );
}
