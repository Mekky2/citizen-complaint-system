'use client';

import type { ReactNode } from 'react';
import {
  BASE_IMAGE_MIME_TYPE,
  BaseDropzone,
  BaseDropzoneAccept,
  BaseDropzoneIdle,
  type BaseDropzoneProps,
  BaseDropzoneReject,
  type BaseFileRejection,
  type BaseFileWithPath,
  BaseIcon,
  BaseText,
} from '../base';
import classes from './AppFileDropzone.module.css';
import { joinClasses } from './classNames';
import type { UiInteractiveStatus } from './states';

export type AppFileWithPath = BaseFileWithPath;
export type AppFileRejection = BaseFileRejection;

export interface AppFileDropzoneProps {
  onDrop: (files: AppFileWithPath[]) => void;
  onReject?: ((fileRejections: AppFileRejection[]) => void) | undefined;
  idleTitle: ReactNode;
  idleDescription?: ReactNode | undefined;
  acceptLabel?: ReactNode | undefined;
  rejectLabel?: ReactNode | undefined;
  accept?: BaseDropzoneProps['accept'] | undefined;
  maxSize?: number | undefined;
  maxFiles?: number | undefined;
  multiple?: boolean | undefined;
  status?: UiInteractiveStatus | undefined;
  loading?: boolean | undefined;
  disabled?: boolean | undefined;
  error?: ReactNode | undefined;
  className?: string | undefined;
}

export function AppFileDropzone({
  onDrop,
  onReject,
  idleTitle,
  idleDescription,
  acceptLabel,
  rejectLabel,
  accept = BASE_IMAGE_MIME_TYPE,
  maxSize,
  maxFiles,
  multiple = false,
  status,
  loading = false,
  disabled = false,
  error,
  className,
}: AppFileDropzoneProps) {
  const isBusy = loading || status === 'pending' || status === 'working';
  const isDisabled = disabled || status === 'disabled' || isBusy;

  return (
    <div className={className}>
      <BaseDropzone
        onDrop={onDrop}
        {...(onReject !== undefined ? { onReject } : {})}
        accept={accept}
        {...(maxSize !== undefined ? { maxSize } : {})}
        {...(maxFiles !== undefined ? { maxFiles } : {})}
        {...(status !== undefined ? { 'data-status': status } : {})}
        multiple={multiple}
        loading={isBusy}
        disabled={isDisabled}
        className={joinClasses(classes['dropzone'])}
      >
        <div className={classes['inner']}>
          <BaseDropzoneAccept>
            <span className={classes['iconAccept']}>
              <BaseIcon name="upload" size={28} />
            </span>
            {acceptLabel !== undefined ? (
              <BaseText size="sm" className={classes['title']}>
                {acceptLabel}
              </BaseText>
            ) : null}
          </BaseDropzoneAccept>
          <BaseDropzoneReject>
            <span className={classes['iconReject']}>
              <BaseIcon name="xCircle" size={28} />
            </span>
            {rejectLabel !== undefined ? (
              <BaseText size="sm" className={classes['title']}>
                {rejectLabel}
              </BaseText>
            ) : null}
          </BaseDropzoneReject>
          <BaseDropzoneIdle>
            {status === 'success' ? (
              <span className={classes['iconAccept']}>
                <BaseIcon name="checkCircle" size={28} />
              </span>
            ) : status === 'failure' ? (
              <span className={classes['iconReject']}>
                <BaseIcon name="alertCircle" size={28} />
              </span>
            ) : (
              <span className={classes['iconIdle']}>
                <BaseIcon name="fileImage" size={28} />
              </span>
            )}
          </BaseDropzoneIdle>

          <BaseText size="sm" className={classes['title']}>
            {idleTitle}
          </BaseText>
          {idleDescription !== undefined ? (
            <BaseText size="xs" className={classes['description']}>
              {idleDescription}
            </BaseText>
          ) : null}
        </div>
      </BaseDropzone>
      {error !== undefined ? (
        <BaseText size="sm" className={classes['errorText']}>
          {error}
        </BaseText>
      ) : null}
    </div>
  );
}
