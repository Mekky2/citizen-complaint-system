'use client';

import type { ReactNode } from 'react';
import { BaseAlert } from '../base';
import { AppButton } from './AppButton';
import { AppIcon, type AppIconName } from './AppIcon';
import classes from './AppSystemStateBanner.module.css';
import { AppText } from './AppText';
import { joinClasses } from './classNames';
import type { UiOperationalState } from './states';

interface StateVisualConfig {
  readonly icon: AppIconName;
  readonly spin: boolean;
  readonly className: string | undefined;
}

const STATE_VISUAL_MAP: Record<Exclude<UiOperationalState, 'idle'>, StateVisualConfig> = {
  bootstrapping: {
    icon: 'loader',
    spin: true,
    className: classes['toneBrand'],
  },
  working: {
    icon: 'loader',
    spin: true,
    className: classes['toneBrand'],
  },
  pending: {
    icon: 'clock',
    spin: false,
    className: classes['toneWarning'],
  },
  success: {
    icon: 'checkCircle',
    spin: false,
    className: classes['toneSuccess'],
  },
  failure: {
    icon: 'alertCircle',
    spin: false,
    className: classes['toneDanger'],
  },
  disabled: {
    icon: 'lock',
    spin: false,
    className: classes['toneNeutral'],
  },
};

export interface AppSystemStateBannerProps {
  state: UiOperationalState;
  title?: ReactNode | undefined;
  message?: ReactNode | undefined;
  children?: ReactNode | undefined;
  retryLabel?: ReactNode | undefined;
  onRetry?: (() => void) | undefined;
  retrying?: boolean | undefined;
  className?: string | undefined;
}

export function AppSystemStateBanner({
  state,
  title,
  message,
  children,
  retryLabel,
  onRetry,
  retrying = false,
  className,
}: AppSystemStateBannerProps) {
  if (state === 'idle') {
    return null;
  }

  if (
    state === 'disabled' &&
    title === undefined &&
    message === undefined &&
    children === undefined
  ) {
    return null;
  }

  const visual = STATE_VISUAL_MAP[state];

  return (
    <BaseAlert
      variant="light"
      data-state={state}
      icon={
        <span className={visual.spin ? classes['spinIcon'] : undefined}>
          <AppIcon name={visual.icon} size={18} />
        </span>
      }
      {...(title !== undefined ? { title } : {})}
      className={joinClasses(classes['banner'], visual.className, className)}
    >
      <div className={classes['content']}>
        <div className={classes['message']}>
          {message !== undefined ? <AppText size="sm">{message}</AppText> : null}
          {children}
        </div>
        {state === 'failure' && onRetry !== undefined && retryLabel !== undefined ? (
          <AppButton
            variant="secondary"
            size="xs"
            loading={retrying}
            onClick={onRetry}
            leftSection={<AppIcon name="refresh" size={14} />}
          >
            {retryLabel}
          </AppButton>
        ) : null}
      </div>
    </BaseAlert>
  );
}
