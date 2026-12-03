'use client';

import type { ReactNode } from 'react';
import {
  BaseEmptyState,
  BaseIcon,
  type BaseIconName,
  BasePaper,
  BaseText,
  BaseTitle,
} from '../base';
import classes from './AppEmptyState.module.css';
import { joinClasses } from './classNames';

export interface AppEmptyStateProps {
  title: ReactNode;
  description?: ReactNode | undefined;
  icon?: BaseIconName | undefined;
  action?: ReactNode | undefined;
  className?: string | undefined;
}

export function AppEmptyState({
  title,
  description,
  icon = 'inbox',
  action,
  className,
}: AppEmptyStateProps) {
  return (
    <BasePaper className={joinClasses(classes['root'], className)}>
      <BaseEmptyState
        icon={
          <span className={classes['iconCircle']}>
            <BaseIcon name={icon} size={22} />
          </span>
        }
        title={
          <BaseTitle order={4} className={classes['title']}>
            {title}
          </BaseTitle>
        }
        {...(description !== undefined
          ? {
              description: (
                <BaseText component="span" size="sm" className={classes['description']}>
                  {description}
                </BaseText>
              ),
            }
          : {})}
      >
        {action}
      </BaseEmptyState>
    </BasePaper>
  );
}
