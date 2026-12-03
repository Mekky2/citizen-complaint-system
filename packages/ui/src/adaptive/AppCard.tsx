'use client';

import type { ReactNode } from 'react';
import {
  BaseCard,
  type BaseCardProps,
  BaseIcon,
  type BaseIconName,
  BaseText,
  BaseTitle,
} from '../base';
import classes from './AppCard.module.css';
import { joinClasses } from './classNames';

export type AppCardTone = 'elevated' | 'muted';

const TONE_CLASS_MAP: Record<AppCardTone, string | undefined> = {
  elevated: classes['toneElevated'],
  muted: classes['toneMuted'],
};

export interface AppCardProps {
  children: ReactNode;
  title?: ReactNode | undefined;
  subtitle?: ReactNode | undefined;
  icon?: BaseIconName | ReactNode | undefined;
  actions?: ReactNode | undefined;
  tone?: AppCardTone | undefined;
  padding?: BaseCardProps['padding'] | undefined;
  className?: string | undefined;
}

export function AppCard({
  children,
  title,
  subtitle,
  icon,
  actions,
  tone = 'elevated',
  padding = 'lg',
  className,
}: AppCardProps) {
  const hasHeader =
    title !== undefined || subtitle !== undefined || icon !== undefined || actions !== undefined;

  const renderedIcon =
    typeof icon === 'string' ? <BaseIcon name={icon as BaseIconName} size={18} /> : icon;

  return (
    <BaseCard
      padding={padding}
      withBorder
      className={joinClasses(classes['card'], TONE_CLASS_MAP[tone], className)}
    >
      {hasHeader ? (
        <div className={classes['header']}>
          <div className={classes['headerMeta']}>
            {renderedIcon !== undefined ? (
              <span className={classes['iconBox']}>{renderedIcon}</span>
            ) : null}
            <div className={classes['titleGroup']}>
              {title !== undefined ? (
                <BaseTitle order={4} className={classes['title']}>
                  {title}
                </BaseTitle>
              ) : null}
              {subtitle !== undefined ? (
                <BaseText size="sm" className={classes['subtitle']}>
                  {subtitle}
                </BaseText>
              ) : null}
            </div>
          </div>
          {actions !== undefined ? <div className={classes['actions']}>{actions}</div> : null}
        </div>
      ) : null}
      <div className={classes['body']}>{children}</div>
    </BaseCard>
  );
}
