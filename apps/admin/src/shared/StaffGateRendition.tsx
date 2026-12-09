'use client';

import { adminPaths } from '@ccs/core';
import {
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppIcon,
  AppSystemStateBanner,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import classes from './StaffGate.module.css';

export interface StaffGateRenditionProps {
  readonly mode: 'loading' | 'unauthenticated' | 'error' | 'forbidden';
  readonly message?: string | undefined;
  readonly errorDetails?: AppDevErrorDetails | null | undefined;
  readonly onRetry?: (() => void) | undefined;
  readonly fallbackHref?: string | undefined;
  readonly fallbackLabel?: string | undefined;
}

export function StaffGateRendition({
  mode,
  message,
  errorDetails,
  onRetry,
  fallbackHref = adminPaths.login(),
  fallbackLabel = 'Go to Staff Sign In',
}: StaffGateRenditionProps) {
  return (
    <main className={classes['centerWrap']} aria-busy={mode === 'loading' ? true : undefined}>
      <div className={classes['cardBox']}>
        {mode === 'loading' ? (
          <AppCard title="Verifying Staff Session" icon="clock" titleOrder={1}>
            <div className={classes['stack']}>
              <AppSystemStateBanner
                state="bootstrapping"
                title="Checking credentials"
                message="Verifying Supabase session and staff role permissions..."
              />
              <AppText tone="muted" loading skeletonWidth="80%" />
            </div>
          </AppCard>
        ) : mode === 'unauthenticated' ? (
          <AppCard
            title="Staff Authentication Required"
            subtitle="Sign in with your seeded municipal staff account to continue."
            icon="lock"
            titleOrder={1}
          >
            <AppText tone="muted" size="sm">
              Public registration is disabled. Use your assigned department reviewer or maintenance
              crew credentials.
            </AppText>
            <div className={classes['actions']}>
              <Link href={adminPaths.login()}>
                <AppButton variant="primary" leftSection={<AppIcon name="lock" size={16} />}>
                  Sign In
                </AppButton>
              </Link>
            </div>
          </AppCard>
        ) : mode === 'forbidden' ? (
          <AppCard title="Access Outside Assigned Role" icon="lock" titleOrder={1}>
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
          <AppCard title="Session Verification Failed" icon="alertCircle" titleOrder={1}>
            <div className={classes['stack']}>
              <AppErrorBanner
                tone="danger"
                title="Unable to verify staff session"
                message={message ?? 'Could not reach the authentication or backend API.'}
                retryLabel={onRetry ? 'Retry' : undefined}
                onRetry={onRetry}
              />
              <AppDevErrorDebugger error={errorDetails} />
            </div>
            <div className={classes['actions']}>
              <Link href={adminPaths.login()}>
                <AppButton variant="ghost">Return to Sign In</AppButton>
              </Link>
            </div>
          </AppCard>
        )}
      </div>
    </main>
  );
}
