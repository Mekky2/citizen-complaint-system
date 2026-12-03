'use client';

import {
  adminPaths,
  defineStaffAbility,
  formatStaffRole,
  getDepartmentLabel,
  type UserProfile,
} from '@ccs/core';
import {
  AppButton,
  AppErrorBanner,
  AppIcon,
  type AppSidebarNavItem,
  type AppSidebarNavLinkComponentProps,
  AppSidebarShell,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import classes from './AdminShell.module.css';

export interface AdminShellProps {
  readonly profile: UserProfile;
  readonly isOnline: boolean;
  readonly onSignOut: () => void;
  readonly signingOut?: boolean | undefined;
  readonly openQueueCount?: number | undefined;
  readonly maintenanceCount?: number | undefined;
  readonly children: ReactNode;
}

function AdminNavLink({ href, className, onClick, children }: AppSidebarNavLinkComponentProps) {
  return (
    <Link
      href={href}
      {...(className !== undefined ? { className } : {})}
      {...(onClick !== undefined ? { onClick } : {})}
    >
      {children}
    </Link>
  );
}

export function AdminShell({
  profile,
  isOnline,
  onSignOut,
  signingOut = false,
  openQueueCount,
  maintenanceCount,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const queuePath = adminPaths.queue();
  const ticketsPath = adminPaths.tickets();
  const maintenancePath = adminPaths.maintenance();

  const isMaintenanceActive =
    pathname === maintenancePath || pathname.startsWith(`${maintenancePath}/`);
  const isTicketDetailActive = pathname === ticketsPath || pathname.startsWith(`${ticketsPath}/`);
  const isQueueActive = pathname === queuePath;

  const departmentLabel = profile.department_key
    ? getDepartmentLabel(profile.department_key, 'en')
    : profile.department_id;
  const displayName = profile.full_name ?? profile.email ?? 'Staff Operator';

  const ability = defineStaffAbility(profile);
  const navItems: AppSidebarNavItem[] = [];

  if (ability.can('read', 'DepartmentQueue')) {
    navItems.push({
      key: 'queue',
      label: 'Department Queue',
      href: queuePath,
      icon: 'layoutDashboard',
      active: isQueueActive,
      ...(openQueueCount !== undefined ? { badgeCount: openQueueCount } : {}),
    });
  }

  if (ability.can('read', 'Ticket')) {
    navItems.push({
      key: 'ticket-detail',
      label: 'Report Details & Approval',
      href: ticketsPath,
      icon: 'clipboardCheck',
      active: isTicketDetailActive,
    });
  }

  if (ability.can('read', 'MaintenanceTask')) {
    navItems.push({
      key: 'maintenance',
      label: 'Maintenance Tasks',
      href: maintenancePath,
      icon: 'hardHat',
      active: isMaintenanceActive,
      ...(maintenanceCount !== undefined ? { badgeCount: maintenanceCount } : {}),
    });
  }

  const provenanceSlot = (
    <div className={classes['provenanceCard']}>
      <span className={classes['provenanceIcon']} aria-hidden="true">
        <AppIcon name="shieldCheck" size={20} />
      </span>
      <div className={classes['provenanceText']}>
        <span className={classes['provenanceTitle']}>Human-in-the-Loop</span>
        <span className={classes['provenanceSubtitle']}>AI suggests, the officer decides</span>
      </div>
    </div>
  );

  const headerActions = (
    <AppButton
      variant="ghost"
      size="sm"
      loading={signingOut}
      onClick={onSignOut}
      leftSection={<AppIcon name="logOut" size={15} />}
    >
      Sign Out
    </AppButton>
  );

  const banner = !isOnline ? (
    <AppErrorBanner
      tone="warning"
      title="Browser Offline"
      message="Network connection appears offline. Queue refreshes and state mutations require connectivity."
    />
  ) : undefined;

  return (
    <AppSidebarShell
      brandTitle="EG Civic Operations"
      brandSubtitle="SMART CIVIC OPS • MVP"
      brandIcon="building"
      navItems={navItems}
      linkComponent={AdminNavLink}
      provenanceSlot={provenanceSlot}
      departmentTitle={departmentLabel}
      scopeLabel="Isolated department scope"
      operatorName={displayName}
      operatorRole={formatStaffRole(profile.role, 'en')}
      isOnline={isOnline}
      offlineLabel="Offline"
      headerActions={headerActions}
      banner={banner}
    >
      {children}
    </AppSidebarShell>
  );
}
