'use client';

import {
  AppButton,
  AppCard,
  AppErrorBanner,
  AppIcon,
  AppPasswordInput,
  AppText,
  AppTextInput,
} from '@ccs/ui/adaptive';
import type { FormEvent } from 'react';
import classes from './StaffLogin.module.css';

export interface StaffLoginRenditionProps {
  readonly email: string;
  readonly password: string;
  readonly emailError?: string | undefined;
  readonly passwordError?: string | undefined;
  readonly submitError?: string | undefined;
  readonly isOffline: boolean;
  readonly loading: boolean;
  readonly onEmailChange: (value: string) => void;
  readonly onPasswordChange: (value: string) => void;
  readonly onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function StaffLoginRendition({
  email,
  password,
  emailError,
  passwordError,
  submitError,
  isOffline,
  loading,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: StaffLoginRenditionProps) {
  return (
    <div className={classes['page']}>
      <div className={classes['container']}>
        <div className={classes['brandHeader']}>
          <span className={classes['brandMark']} aria-hidden="true">
            <AppIcon name="building" size={22} />
          </span>
          <div>
            <h1 className={classes['brandTitle']}>EG Civic Operations</h1>
            <span className={classes['brandSub']}>Municipal Staff Operations Portal</span>
          </div>
        </div>

        <AppCard
          title="Staff Sign In"
          subtitle="Use your seeded municipal reviewer or maintenance account."
          icon="user"
        >
          <form className={classes['form']} onSubmit={onSubmit} noValidate>
            {isOffline ? (
              <AppErrorBanner
                tone="warning"
                title="Offline"
                message="Network connectivity is required to sign in."
              />
            ) : null}

            {submitError !== undefined ? (
              <AppErrorBanner tone="danger" title="Sign in failed" message={submitError} />
            ) : null}

            <AppTextInput
              label="Work Email"
              type="email"
              placeholder="reviewer.water@example.gov.eg"
              autoComplete="email"
              required
              value={email}
              onChange={(event) => onEmailChange(event.currentTarget.value)}
              {...(emailError !== undefined ? { error: emailError } : {})}
              disabled={loading}
            />

            <AppPasswordInput
              label="Password"
              placeholder="Enter your password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => onPasswordChange(event.currentTarget.value)}
              {...(passwordError !== undefined ? { error: passwordError } : {})}
              disabled={loading}
            />

            <AppButton
              type="submit"
              variant="primary"
              fullWidth
              loading={loading}
              disabled={isOffline}
            >
              Sign In to Dashboard
            </AppButton>

            <div className={classes['footerNote']}>
              <AppText size="xs" tone="muted">
                Public registration is disabled. Accounts are provisioned by municipal
                administrators in Supabase Auth.
              </AppText>
            </div>
          </form>
        </AppCard>
      </div>
    </div>
  );
}
