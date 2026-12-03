'use client';

import { portalPaths } from '@ccs/core/routing';
import type { InteractiveStatus, Locale } from '@ccs/core/types';
import {
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppIcon,
  AppPageHeader,
  AppPasswordInput,
  AppText,
  AppTextInput,
} from '@ccs/ui/adaptive';
import Link from 'next/link';
import type { FormEvent } from 'react';
import { getPortalCopy } from '../../shared/messages';
import classes from './AuthForm.module.css';

export interface CitizenRegisterFields {
  readonly name: string;
  readonly phone: string;
  readonly nationalId: string;
  readonly email: string;
  readonly password: string;
}

export interface CitizenRegisterErrors {
  readonly name?: string | undefined;
  readonly phone?: string | undefined;
  readonly nationalId?: string | undefined;
  readonly email?: string | undefined;
  readonly password?: string | undefined;
}

export interface CitizenRegisterRenditionProps {
  readonly locale: Locale;
  readonly fields: CitizenRegisterFields;
  readonly errors: CitizenRegisterErrors;
  readonly nationalIdVerifiedText?: string | undefined;
  readonly submitError?: string | undefined;
  readonly submitDevError?: AppDevErrorDetails | undefined;
  readonly submitStatus: InteractiveStatus;
  readonly onFieldChange: (field: keyof CitizenRegisterFields, value: string) => void;
  readonly onFieldBlur: (field: keyof CitizenRegisterFields) => void;
  readonly onSubmit: () => void;
}

export function CitizenRegisterRendition({
  locale,
  fields,
  errors,
  nationalIdVerifiedText,
  submitError,
  submitDevError,
  submitStatus,
  onFieldChange,
  onFieldBlur,
  onSubmit,
}: CitizenRegisterRenditionProps) {
  const copy = getPortalCopy(locale);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <div className={classes['frame']}>
      <AppPageHeader title={copy.registerTitle} subtitle={copy.registerSubtitle} icon="lock" />

      <AppCard>
        <form onSubmit={handleSubmit} className={classes['form']} noValidate>
          <AppTextInput
            label={copy.registerNameLabel}
            placeholder={copy.registerNamePlaceholder}
            value={fields.name}
            onChange={(event) => onFieldChange('name', event.currentTarget.value)}
            onBlur={() => onFieldBlur('name')}
            required
            {...(errors.name !== undefined ? { error: errors.name } : {})}
          />

          <AppTextInput
            label={copy.registerPhoneLabel}
            placeholder={copy.registerPhonePlaceholder}
            value={fields.phone}
            onChange={(event) => onFieldChange('phone', event.currentTarget.value)}
            onBlur={() => onFieldBlur('phone')}
            dir="ltr"
            inputMode="numeric"
            required
            {...(errors.phone !== undefined ? { error: errors.phone } : {})}
          />

          <AppTextInput
            label={copy.registerNationalIdLabel}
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

          <AppTextInput
            label={copy.registerEmailLabel}
            placeholder={copy.registerEmailPlaceholder}
            type="email"
            value={fields.email}
            onChange={(event) => onFieldChange('email', event.currentTarget.value)}
            onBlur={() => onFieldBlur('email')}
            dir="ltr"
            {...(errors.email !== undefined ? { error: errors.email } : {})}
          />

          <AppPasswordInput
            label={copy.registerPasswordLabel}
            value={fields.password}
            onChange={(event) => onFieldChange('password', event.currentTarget.value)}
            onBlur={() => onFieldBlur('password')}
            dir="ltr"
            autoComplete="new-password"
            required
            {...(errors.password !== undefined ? { error: errors.password } : {})}
          />

          {submitError ? (
            <>
              <AppErrorBanner tone="danger" message={submitError} />
              <AppDevErrorDebugger error={submitDevError} />
            </>
          ) : null}

          <AppButton
            type="submit"
            variant="primary"
            size="md"
            fullWidth
            status={submitStatus}
            workingLabel={copy.registerBusy}
            leftSection={<AppIcon name="check" size={16} />}
          >
            {copy.registerSubmit}
          </AppButton>
        </form>
      </AppCard>

      <div className={classes['footerRow']}>
        <AppText size="sm" tone="muted">
          {copy.registerFooterPrompt}
        </AppText>
        <Link href={portalPaths.login()} className={classes['footerLink']}>
          {copy.navLogin}
        </Link>
      </div>
    </div>
  );
}
