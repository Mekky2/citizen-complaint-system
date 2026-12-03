'use client';

import { adminPaths } from '@ccs/core';
import { AppButton, AppCard, AppErrorBanner, AppIcon, AppText } from '@ccs/ui/adaptive';
import Link from 'next/link';
import classes from './StaffGate.module.css';

export interface StaffGateRenditionProps {
  readonly mode: 'loading' | 'unauthenticated' | 'error' | 'forbidden';
  readonly message?: string | undefined;
  readonly onRetry?: (() => void) | undefined;
  readonly fallbackHref?: string | undefined;
  readonly fallbackLabel?: string | undefined;
}

export function StaffGateRendition({
  mode,
  message,
  onRetry,
  fallbackHref = adminPaths.login(),
  fallbackLabel = 'Go to Staff Sign In',
}: StaffGateRenditionProps) {
  return (
    <div className={classes['centerWrap']}>
      <div className={classes['cardBox']}>
        {mode === 'loading' ? (
          <AppCard title="Verifying Staff Session" icon="clock">
            <AppText tone="muted" loading skeletonWidth="80%" />
          </AppCard>
        ) : mode === 'unauthenticated' ? (
          <AppCard
            title="Staff Authentication Required"
            subtitle="Sign in with your seeded municipal staff account to continue."
            icon="user"
          >
            <AppText tone="muted" size="sm">
              Public registration is disabled. Use your assigned department reviewer or maintenance
              crew credentials.
            </AppText>
            <div className={classes['actions']}>
              <Link href={adminPaths.login()}>
                <AppButton variant="primary" leftSection={<AppIcon name="user" size={16} />}>
                  Sign In
                </AppButton>
              </Link>
            </div>
          </AppCard>
        ) : mode === 'forbidden' ? (
          <AppCard title="Access Outside Assigned Role" icon="shieldAlert">
            <AppErrorBanner
              tone="warning"
              title="Role Scope Restriction"
              message={message ?? 'Your staff role does not have access to this operational view.'}
            />
            <div className={classes['actions']}>
              <Link href={fallbackHref}>
                <AppButton variant="secondary">{fallbackLabel}</AppButton>
              </Link>
            </div>
          </AppCard>
        ) : (
          <AppCard title="Session Verification Failed" icon="alertCircle">
            <AppErrorBanner
              tone="danger"
              title="Unable to verify staff session"
              message={message ?? 'Could not reach the authentication or backend API.'}
              retryLabel={onRetry ? 'Retry' : undefined}
              onRetry={onRetry}
            />
            <div className={classes['actions']}>
              <Link href={adminPaths.login()}>
                <AppButton variant="ghost">Return to Sign In</AppButton>
              </Link>
            </div>
          </AppCard>
        )}
      </div>
    </div>
  );
}
