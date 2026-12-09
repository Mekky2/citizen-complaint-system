'use client';

import type { InteractiveStatus, OperationalState } from '@ccs/core';
import {
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppIcon,
  AppPasswordInput,
  AppSystemStateBanner,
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
  readonly submitErrorDetails?: AppDevErrorDetails | null | undefined;
  readonly operationalState: OperationalState;
  readonly signInStatus: InteractiveStatus;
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
  submitErrorDetails,
  operationalState,
  signInStatus,
  isOffline,
  loading,
  onEmailChange,
  onPasswordChange,
  onSubmit,
}: StaffLoginRenditionProps) {
  return (
    <main className={classes['page']}>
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
          icon="lock"
          titleOrder={2}
        >
          <form className={classes['form']} onSubmit={onSubmit} noValidate>
            {isOffline ? (
              <AppErrorBanner
                tone="warning"
                title="Offline"
                message="Network connectivity is required to sign in."
              />
            ) : null}

            {operationalState !== 'idle' ? (
              <AppSystemStateBanner
                state={operationalState}
                title={operationalState === 'failure' ? 'Sign in failed' : 'Signing in'}
                message={
                  operationalState === 'failure'
                    ? submitError
                    : 'Authenticating staff credentials with Supabase Auth...'
                }
              />
            ) : null}

            {submitError !== undefined ? <AppDevErrorDebugger error={submitErrorDetails} /> : null}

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
              status={signInStatus}
              workingLabel="Signing In..."
              leftSection={<AppIcon name="lock" size={16} />}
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
    </main>
  );
}
