'use client';

import type { ReactNode } from 'react';
import { BaseIcon, type BaseIconName, BasePaper, BaseSkeleton, BaseText } from '../base';
import type { AppTone } from './AppBadge';
import classes from './AppStatCard.module.css';
import { joinClasses } from './classNames';

const TONE_ICON_CLASS_MAP: Record<AppTone, string | undefined> = {
  neutral: classes['toneNeutral'],
  info: classes['toneInfo'],
  warning: classes['toneWarning'],
  danger: classes['toneDanger'],
  success: classes['toneSuccess'],
  brand: classes['toneBrand'],
};

export interface AppStatCardProps {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode | undefined;
  icon?: BaseIconName | undefined;
  tone?: AppTone | undefined;
  loading?: boolean | undefined;
  className?: string | undefined;
}

export function AppStatCard({
  label,
  value,
  hint,
  icon,
  tone = 'neutral',
  loading = false,
  className,
}: AppStatCardProps) {
  return (
    <BasePaper className={joinClasses(classes['tile'], className)}>
      <div className={classes['headerRow']}>
        <BaseText className={classes['label']}>{label}</BaseText>
        {icon !== undefined ? (
          <span className={joinClasses(classes['iconWrap'], TONE_ICON_CLASS_MAP[tone])}>
            <BaseIcon name={icon} size={16} />
          </span>
        ) : null}
      </div>
      {loading ? (
        <BaseSkeleton height={34} width="45%" radius="xs" />
      ) : (
        <BaseText className={classes['value']}>{value}</BaseText>
      )}
      {hint !== undefined ? <BaseText className={classes['hint']}>{hint}</BaseText> : null}
    </BasePaper>
  );
}
