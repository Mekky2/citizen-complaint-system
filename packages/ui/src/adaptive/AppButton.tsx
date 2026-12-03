'use client';

import type { MouseEventHandler, ReactNode } from 'react';
import { BaseButton, type BaseButtonProps } from '../base';
import classes from './AppButton.module.css';
import { joinClasses } from './classNames';

export type AppButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';

const VARIANT_CLASS_MAP: Record<AppButtonVariant, string | undefined> = {
  primary: classes['variantPrimary'],
  secondary: classes['variantSecondary'],
  ghost: classes['variantGhost'],
  danger: classes['variantDanger'],
};

export interface AppButtonProps {
  children: ReactNode;
  variant?: AppButtonVariant | undefined;
  type?: 'button' | 'submit' | 'reset' | undefined;
  size?: BaseButtonProps['size'] | undefined;
  loading?: boolean | undefined;
  disabled?: boolean | undefined;
  fullWidth?: boolean | undefined;
  leftSection?: ReactNode | undefined;
  rightSection?: ReactNode | undefined;
  onClick?: MouseEventHandler<HTMLButtonElement> | undefined;
  className?: string | undefined;
  'aria-label'?: string | undefined;
}

export function AppButton({
  children,
  variant = 'primary',
  type = 'button',
  size,
  loading,
  disabled,
  fullWidth,
  leftSection,
  rightSection,
  onClick,
  className,
  'aria-label': ariaLabel,
}: AppButtonProps) {
  return (
    <BaseButton
      type={type}
      variant="unstyled"
      {...(size !== undefined ? { size } : {})}
      {...(loading !== undefined ? { loading } : {})}
      {...(disabled !== undefined ? { disabled } : {})}
      {...(fullWidth !== undefined ? { fullWidth } : {})}
      {...(leftSection !== undefined ? { leftSection } : {})}
      {...(rightSection !== undefined ? { rightSection } : {})}
      {...(onClick !== undefined ? { onClick } : {})}
      {...(ariaLabel !== undefined ? { 'aria-label': ariaLabel } : {})}
      className={joinClasses(classes['button'], VARIANT_CLASS_MAP[variant], className)}
    >
      {children}
    </BaseButton>
  );
}
