'use client';

import { EGYPTIAN_GOVERNORATES, formatAttachmentCount } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { DepartmentOption } from '@ccs/core/schemas';
import type { InteractiveStatus, Locale, TicketId } from '@ccs/core/types';
import {
  AppButton,
  AppCard,
  AppCopyButton,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppFileDropzone,
  type AppFileRejection,
  type AppFileWithPath,
  AppIcon,
  AppPageHeader,
  AppSelect,
  AppText,
  AppTextarea,
  AppTextInput,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import type { FormEvent } from 'react';
import { getPortalCopy } from '../../shared/messages';
import classes from './ComplaintSubmit.module.css';
import { MapPinFieldComponent } from './MapPinFieldComponent';
import type { MapCoordinates } from './MapPinPicker';

export interface SelectedAttachmentPreview {
  readonly id: string;
  readonly file: File;
  readonly previewUrl: string;
}

export interface ComplaintFormFields {
  readonly authority: string;
  readonly title: string;
  readonly description: string;
  readonly addressText: string;
  readonly governorate: string;
  readonly city: string;
  readonly citizenName: string;
  readonly nationalId: string;
}

export interface ComplaintFormErrors {
  readonly authority?: string | undefined;
  readonly description?: string | undefined;
  readonly location?: string | undefined;
  readonly citizenName?: string | undefined;
  readonly nationalId?: string | undefined;
  readonly attachments?: string | undefined;
}

export interface ComplaintSubmitRenditionProps {
  readonly locale: Locale;
  readonly departments: readonly DepartmentOption[];
  readonly fields: ComplaintFormFields;
  readonly coordinates: MapCoordinates | null;
  readonly attachments: readonly SelectedAttachmentPreview[];
  readonly errors: ComplaintFormErrors;
  readonly nationalIdVerifiedText?: string | undefined;
  readonly submissionError?:
    | {
        readonly tone: 'danger' | 'warning';
        readonly title?: string | undefined;
        readonly message: string;
        readonly devError?: AppDevErrorDetails | undefined;
      }
    | undefined;
  readonly submittedTicketId?: TicketId | undefined;
  readonly submitStatus: InteractiveStatus;
  readonly dropzoneStatus: InteractiveStatus;
  readonly onFieldChange: (field: keyof ComplaintFormFields, value: string) => void;
  readonly onFieldBlur: (field: keyof ComplaintFormFields) => void;
  readonly onCoordinatesChange: (coords: MapCoordinates) => void;
  readonly onDropFiles: (files: AppFileWithPath[]) => void;
  readonly onRejectFiles: (rejections: AppFileRejection[]) => void;
  readonly onRemoveAttachment: (id: string) => void;
  readonly onSubmit: () => void;
  readonly onReset: () => void;
}

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const MAX_FILES = 5;

export function ComplaintSubmitRendition({
  locale,
  departments,
  fields,
  coordinates,
  attachments,
  errors,
  nationalIdVerifiedText,
  submissionError,
  submittedTicketId,
  submitStatus,
  dropzoneStatus,
  onFieldChange,
  onFieldBlur,
  onCoordinatesChange,
  onDropFiles,
  onRejectFiles,
  onRemoveAttachment,
  onSubmit,
  onReset,
}: ComplaintSubmitRenditionProps) {
  const copy = getPortalCopy(locale);
  if (submittedTicketId) {
    return (
      <div className={classes['receiptWrap']}>
        <AppCard>
          <div className={classes['receiptContent']}>
            <span className={classes['receiptIcon']} aria-hidden="true">
              <AppIcon name="checkCircle" size={28} />
            </span>
            <AppText size="xl" fw={700}>
              {copy.submittedHeading}
            </AppText>
            <AppText size="sm" tone="muted">
              {copy.submittedBody}
            </AppText>

            <div className={classes['ticketBox']}>
              <AppText size="xs" tone="muted">
                {copy.ticketIdLabel}
              </AppText>
              <span className={classes['ticketCode']} dir="ltr">
                {submittedTicketId}
              </span>
              <AppCopyButton
                value={submittedTicketId}
                copyLabel={copy.copyTicketId}
                copiedLabel={copy.copiedTicketId}
                label={copy.copyTicketId}
              />
            </div>

            <div className={classes['receiptActions']}>
              <Link href={portalPaths.track(submittedTicketId)} className={classes['linkButton']}>
                <AppButton variant="primary" leftSection={<AppIcon name="history" size={16} />}>
                  {copy.trackThisTicket}
                </AppButton>
              </Link>
              <AppButton
                variant="secondary"
                onClick={onReset}
                leftSection={<AppIcon name="plus" size={16} />}
              >
                {copy.submitAnother}
              </AppButton>
            </div>
          </div>
        </AppCard>
      </div>
    );
  }

  const departmentOptions = departments.map((dept) => ({
    value: dept.key,
    label: locale === 'ar' ? dept.name_ar : dept.name_en,
  }));

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <div className={classes['root']}>
      <AppPageHeader title={copy.submitTitle} subtitle={copy.submitSubtitle} icon="plus" />

      <form onSubmit={handleSubmit} noValidate className={classes['formGrid']}>
        <div className={classes['column']}>
          <AppCard title={copy.authorityLabel} icon="building">
            <div className={classes['fieldStack']}>
              <AppSelect
                label={copy.authorityLabel}
                placeholder={copy.authorityPlaceholder}
                data={departmentOptions}
                value={fields.authority || null}
                onChange={(val) => onFieldChange('authority', val ?? '')}
                required
                {...(errors.authority !== undefined ? { error: errors.authority } : {})}
              />

              <AppTextInput
                label={copy.complaintTitleLabel}
                placeholder={copy.complaintTitlePlaceholder}
                value={fields.title}
                onChange={(event) => onFieldChange('title', event.currentTarget.value)}
              />

              <AppTextarea
                label={copy.descriptionLabel}
                placeholder={copy.descriptionPlaceholder}
                description={copy.descriptionHint}
                minRows={5}
                value={fields.description}
                onChange={(event) => onFieldChange('description', event.currentTarget.value)}
                onBlur={() => onFieldBlur('description')}
                required
                {...(errors.description !== undefined ? { error: errors.description } : {})}
              />
            </div>
          </AppCard>

          <AppCard
            title={copy.citizenSectionTitle}
            subtitle={copy.citizenSectionSubtitle}
            icon="user"
          >
            <div className={classes['fieldStack']}>
              <AppTextInput
                label={copy.citizenNameLabel}
                placeholder={copy.citizenNamePlaceholder}
                value={fields.citizenName}
                onChange={(event) => onFieldChange('citizenName', event.currentTarget.value)}
                onBlur={() => onFieldBlur('citizenName')}
                required
                {...(errors.citizenName !== undefined ? { error: errors.citizenName } : {})}
              />

              <AppTextInput
                label={copy.nationalIdLabel}
                placeholder={copy.registerNationalIdPlaceholder}
                value={fields.nationalId}
                onChange={(event) => onFieldChange('nationalId', event.currentTarget.value)}
                onBlur={() => onFieldBlur('nationalId')}
                dir="ltr"
                inputMode="numeric"
                maxLength={14}
                required
                {...(errors.nationalId !== undefined ? { error: errors.nationalId } : {})}
              />

              {nationalIdVerifiedText ? (
                <div className={classes['nidStatus']} role="status">
                  <AppIcon name="checkCircle" size={16} />
                  <AppText size="xs" fw={600} tone="success">
                    {nationalIdVerifiedText}
                  </AppText>
                </div>
              ) : null}
            </div>
          </AppCard>

          <AppCard
            title={copy.attachmentsSectionTitle}
            subtitle={formatAttachmentCount(attachments.length, locale)}
            icon="fileImage"
          >
            <div className={classes['fieldStack']}>
              <AppFileDropzone
                onDrop={onDropFiles}
                onReject={onRejectFiles}
                idleTitle={copy.attachmentsDropTitle}
                idleDescription={copy.attachmentsDropHint}
                acceptLabel={copy.attachmentsAcceptLabel}
                rejectLabel={copy.attachmentsRejectLabel}
                maxSize={MAX_FILE_SIZE_BYTES}
                maxFiles={MAX_FILES - attachments.length}
                multiple
                status={dropzoneStatus}
                {...(errors.attachments !== undefined ? { error: errors.attachments } : {})}
              />

              {attachments.length > 0 ? (
                <ul className={classes['attachmentList']}>
                  {attachments.map((item) => (
                    <li key={item.id} className={classes['attachmentItem']}>
                      {/* biome-ignore lint/performance/noImgElement: local blob URL preview before upload */}
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className={classes['attachmentThumb']}
                      />
                      <div className={classes['attachmentMeta']}>
                        <AppText size="xs" lineClamp={1}>
                          {item.file.name}
                        </AppText>
                        <AppButton
                          variant="danger"
                          size="xs"
                          onClick={() => onRemoveAttachment(item.id)}
                          aria-label={copy.attachmentsRemoveLabel}
                        >
                          <AppIcon name="trash" size={14} />
                        </AppButton>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </AppCard>
        </div>

        <div className={classes['column']}>
          <AppCard title={copy.locationSectionTitle} icon="mapPin">
            <div className={classes['fieldStack']}>
              <MapPinFieldComponent
                locale={locale}
                value={coordinates}
                onChange={onCoordinatesChange}
                error={errors.location}
              />

              <AppTextInput
                label={copy.addressLabel}
                placeholder={copy.addressPlaceholder}
                value={fields.addressText}
                onChange={(event) => onFieldChange('addressText', event.currentTarget.value)}
              />

              <div className={classes['twoCol']}>
                {/* Governorate selector with full Egyptian governorate dataset */}
                <AppSelect
                  label={copy.governorateLabel}
                  placeholder={copy.governoratePlaceholder}
                  data={Object.entries(EGYPTIAN_GOVERNORATES).map(([code, { ar, en }]) => ({
                    value: code,
                    label: locale === 'ar' ? ar : en,
                  }))}
                  value={fields.governorate || null}
                  onChange={(val) => onFieldChange('governorate', val ?? '')}
                  searchable
                  limit={Object.keys(EGYPTIAN_GOVERNORATES).length}
                />
                <AppTextInput
                  label={copy.cityLabel}
                  placeholder={copy.cityPlaceholder}
                  value={fields.city}
                  onChange={(event) => onFieldChange('city', event.currentTarget.value)}
                />
              </div>
            </div>
          </AppCard>

          {submissionError ? (
            <>
              <AppErrorBanner
                tone={submissionError.tone}
                {...(submissionError.title !== undefined ? { title: submissionError.title } : {})}
                message={submissionError.message}
              />
              <AppDevErrorDebugger error={submissionError.devError} />
            </>
          ) : null}

          <AppButton
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            status={submitStatus}
            workingLabel={copy.submittingButton}
            leftSection={<AppIcon name="send" size={18} />}
          >
            {copy.submitButton}
          </AppButton>
        </div>
      </form>
    </div>
  );
}
