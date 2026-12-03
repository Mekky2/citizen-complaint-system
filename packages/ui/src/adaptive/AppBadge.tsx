'use client';

import type { ReactNode } from 'react';
import { BaseBadge, type BaseBadgeProps } from '../base';
import classes from './AppBadge.module.css';
import { joinClasses } from './classNames';

export type AppTone = 'neutral' | 'info' | 'warning' | 'danger' | 'success' | 'brand';

const TONE_CLASS_MAP: Record<AppTone, string | undefined> = {
  neutral: classes['toneNeutral'],
  info: classes['toneInfo'],
  warning: classes['toneWarning'],
  danger: classes['toneDanger'],
  success: classes['toneSuccess'],
  brand: classes['toneBrand'],
};

export interface AppBadgeProps {
  children: ReactNode;
  tone?: AppTone | undefined;
  size?: BaseBadgeProps['size'] | undefined;
  leftSection?: ReactNode | undefined;
  className?: string | undefined;
}

export function AppBadge({
  children,
  tone = 'neutral',
  size = 'sm',
  leftSection,
  className,
}: AppBadgeProps) {
  return (
    <BaseBadge
      variant="light"
      radius="xl"
      size={size}
      {...(leftSection !== undefined ? { leftSection } : {})}
      className={joinClasses(classes['pill'], TONE_CLASS_MAP[tone], className)}
    >
      {children}
    </BaseBadge>
  );
}

export interface AppStatusPillProps {
  children: ReactNode;
  tone?: AppTone | undefined;
  withDot?: boolean | undefined;
  className?: string | undefined;
}

export function AppStatusPill({
  children,
  tone = 'neutral',
  withDot = true,
  className,
}: AppStatusPillProps) {
  return (
    <span className={joinClasses(classes['pill'], TONE_CLASS_MAP[tone], className)}>
      {withDot ? <span className={classes['dot']} aria-hidden="true" /> : null}
      <span>{children}</span>
    </span>
  );
}
