'use client';

import { formatStaffRole, getDepartmentLabel, type UserProfile } from '@ccs/core';
import { AppButton, AppErrorBanner, AppIcon, AppStatusPill } from '@ccs/ui/adaptive';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import classes from './AdminShell.module.css';

export interface AdminShellProps {
  readonly profile: UserProfile;
  readonly isOnline: boolean;
  readonly onSignOut: () => void;
  readonly signingOut?: boolean | undefined;
  readonly children: ReactNode;
}

function joinClassNames(...parts: ReadonlyArray<string | undefined>): string {
  return parts.filter((part): part is string => Boolean(part)).join(' ');
}

export function AdminShell({
  profile,
  isOnline,
  onSignOut,
  signingOut = false,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const isQueueActive = pathname === '/' || pathname.startsWith('/tickets');
  const isMaintenanceActive = pathname.startsWith('/maintenance');

  const departmentLabel = profile.department_key
    ? getDepartmentLabel(profile.department_key, 'en')
    : profile.department_id;
  const displayName = profile.full_name ?? profile.email ?? 'Staff Operator';

  return (
    <div className={classes['shell']}>
      <header className={classes['topbar']}>
        <div className={classes['topbarInner']}>
          <div className={classes['brandGroup']}>
            <span className={classes['brandIcon']} aria-hidden="true">
              <AppIcon name="building" size={20} />
            </span>
            <div className={classes['brandText']}>
              <h1 className={classes['brandTitle']}>EG Civic Operations</h1>
              <span className={classes['brandSubtitle']}>{departmentLabel} — Staff Operations</span>
            </div>
          </div>

          <nav className={classes['nav']} aria-label="Staff navigation">
            {profile.role === 'reviewer' ? (
              <Link
                href="/"
                className={joinClassNames(
                  classes['navLink'],
                  isQueueActive ? classes['navLinkActive'] : undefined,
                )}
              >
                <AppIcon name="clipboardList" size={16} />
                <span>Department Queue</span>
              </Link>
            ) : null}
            <Link
              href="/maintenance"
              className={joinClassNames(
                classes['navLink'],
                isMaintenanceActive ? classes['navLinkActive'] : undefined,
              )}
            >
              <AppIcon name="wrench" size={16} />
              <span>Maintenance Tasks</span>
            </Link>
          </nav>

          <div className={classes['accountArea']}>
            {!isOnline ? <AppStatusPill tone="danger">Offline</AppStatusPill> : null}
            <div className={classes['profileMeta']}>
              <span className={classes['profileName']}>{displayName}</span>
              <span className={classes['profileRole']}>{formatStaffRole(profile.role, 'en')}</span>
            </div>
            <AppButton
              variant="ghost"
              size="sm"
              loading={signingOut}
              onClick={onSignOut}
              leftSection={<AppIcon name="logOut" size={15} />}
            >
              Sign Out
            </AppButton>
          </div>
        </div>
      </header>

      <main className={classes['main']}>
        {!isOnline ? (
          <div className={classes['offlineNotice']}>
            <AppErrorBanner
              tone="warning"
              title="Browser Offline"
              message="Network connection appears offline. Queue refreshes and state mutations require connectivity."
            />
          </div>
        ) : null}
        {children}
      </main>
    </div>
  );
}
