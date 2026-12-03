'use client';

import { type PortalRoutePath, portalPaths } from '@ccs/core/routing';
import type { Locale } from '@ccs/core/types';
import { AppButton, AppErrorBanner, AppIcon, type AppIconName, AppText } from '@ccs/ui/adaptive';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { getPortalCopy } from './messages';
import classes from './PortalShell.module.css';

export interface PortalNavItem {
  readonly href: PortalRoutePath;
  readonly label: string;
  readonly icon: AppIconName;
}

export interface PortalShellRenditionProps {
  readonly children: ReactNode;
  readonly locale: Locale;
  readonly isOnline: boolean;
  readonly isAuthenticated: boolean;
  readonly citizenDisplayName?: string | undefined;
  readonly activePath: string;
  readonly mobileMenuOpen: boolean;
  readonly onToggleMobileMenu: () => void;
  readonly onCloseMobileMenu: () => void;
  readonly onToggleLocale: () => void;
  readonly onLogout: () => void;
}

function isRouteActive(activePath: string, href: PortalRoutePath): boolean {
  const landingPath = portalPaths.landing();
  if (href === landingPath) {
    return activePath === landingPath;
  }
  return activePath === href || activePath.startsWith(`${href}/`);
}

export function PortalShellRendition({
  children,
  locale,
  isOnline,
  isAuthenticated,
  citizenDisplayName,
  activePath,
  mobileMenuOpen,
  onToggleMobileMenu,
  onCloseMobileMenu,
  onToggleLocale,
  onLogout,
}: PortalShellRenditionProps) {
  const copy = getPortalCopy(locale);

  const navItems: readonly PortalNavItem[] = isAuthenticated
    ? [
        { href: portalPaths.home(), label: copy.navCitizenHome, icon: 'clipboardList' },
        { href: portalPaths.submit(), label: copy.navSubmit, icon: 'plus' },
        { href: portalPaths.track(), label: copy.navTrack, icon: 'history' },
        { href: portalPaths.tickets(), label: copy.navMyTickets, icon: 'fileText' },
        { href: portalPaths.profile(), label: copy.navProfile, icon: 'user' },
      ]
    : [
        { href: portalPaths.landing(), label: copy.navHome, icon: 'building' },
        { href: portalPaths.submit(), label: copy.navSubmit, icon: 'plus' },
        { href: portalPaths.track(), label: copy.navTrack, icon: 'history' },
        { href: portalPaths.tickets(), label: copy.navMyTickets, icon: 'fileText' },
      ];

  return (
    <div className={classes['shell']}>
      <header className={classes['header']}>
        <div className={classes['headerInner']}>
          <Link
            href={portalPaths.landing()}
            className={classes['brandLink']}
            onClick={onCloseMobileMenu}
          >
            <span className={classes['brandMark']} aria-hidden="true">
              <AppIcon name="shieldAlert" size={20} />
            </span>
            <span className={classes['brandText']}>
              <span className={classes['brandTitle']}>{copy.brandTitle}</span>
              <span className={classes['brandSubtitle']}>{copy.brandSubtitle}</span>
            </span>
          </Link>

          <nav className={classes['desktopNav']} aria-label={copy.brandTitle}>
            {navItems.map((item) => {
              const active = isRouteActive(activePath, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${classes['navLink'] ?? ''} ${active ? (classes['navLinkActive'] ?? '') : ''}`.trim()}
                >
                  <AppIcon name={item.icon} size={16} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className={classes['actions']}>
            <AppButton
              variant="ghost"
              size="xs"
              onClick={onToggleLocale}
              leftSection={<AppIcon name="globe" size={14} />}
            >
              {copy.languageToggle}
            </AppButton>

            <div className={classes['authLinks']}>
              {isAuthenticated ? (
                <>
                  {citizenDisplayName ? (
                    <AppText size="xs" fw={600} tone="muted">
                      {citizenDisplayName}
                    </AppText>
                  ) : null}
                  <AppButton
                    variant="secondary"
                    size="xs"
                    onClick={onLogout}
                    leftSection={<AppIcon name="logOut" size={14} />}
                  >
                    {copy.navLogout}
                  </AppButton>
                </>
              ) : (
                <>
                  <Link href={portalPaths.login()} className={classes['navLink']}>
                    {copy.navLogin}
                  </Link>
                  <Link
                    href={portalPaths.register()}
                    className={`${classes['navLink'] ?? ''} ${classes['navLinkActive'] ?? ''}`.trim()}
                  >
                    {copy.navRegister}
                  </Link>
                </>
              )}
            </div>

            <div className={classes['mobileMenuToggle']}>
              <AppButton
                variant="secondary"
                size="xs"
                onClick={onToggleMobileMenu}
                aria-label={mobileMenuOpen ? copy.menuCloseLabel : copy.menuOpenLabel}
              >
                <AppIcon name={mobileMenuOpen ? 'x' : 'menu'} size={18} />
              </AppButton>
            </div>
          </div>
        </div>

        {mobileMenuOpen ? (
          <nav className={classes['mobilePanel']} aria-label={copy.brandTitle}>
            {navItems.map((item) => {
              const active = isRouteActive(activePath, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onCloseMobileMenu}
                  className={`${classes['navLink'] ?? ''} ${active ? (classes['navLinkActive'] ?? '') : ''}`.trim()}
                >
                  <AppIcon name={item.icon} size={16} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <hr className={classes['mobileDivider']} />
            {isAuthenticated ? (
              <AppButton
                variant="secondary"
                size="sm"
                fullWidth
                onClick={() => {
                  onCloseMobileMenu();
                  onLogout();
                }}
                leftSection={<AppIcon name="logOut" size={16} />}
              >
                {copy.navLogout}
              </AppButton>
            ) : (
              <>
                <Link
                  href={portalPaths.login()}
                  onClick={onCloseMobileMenu}
                  className={classes['navLink']}
                >
                  {copy.navLogin}
                </Link>
                <Link
                  href={portalPaths.register()}
                  onClick={onCloseMobileMenu}
                  className={`${classes['navLink'] ?? ''} ${classes['navLinkActive'] ?? ''}`.trim()}
                >
                  {copy.navRegister}
                </Link>
              </>
            )}
          </nav>
        ) : null}
      </header>

      {!isOnline ? (
        <div className={classes['offlineWrap']}>
          <AppErrorBanner tone="warning" title={copy.offlineTitle} message={copy.offlineBanner} />
        </div>
      ) : null}

      <main className={classes['main']}>{children}</main>

      <footer className={classes['footer']}>
        <div className={classes['footerInner']}>
          <AppText size="sm" tone="muted">
            {copy.footerNote}
          </AppText>
          <div className={classes['footerLinks']}>
            <Link href={portalPaths.submit()} className={classes['footerLink']}>
              {copy.navSubmit}
            </Link>
            <Link href={portalPaths.track()} className={classes['footerLink']}>
              {copy.navTrack}
            </Link>
            <Link href={portalPaths.tickets()} className={classes['footerLink']}>
              {copy.navMyTickets}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
