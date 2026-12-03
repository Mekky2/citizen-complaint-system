import { assertNever } from '../types';

/**
 * Closed set of runtime modes supported across `@ccs/core` and Next.js frontends.
 */
export const CCS_ENV_MODES = ['dev', 'test', 'staging', 'production'] as const;
export type CcsEnvMode = (typeof CCS_ENV_MODES)[number];

/**
 * Runtime behavioral capabilities derived solely from `CcsEnvMode`.
 */
export interface EnvCapabilities {
  readonly mode: CcsEnvMode;
  readonly isProductionBehavior: boolean;
  readonly isLocalRuntime: boolean;
  readonly allowDevShortcuts: boolean;
  readonly allowTestMocks: boolean;
  readonly allowLocalSeedData: boolean;
  readonly enforceAuthRateLimit: boolean;
  readonly exposeErrorDebug: boolean;
}

export function isCcsEnvMode(value: string): value is CcsEnvMode {
  return (CCS_ENV_MODES as readonly string[]).includes(value);
}

/**
 * Normalizes a raw `CCS_ENV` / `NEXT_PUBLIC_CCS_ENV` string into a canonical `CcsEnvMode`.
 * Empty or unset values default to `'dev'` for local-first DX; unknown non-empty values fail fast.
 */
export function normalizeCcsEnvMode(raw: string | undefined): CcsEnvMode {
  if (raw === undefined) {
    return 'dev';
  }
  const normalized = raw.trim().toLowerCase();
  if (normalized.length === 0) {
    return 'dev';
  }
  switch (normalized) {
    case 'dev':
    case 'development':
    case 'local':
      return 'dev';
    case 'test':
    case 'testing':
      return 'test';
    case 'staging':
    case 'stage':
      return 'staging';
    case 'prod':
    case 'production':
      return 'production';
    default:
      throw new Error(
        `Invalid CCS environment mode "${raw}". Expected one of: ${CCS_ENV_MODES.join(', ')}.`,
      );
  }
}

/**
 * Resolves security, shortcut, and debugging capabilities for a given `CcsEnvMode`.
 */
export function resolveEnvCapabilities(mode: CcsEnvMode): EnvCapabilities {
  switch (mode) {
    case 'dev':
      return {
        mode: 'dev',
        isProductionBehavior: false,
        isLocalRuntime: true,
        allowDevShortcuts: true,
        allowTestMocks: false,
        allowLocalSeedData: true,
        enforceAuthRateLimit: false,
        exposeErrorDebug: true,
      };
    case 'test':
      return {
        mode: 'test',
        isProductionBehavior: false,
        isLocalRuntime: true,
        allowDevShortcuts: true,
        allowTestMocks: true,
        allowLocalSeedData: true,
        enforceAuthRateLimit: false,
        exposeErrorDebug: true,
      };
    case 'staging':
      return {
        mode: 'staging',
        isProductionBehavior: true,
        isLocalRuntime: false,
        allowDevShortcuts: false,
        allowTestMocks: false,
        allowLocalSeedData: false,
        enforceAuthRateLimit: true,
        exposeErrorDebug: false,
      };
    case 'production':
      return {
        mode: 'production',
        isProductionBehavior: true,
        isLocalRuntime: false,
        allowDevShortcuts: false,
        allowTestMocks: false,
        allowLocalSeedData: false,
        enforceAuthRateLimit: true,
        exposeErrorDebug: false,
      };
    default:
      return assertNever(mode);
  }
}
