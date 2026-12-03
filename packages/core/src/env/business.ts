import { isSeedMode, SEED_MODES, type SeedMode } from '../types';
import type { CcsEnvMode } from './modes';

export interface AppIdentity {
  readonly appName: string;
  readonly orgName: string;
  readonly supportEmail: string;
}

/**
 * Default business identity constants used when environment overrides are unset.
 */
export const DEFAULT_APP_IDENTITY: AppIdentity = {
  appName: 'Citizen Complaint System',
  orgName: 'EG Civic Operations',
  supportEmail: 'support@civic.local',
} as const;

export interface RawAppIdentity {
  readonly appName?: string | undefined;
  readonly orgName?: string | undefined;
  readonly supportEmail?: string | undefined;
}

/**
 * Resolves business identity fields with fallback to `DEFAULT_APP_IDENTITY`.
 */
export function resolveAppIdentity(raw?: RawAppIdentity): AppIdentity {
  const nextAppName = raw?.appName?.trim();
  const nextOrgName = raw?.orgName?.trim();
  const nextSupportEmail = raw?.supportEmail?.trim();

  return {
    appName: nextAppName && nextAppName.length > 0 ? nextAppName : DEFAULT_APP_IDENTITY.appName,
    orgName: nextOrgName && nextOrgName.length > 0 ? nextOrgName : DEFAULT_APP_IDENTITY.orgName,
    supportEmail:
      nextSupportEmail && nextSupportEmail.length > 0
        ? nextSupportEmail
        : DEFAULT_APP_IDENTITY.supportEmail,
  };
}

/**
 * Resolves the default `SeedMode` for a given `CcsEnvMode` when `CCS_SEED_MODE` is unset.
 */
export function defaultSeedModeForEnv(mode: CcsEnvMode): SeedMode {
  switch (mode) {
    case 'staging':
    case 'production':
      return 'fresh';
    case 'test':
      return 'minimal';
    case 'dev':
      return 'demo';
  }
}

/**
 * Normalizes a raw `CCS_SEED_MODE` string into a closed `SeedMode` (`fresh | minimal | demo`).
 * Empty or unset values fall back to the mode-appropriate default; invalid values fail fast.
 */
export function normalizeSeedMode(raw: string | undefined, mode: CcsEnvMode = 'dev'): SeedMode {
  if (raw === undefined) {
    return defaultSeedModeForEnv(mode);
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized.length === 0) {
    return defaultSeedModeForEnv(mode);
  }
  if (isSeedMode(normalized)) {
    return normalized;
  }
  throw new Error(`Invalid CCS_SEED_MODE "${raw}". Expected one of: ${SEED_MODES.join(', ')}.`);
}
