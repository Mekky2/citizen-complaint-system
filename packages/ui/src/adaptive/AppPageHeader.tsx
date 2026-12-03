'use client';

import type { ReactNode } from 'react';
import { BaseIcon, type BaseIconName, BaseText, BaseTitle } from '../base';
import classes from './AppPageHeader.module.css';
import { joinClasses } from './classNames';

export interface AppPageHeaderProps {
  title: ReactNode;
  subtitle?: ReactNode | undefined;
  icon?: BaseIconName | undefined;
  actions?: ReactNode | undefined;
  breadcrumb?: ReactNode | undefined;
  className?: string | undefined;
}

export function AppPageHeader({
  title,
  subtitle,
  icon,
  actions,
  breadcrumb,
  className,
}: AppPageHeaderProps) {
  return (
    <header className={joinClasses(classes['header'], className)}>
      <div className={classes['leading']}>
        {breadcrumb !== undefined ? <div>{breadcrumb}</div> : null}
        <div className={classes['titleRow']}>
          {icon !== undefined ? (
            <span className={classes['iconBadge']} aria-hidden="true">
              <BaseIcon name={icon} size={20} />
            </span>
          ) : null}
          <BaseTitle order={2} className={classes['title']}>
            {title}
          </BaseTitle>
        </div>
        {subtitle !== undefined ? (
          <BaseText size="sm" className={classes['subtitle']}>
            {subtitle}
          </BaseText>
        ) : null}
      </div>
      {actions !== undefined ? <div className={classes['actions']}>{actions}</div> : null}
    </header>
  );
}
