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

export interface CitizenLoginRenditionProps {
  readonly locale: Locale;
  readonly identifier: string;
  readonly password: string;
  readonly identifierError?: string | undefined;
  readonly passwordError?: string | undefined;
  readonly submitError?: string | undefined;
  readonly submitDevError?: AppDevErrorDetails | undefined;
  readonly submitStatus: InteractiveStatus;
  readonly onIdentifierChange: (value: string) => void;
  readonly onPasswordChange: (value: string) => void;
  readonly onSubmit: () => void;
}

export function CitizenLoginRendition({
  locale,
  identifier,
  password,
  identifierError,
  passwordError,
  submitError,
  submitDevError,
  submitStatus,
  onIdentifierChange,
  onPasswordChange,
  onSubmit,
}: CitizenLoginRenditionProps) {
  const copy = getPortalCopy(locale);

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <div className={classes['frame']}>
      <AppPageHeader title={copy.loginTitle} subtitle={copy.loginSubtitle} icon="lock" />

      <AppCard>
        <form onSubmit={handleSubmit} className={classes['form']} noValidate>
          <AppTextInput
            label={copy.loginIdentifierLabel}
            placeholder={copy.loginIdentifierPlaceholder}
            value={identifier}
            onChange={(event) => onIdentifierChange(event.currentTarget.value)}
            dir="ltr"
            autoComplete="username"
            required
            {...(identifierError !== undefined ? { error: identifierError } : {})}
          />

          <AppPasswordInput
            label={copy.loginPasswordLabel}
            value={password}
            onChange={(event) => onPasswordChange(event.currentTarget.value)}
            dir="ltr"
            autoComplete="current-password"
            required
            {...(passwordError !== undefined ? { error: passwordError } : {})}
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
            workingLabel={copy.loginBusy}
            leftSection={<AppIcon name="logIn" size={16} />}
          >
            {copy.loginSubmit}
          </AppButton>
        </form>
      </AppCard>

      <div className={classes['footerRow']}>
        <AppText size="sm" tone="muted">
          {copy.loginFooterPrompt}
        </AppText>
        <Link href={portalPaths.register()} className={classes['footerLink']}>
          {copy.navRegister}
        </Link>
      </div>
    </div>
  );
}
