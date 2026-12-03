'use client';

import type { ReactNode } from 'react';
import { BaseModal, BaseText } from '../base';
import { AppButton } from './AppButton';
import classes from './AppConfirmModal.module.css';
import { AppErrorBanner } from './AppErrorBanner';

export interface AppConfirmModalProps {
  opened: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: ReactNode;
  description?: ReactNode | undefined;
  children?: ReactNode | undefined;
  confirmLabel: ReactNode;
  cancelLabel: ReactNode;
  confirmTone?: 'primary' | 'danger' | undefined;
  loading?: boolean | undefined;
  disabled?: boolean | undefined;
  errorMessage?: string | undefined;
}

export function AppConfirmModal({
  opened,
  onClose,
  onConfirm,
  title,
  description,
  children,
  confirmLabel,
  cancelLabel,
  confirmTone = 'primary',
  loading = false,
  disabled = false,
  errorMessage,
}: AppConfirmModalProps) {
  return (
    <BaseModal
      opened={opened}
      onClose={onClose}
      title={title}
      centered
      closeOnClickOutside={!loading}
      closeOnEscape={!loading}
      withCloseButton={!loading}
    >
      <div className={classes['body']}>
        {description !== undefined ? (
          <BaseText size="sm" className={classes['description']}>
            {description}
          </BaseText>
        ) : null}
        {children}
        {errorMessage !== undefined && errorMessage.length > 0 ? (
          <AppErrorBanner message={errorMessage} tone="danger" />
        ) : null}
        <div className={classes['actions']}>
          <AppButton variant="ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </AppButton>
          <AppButton
            variant={confirmTone === 'danger' ? 'danger' : 'primary'}
            onClick={onConfirm}
            loading={loading}
            disabled={disabled}
          >
            {confirmLabel}
          </AppButton>
        </div>
      </div>
    </BaseModal>
  );
}
