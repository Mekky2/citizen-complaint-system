'use client';

import { BaseIcon, type BaseIconName, type BaseIconProps } from '../base';

export type AppIconName = BaseIconName;
export type AppIconProps = BaseIconProps;

export function AppIcon(props: AppIconProps) {
  return <BaseIcon {...props} />;
}
