'use client';

import type { AttachmentRecord } from '@ccs/core';
import { AppBidiText, AppCard, AppIcon, AppText } from '@ccs/ui/adaptive';
import Image from 'next/image';
import classes from './TicketDetail.module.css';

export interface TicketMediaGalleryComponentProps {
  readonly title: string;
  readonly subtitle: string;
  readonly attachments: ReadonlyArray<AttachmentRecord>;
  readonly signedUrls: Readonly<Record<string, string>>;
  readonly completionReport?: string | null | undefined;
  readonly emptyMessage: string;
}

export function TicketMediaGalleryComponent({
  title,
  subtitle,
  attachments,
  signedUrls,
  completionReport,
  emptyMessage,
}: TicketMediaGalleryComponentProps) {
  const hasCompletionReport =
    completionReport !== undefined &&
    completionReport !== null &&
    completionReport.trim().length > 0;

  return (
    <AppCard title={title} subtitle={subtitle} icon="fileImage">
      <div className={classes['stack']}>
        {hasCompletionReport ? (
          <div>
            <span className={classes['metaLabel']}>Completion Report</span>
            <div className={classes['descriptionBox']}>
              <AppBidiText block>{completionReport}</AppBidiText>
            </div>
          </div>
        ) : null}

        {attachments.length > 0 ? (
          <div className={classes['photoGrid']}>
            {attachments.map((attachment, index) => {
              const url = signedUrls[attachment.object_key];
              return (
                <div
                  key={attachment.id ?? `${attachment.object_key}-${index}`}
                  className={classes['photoCard']}
                >
                  {url !== undefined ? (
                    <a href={url} target="_blank" rel="noopener noreferrer">
                      <Image
                        src={url}
                        alt={`Attachment ${index + 1}`}
                        width={320}
                        height={144}
                        unoptimized
                        className={classes['photoImg']}
                      />
                    </a>
                  ) : (
                    <div className={classes['photoFallback']}>
                      <AppIcon name="image" size={22} />
                      <span>Preview unavailable</span>
                    </div>
                  )}
                  <span className={classes['photoCaption']}>{attachment.object_key}</span>
                </div>
              );
            })}
          </div>
        ) : !hasCompletionReport ? (
          <AppText size="sm" tone="muted">
            {emptyMessage}
          </AppText>
        ) : null}
      </div>
    </AppCard>
  );
}
