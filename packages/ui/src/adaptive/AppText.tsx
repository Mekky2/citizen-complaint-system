'use client';

import type { ReactNode } from 'react';
import { BaseSkeleton, BaseText, type BaseTextProps } from '../base';
import classes from './AppText.module.css';
import { joinClasses } from './classNames';

export type AppTextTone = 'primary' | 'muted' | 'brand' | 'danger' | 'success';

const TONE_CLASS_MAP: Record<AppTextTone, string | undefined> = {
  primary: classes['tonePrimary'],
  muted: classes['toneMuted'],
  brand: classes['toneBrand'],
  danger: classes['toneDanger'],
  success: classes['toneSuccess'],
};

export interface AppTextProps {
  children?: ReactNode | undefined;
  tone?: AppTextTone | undefined;
  size?: BaseTextProps['size'] | undefined;
  fw?: BaseTextProps['fw'] | undefined;
  ta?: BaseTextProps['ta'] | undefined;
  lineClamp?: number | undefined;
  tabularNums?: boolean | undefined;
  loading?: boolean | undefined;
  skeletonWidth?: string | number | undefined;
  skeletonHeight?: string | number | undefined;
  className?: string | undefined;
}

export function AppText({
  children,
  tone = 'primary',
  size = 'md',
  fw,
  ta,
  lineClamp,
  tabularNums = false,
  loading = false,
  skeletonWidth = '60%',
  skeletonHeight = 18,
  className,
}: AppTextProps) {
  if (loading) {
    return (
      <BaseSkeleton
        height={skeletonHeight}
        width={skeletonWidth}
        radius="xs"
        className={className}
      />
    );
  }

  return (
    <BaseText
      size={size}
      {...(fw !== undefined ? { fw } : {})}
      {...(ta !== undefined ? { ta } : {})}
      {...(lineClamp !== undefined ? { lineClamp } : {})}
      className={joinClasses(
        TONE_CLASS_MAP[tone],
        tabularNums ? classes['tabularNums'] : undefined,
        className,
      )}
    >
      {children}
    </BaseText>
  );
}
