import { type PublicEnv, PublicEnvSchema } from '../schemas';
import type { SeedMode } from '../types';
import {
  type AppIdentity,
  normalizeSeedMode,
  type RawAppIdentity,
  resolveAppIdentity,
} from './business';
import {
  type CcsEnvMode,
  type EnvCapabilities,
  normalizeCcsEnvMode,
  resolveEnvCapabilities,
} from './modes';
import {
  readNextPublicEnv,
  readRawAppName,
  readRawCcsEnvMode,
  readRawOrgName,
  readRawSeedMode,
  readRawSupportEmail,
} from './nextPublicSeam';

export type PublicEnvOverrides = Partial<Record<keyof PublicEnv, string | undefined>>;

/**
 * Single centralized reader for validated Next.js `NEXT_PUBLIC_*` variables.
 * Fails fast on missing or invalid values (never prints secret values).
 */
export function getPublicEnv(overrides?: PublicEnvOverrides): PublicEnv {
  const seam = readNextPublicEnv();
  const raw: Record<keyof PublicEnv, string | undefined> = {
    NEXT_PUBLIC_API_URL: overrides?.NEXT_PUBLIC_API_URL ?? seam.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_SUPABASE_URL: overrides?.NEXT_PUBLIC_SUPABASE_URL ?? seam.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      overrides?.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? seam.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  };

  const parsed = PublicEnvSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid public environment configuration: ${details}`);
  }

  return parsed.data;
}

/**
 * Returns the active normalized `CcsEnvMode` (`dev` | `test` | `staging` | `production`).
 */
export function envMode(overrideRaw?: string): CcsEnvMode {
  return normalizeCcsEnvMode(overrideRaw ?? readRawCcsEnvMode());
}

/**
 * Returns behavioral capabilities for the active (or supplied) `CcsEnvMode`.
 */
export function capabilities(mode?: CcsEnvMode): EnvCapabilities {
  return resolveEnvCapabilities(mode ?? envMode());
}

export function canUseDevShortcuts(mode?: CcsEnvMode): boolean {
  return capabilities(mode).allowDevShortcuts;
}

export function canUseLocalSeedData(mode?: CcsEnvMode): boolean {
  return capabilities(mode).allowLocalSeedData;
}

export function apiUrl(overrides?: PublicEnvOverrides): string {
  return getPublicEnv(overrides).NEXT_PUBLIC_API_URL;
}

export function supabaseUrl(overrides?: PublicEnvOverrides): string {
  return getPublicEnv(overrides).NEXT_PUBLIC_SUPABASE_URL;
}

export function supabasePublishableKey(overrides?: PublicEnvOverrides): string {
  return getPublicEnv(overrides).NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
}

export function appIdentity(overrides?: RawAppIdentity): AppIdentity {
  return resolveAppIdentity({
    appName: overrides?.appName ?? readRawAppName(),
    orgName: overrides?.orgName ?? readRawOrgName(),
    supportEmail: overrides?.supportEmail ?? readRawSupportEmail(),
  });
}

export function appName(overrideRaw?: string): string {
  return appIdentity({ appName: overrideRaw }).appName;
}

export function orgName(overrideRaw?: string): string {
  return appIdentity({ orgName: overrideRaw }).orgName;
}

export function supportEmail(overrideRaw?: string): string {
  return appIdentity({ supportEmail: overrideRaw }).supportEmail;
}

export function seedMode(overrideRaw?: string, mode?: CcsEnvMode): SeedMode {
  return normalizeSeedMode(overrideRaw ?? readRawSeedMode(), mode ?? envMode());
}
