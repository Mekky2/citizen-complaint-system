'use client';

import { adminPaths } from '@ccs/core';
import {
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  AppEmptyState,
  AppIcon,
  AppSystemStateBanner,
  AppText,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import classes from './StaffGate.module.css';
import { toDevErrorDetails } from './ticketPresentation';

export function AdminNotFoundRendition() {
  return (
    <main className={classes['centerWrap']}>
      <div className={classes['cardBox']}>
        <AppCard
          title="Page Not Found"
          subtitle="404 — Route outside the EG Civic Operations dashboard"
          icon="shieldAlert"
          titleOrder={1}
        >
          <AppEmptyState
            icon="inbox"
            title="Route not found"
            titleOrder={2}
            description="The requested staff dashboard route does not exist in v1 MVP."
          />
          <div className={classes['actions']}>
            <Link href={adminPaths.login()}>
              <AppButton variant="ghost" leftSection={<AppIcon name="lock" size={16} />}>
                Staff Sign In
              </AppButton>
            </Link>
            <Link href={adminPaths.queue()}>
              <AppButton
                variant="primary"
                leftSection={<AppIcon name="layoutDashboard" size={16} />}
              >
                Department Queue
              </AppButton>
            </Link>
          </div>
        </AppCard>
      </div>
    </main>
  );
}

export interface AdminErrorRenditionProps {
  readonly error: Error & { readonly digest?: string | undefined };
  readonly reset: () => void;
}

export function AdminErrorRendition({ error, reset }: AdminErrorRenditionProps) {
  return (
    <main className={classes['centerWrap']}>
      <div className={classes['cardBox']}>
        <AppCard
          title="Dashboard Error"
          subtitle="An unexpected error interrupted this staff view."
          icon="alertCircle"
          titleOrder={1}
        >
          <div className={classes['stack']}>
            <AppSystemStateBanner
              state="failure"
              title="Something went wrong"
              message={error.message || 'An unexpected error occurred while rendering this page.'}
              retryLabel="Try Again"
              onRetry={reset}
            />
            <AppDevErrorDebugger error={toDevErrorDetails(error)} />
          </div>
          <div className={classes['actions']}>
            <Link href={adminPaths.queue()}>
              <AppButton
                variant="secondary"
                leftSection={<AppIcon name="layoutDashboard" size={16} />}
              >
                Return to Department Queue
              </AppButton>
            </Link>
          </div>
        </AppCard>
      </div>
    </main>
  );
}

export function AdminLoadingRendition() {
  return (
    <main className={classes['centerWrap']} aria-busy="true">
      <div className={classes['cardBox']}>
        <AppCard title="Loading Staff Workspace" icon="clock" titleOrder={1}>
          <div className={classes['stack']}>
            <AppSystemStateBanner
              state="bootstrapping"
              title="Preparing dashboard"
              message="Loading staff operational view..."
            />
            <AppText tone="muted" loading skeletonWidth="85%" />
          </div>
        </AppCard>
      </div>
    </main>
  );
}
