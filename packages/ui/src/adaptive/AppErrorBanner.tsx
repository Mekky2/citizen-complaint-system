'use client';

import type { ReactNode } from 'react';
import { BaseAlert, BaseIcon, type BaseIconName, BaseText } from '../base';
import { AppButton } from './AppButton';
import classes from './AppErrorBanner.module.css';
import { joinClasses } from './classNames';

export type AppBannerTone = 'danger' | 'warning' | 'info';

const TONE_CLASS_MAP: Record<AppBannerTone, string | undefined> = {
  danger: classes['toneDanger'],
  warning: classes['toneWarning'],
  info: classes['toneInfo'],
};

const TONE_ICON_MAP: Record<AppBannerTone, BaseIconName> = {
  danger: 'alertCircle',
  warning: 'alertTriangle',
  info: 'info',
};

export interface AppErrorBannerProps {
  title?: ReactNode | undefined;
  message?: ReactNode | undefined;
  children?: ReactNode | undefined;
  tone?: AppBannerTone | undefined;
  retryLabel?: ReactNode | undefined;
  onRetry?: (() => void) | undefined;
  retrying?: boolean | undefined;
  className?: string | undefined;
}

export function AppErrorBanner({
  title,
  message,
  children,
  tone = 'danger',
  retryLabel,
  onRetry,
  retrying = false,
  className,
}: AppErrorBannerProps) {
  return (
    <BaseAlert
      variant="light"
      icon={<BaseIcon name={TONE_ICON_MAP[tone]} size={18} />}
      {...(title !== undefined ? { title } : {})}
      className={joinClasses(classes['banner'], TONE_CLASS_MAP[tone], className)}
    >
      <div className={classes['content']}>
        <div className={classes['message']}>
          {message !== undefined ? <BaseText size="sm">{message}</BaseText> : null}
          {children}
        </div>
        {onRetry !== undefined && retryLabel !== undefined ? (
          <AppButton
            variant="secondary"
            size="xs"
            loading={retrying}
            onClick={onRetry}
            leftSection={<BaseIcon name="refresh" size={14} />}
          >
            {retryLabel}
          </AppButton>
        ) : null}
      </div>
    </BaseAlert>
  );
}
