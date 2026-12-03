'use client';

import type { MouseEventHandler, ReactNode } from 'react';
import { BaseButton, type BaseButtonProps, BaseIcon } from '../base';
import classes from './AppButton.module.css';
import { joinClasses } from './classNames';
import type { UiInteractiveStatus } from './states';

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
  status?: UiInteractiveStatus | undefined;
  workingLabel?: ReactNode | undefined;
  successLabel?: ReactNode | undefined;
  failureLabel?: ReactNode | undefined;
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
  status,
  workingLabel,
  successLabel,
  failureLabel,
  loading,
  disabled,
  fullWidth,
  leftSection,
  rightSection,
  onClick,
  className,
  'aria-label': ariaLabel,
}: AppButtonProps) {
  const isBusy = status === 'pending' || status === 'working';
  const resolvedLoading = Boolean(loading) || isBusy;
  const resolvedDisabled = Boolean(disabled) || status === 'disabled' || isBusy;

  const resolvedLeftSection =
    status === 'success' ? (
      <BaseIcon name="check" size={16} />
    ) : status === 'failure' ? (
      <BaseIcon name="alertCircle" size={16} />
    ) : (
      leftSection
    );

  const resolvedChildren =
    isBusy && workingLabel !== undefined
      ? workingLabel
      : status === 'success' && successLabel !== undefined
        ? successLabel
        : status === 'failure' && failureLabel !== undefined
          ? failureLabel
          : children;

  return (
    <BaseButton
      type={type}
      variant="unstyled"
      {...(size !== undefined ? { size } : {})}
      {...(status !== undefined ? { 'data-status': status } : {})}
      loading={resolvedLoading}
      disabled={resolvedDisabled}
      {...(fullWidth !== undefined ? { fullWidth } : {})}
      {...(resolvedLeftSection !== undefined ? { leftSection: resolvedLeftSection } : {})}
      {...(rightSection !== undefined ? { rightSection } : {})}
      {...(onClick !== undefined ? { onClick } : {})}
      {...(ariaLabel !== undefined ? { 'aria-label': ariaLabel } : {})}
      className={joinClasses(classes['button'], VARIANT_CLASS_MAP[variant], className)}
    >
      {resolvedChildren}
    </BaseButton>
  );
}
