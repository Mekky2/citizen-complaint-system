'use client';

import type { ReactNode } from 'react';
import { BaseActionIcon, BaseCopyButton, BaseIcon, BaseTooltip } from '../base';
import { AppButton } from './AppButton';
import classes from './AppCopyButton.module.css';

export interface AppCopyButtonProps {
  value: string;
  copyLabel: string;
  copiedLabel: string;
  label?: ReactNode | undefined;
  timeout?: number | undefined;
  className?: string | undefined;
}

export function AppCopyButton({
  value,
  copyLabel,
  copiedLabel,
  label,
  timeout = 1800,
  className,
}: AppCopyButtonProps) {
  return (
    <BaseCopyButton value={value} timeout={timeout}>
      {({ copied, copy }) =>
        label !== undefined ? (
          <AppButton
            variant={copied ? 'secondary' : 'ghost'}
            size="xs"
            onClick={copy}
            leftSection={<BaseIcon name={copied ? 'check' : 'copy'} size={14} />}
            className={className}
            aria-label={copied ? copiedLabel : copyLabel}
          >
            {copied ? copiedLabel : label}
          </AppButton>
        ) : (
          <BaseTooltip label={copied ? copiedLabel : copyLabel} withArrow>
            <BaseActionIcon
              variant="subtle"
              color={copied ? 'teal' : 'gray'}
              onClick={copy}
              aria-label={copied ? copiedLabel : copyLabel}
              className={className ?? classes['iconButton']}
            >
              <span className={copied ? classes['copied'] : undefined}>
                <BaseIcon name={copied ? 'check' : 'copy'} size={16} />
              </span>
            </BaseActionIcon>
          </BaseTooltip>
        )
      }
    </BaseCopyButton>
  );
}
