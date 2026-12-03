'use client';

import type { ReactNode } from 'react';
import { BaseModal, BaseText } from '../base';
import { AppButton } from './AppButton';
import classes from './AppConfirmModal.module.css';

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
}: AppConfirmModalProps) {
  return (
    <BaseModal opened={opened} onClose={onClose} title={title} centered>
      <div className={classes['body']}>
        {description !== undefined ? (
          <BaseText size="sm" className={classes['description']}>
            {description}
          </BaseText>
        ) : null}
        {children}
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
