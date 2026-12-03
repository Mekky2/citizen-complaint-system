'use client';

import type { ComponentType, ReactNode } from 'react';
import {
  BaseActionIcon,
  BaseAppShell,
  BaseAppShellHeader,
  BaseAppShellMain,
  BaseAppShellNavbar,
  BaseAppShellSection,
  BaseAvatar,
  BaseBurger,
  BaseDrawer,
  BaseIcon,
  type BaseIconName,
  BaseNavLink,
  BaseScrollArea,
  useBaseDisclosure,
} from '../base';
import { AppStatusPill } from './AppBadge';
import classes from './AppSidebarShell.module.css';
import { joinClasses } from './classNames';
import { deriveInitials } from './initials';

export interface AppSidebarNavItem {
  readonly key: string;
  readonly label: ReactNode;
  readonly href?: string | undefined;
  readonly icon?: BaseIconName | undefined;
  readonly badgeCount?: number | undefined;
  readonly active?: boolean | undefined;
  readonly onClick?: (() => void) | undefined;
}

export interface AppSidebarNavLinkComponentProps {
  readonly href: string;
  readonly className?: string | undefined;
  readonly onClick?: (() => void) | undefined;
  readonly children: ReactNode;
}

export interface AppSidebarShellProps {
  readonly brandTitle: ReactNode;
  readonly brandSubtitle?: ReactNode | undefined;
  readonly brandIcon?: BaseIconName | undefined;
  readonly navItems: ReadonlyArray<AppSidebarNavItem>;
  readonly linkComponent?: ComponentType<AppSidebarNavLinkComponentProps> | undefined;
  readonly provenanceSlot?: ReactNode | undefined;
  readonly departmentTitle: ReactNode;
  readonly scopeLabel?: ReactNode | undefined;
  readonly operatorName: ReactNode;
  readonly operatorRole?: ReactNode | undefined;
  readonly operatorInitials?: string | undefined;
  readonly isOnline?: boolean | undefined;
  readonly offlineLabel?: ReactNode | undefined;
  readonly headerActions?: ReactNode | undefined;
  readonly banner?: ReactNode | undefined;
  readonly children: ReactNode;
  readonly className?: string | undefined;
}

export function AppSidebarShell({
  brandTitle,
  brandSubtitle,
  brandIcon = 'building',
  navItems,
  linkComponent: LinkComponent,
  provenanceSlot,
  departmentTitle,
  scopeLabel,
  operatorName,
  operatorRole,
  operatorInitials,
  isOnline = true,
  offlineLabel = 'Offline',
  headerActions,
  banner,
  children,
  className,
}: AppSidebarShellProps) {
  const [drawerOpened, { toggle: toggleDrawer, close: closeDrawer }] = useBaseDisclosure(false);
  const resolvedInitials = deriveInitials(operatorName, operatorInitials);

  const renderNavItem = (item: AppSidebarNavItem) => {
    const isActive = item.active === true;
    const itemClassName = joinClasses(
      classes['navItem'],
      isActive ? classes['navItemActive'] : undefined,
    );
    const leftSection =
      item.icon !== undefined ? <BaseIcon name={item.icon} size={18} /> : undefined;
    const rightSection =
      item.badgeCount !== undefined ? (
        <span
          className={joinClasses(
            classes['navBadge'],
            isActive ? classes['navBadgeActive'] : undefined,
          )}
        >
          {item.badgeCount}
        </span>
      ) : undefined;

    const handleClick = () => {
      item.onClick?.();
      closeDrawer();
    };

    if (item.href !== undefined && LinkComponent !== undefined) {
      return (
        <BaseNavLink
          key={item.key}
          renderRoot={(rootProps) => (
            <LinkComponent
              href={item.href ?? '#'}
              className={joinClasses(
                typeof rootProps['className'] === 'string' ? rootProps['className'] : undefined,
                itemClassName,
              )}
              onClick={handleClick}
            >
              {rootProps['children'] as ReactNode}
            </LinkComponent>
          )}
          label={item.label}
          active={isActive}
          noWrap
          {...(leftSection !== undefined ? { leftSection } : {})}
          {...(rightSection !== undefined ? { rightSection } : {})}
        />
      );
    }

    if (item.href !== undefined) {
      return (
        <BaseNavLink
          key={item.key}
          component="a"
          href={item.href}
          label={item.label}
          active={isActive}
          noWrap
          onClick={handleClick}
          classNames={{ root: itemClassName }}
          {...(leftSection !== undefined ? { leftSection } : {})}
          {...(rightSection !== undefined ? { rightSection } : {})}
        />
      );
    }

    return (
      <BaseNavLink
        key={item.key}
        component="button"
        type="button"
        label={item.label}
        active={isActive}
        noWrap
        onClick={handleClick}
        classNames={{ root: itemClassName }}
        {...(leftSection !== undefined ? { leftSection } : {})}
        {...(rightSection !== undefined ? { rightSection } : {})}
      />
    );
  };

  const renderSidebarBody = (showMobileClose: boolean) => (
    <div className={classes['sidebarBody']}>
      <div className={classes['brandBar']}>
        <div className={classes['brandLockup']}>
          <span className={classes['brandIcon']} aria-hidden="true">
            <BaseIcon name={brandIcon} size={20} />
          </span>
          <div className={classes['brandText']}>
            <span className={classes['brandTitle']}>{brandTitle}</span>
            {brandSubtitle !== undefined ? (
              <span className={classes['brandSubtitle']}>{brandSubtitle}</span>
            ) : null}
          </div>
        </div>
        {showMobileClose ? (
          <BaseActionIcon
            variant="subtle"
            size="md"
            onClick={closeDrawer}
            aria-label="Close navigation menu"
          >
            <BaseIcon name="x" size={18} />
          </BaseActionIcon>
        ) : null}
      </div>

      <BaseAppShellSection grow className={classes['navScroll']}>
        <BaseScrollArea h="100%">
          <nav className={classes['navList']} aria-label="Primary navigation">
            {navItems.map(renderNavItem)}
          </nav>
        </BaseScrollArea>
      </BaseAppShellSection>

      {provenanceSlot !== undefined ? (
        <div className={classes['provenanceFooter']}>{provenanceSlot}</div>
      ) : null}
    </div>
  );

  return (
    <BaseAppShell
      layout="alt"
      navbar={{ width: 256, breakpoint: 'lg', collapsed: { mobile: true } }}
      header={{ height: 64 }}
      padding={0}
      withBorder
      classNames={{
        root: joinClasses(classes['shellRoot'], className),
        navbar: classes['navbar'],
        header: classes['header'],
        main: classes['main'],
      }}
    >
      <BaseAppShellNavbar>{renderSidebarBody(false)}</BaseAppShellNavbar>

      <BaseAppShellHeader>
        <div className={classes['headerInner']}>
          <div className={classes['headerLeading']}>
            <BaseBurger
              opened={drawerOpened}
              onClick={toggleDrawer}
              hiddenFrom="lg"
              size="sm"
              aria-label="Toggle navigation menu"
            />
            <span className={classes['departmentTitle']}>{departmentTitle}</span>
            {scopeLabel !== undefined ? (
              <>
                <span className={classes['headerSeparator']} aria-hidden="true">
                  |
                </span>
                <span className={classes['scopeLabel']}>{scopeLabel}</span>
              </>
            ) : null}
          </div>

          <div className={classes['headerEnd']}>
            {!isOnline ? <AppStatusPill tone="danger">{offlineLabel}</AppStatusPill> : null}
            <div className={classes['operatorMeta']}>
              <span className={classes['operatorName']}>{operatorName}</span>
              {operatorRole !== undefined ? (
                <span className={classes['operatorRole']}>{operatorRole}</span>
              ) : null}
            </div>
            <BaseAvatar radius="xl" size={36} classNames={{ root: classes['avatar'] }}>
              {resolvedInitials}
            </BaseAvatar>
            {headerActions}
          </div>
        </div>
      </BaseAppShellHeader>

      <BaseDrawer
        opened={drawerOpened}
        onClose={closeDrawer}
        hiddenFrom="lg"
        size="var(--ccs-sidebar-width)"
        padding={0}
        withCloseButton={false}
        aria-label="Navigation drawer"
      >
        {renderSidebarBody(true)}
      </BaseDrawer>

      <BaseAppShellMain>
        <div className={joinClasses('ccs-container', classes['mainInner'])}>
          {banner}
          {children}
        </div>
      </BaseAppShellMain>
    </BaseAppShell>
  );
}
