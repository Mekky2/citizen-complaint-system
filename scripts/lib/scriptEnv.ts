import { type CcsEnvMode, loadCcsDotenv } from './dotenvSeam';

export interface ScriptEnv {
  readonly mode: CcsEnvMode;
  readonly rootDir: string;
  readonly loadedFiles: readonly string[];
  readonly supabaseUrl: string;
  readonly supabasePublishableKey: string;
  readonly supabaseSecretKey: string;
  readonly apiOrigin: string;
  readonly databaseUrl: string;
  readonly seedPassword: string;
}

export interface DryRunScriptEnv {
  readonly mode: CcsEnvMode;
  readonly rootDir: string;
  readonly loadedFiles: readonly string[];
  readonly supabaseUrl: string;
  readonly databaseUrl: string;
  readonly hasSupabaseSecretKey: boolean;
  readonly hasDatabaseUrl: boolean;
  readonly seedPasswordSource: 'env' | 'local-default';
}

const DEFAULT_DRY_RUN_SUPABASE_URL = 'http://127.0.0.1:54321';
const DEFAULT_DRY_RUN_API_ORIGIN = 'http://127.0.0.1:8000';
const DEFAULT_DRY_RUN_DATABASE_URL = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const DEFAULT_LOCAL_SEED_SECRET = 'LocalDemo!2026';

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isPlaceholderValue(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    lower.includes('replace_from_supabase_status') ||
    lower.includes('placeholder') ||
    lower === 'change-me'
  );
}

export function normalizePostgresUrl(rawUrl: string): string {
  return rawUrl
    .replace(/^postgresql\+[a-z0-9_]+:\/\//i, 'postgresql://')
    .replace(/^postgres\+[a-z0-9_]+:\/\//i, 'postgres://');
}

function isValidPostgresUrl(value: string): boolean {
  const normalized = normalizePostgresUrl(value);
  return /^postgres(ql)?:\/\/.+/.test(normalized);
}

function readEnvVar(key: string): string {
  const envMap: Record<string, string | undefined> = process.env;
  return (envMap[key] ?? '').trim();
}

/**
 * Loads and strictly validates script runtime configuration from the mode-isolated dotenv seam.
 * Never logs or includes secret values in error messages.
 */
export function loadScriptEnv(
  options: { readonly modeOverride?: string | undefined } = {},
): ScriptEnv {
  const loaded = loadCcsDotenv({ modeOverride: options.modeOverride });
  const errors: string[] = [];

  const supabaseUrl = readEnvVar('SUPABASE_URL') || readEnvVar('NEXT_PUBLIC_SUPABASE_URL');
  if (!supabaseUrl || !isValidHttpUrl(supabaseUrl)) {
    errors.push('SUPABASE_URL (or NEXT_PUBLIC_SUPABASE_URL): missing or invalid HTTP/HTTPS URL.');
  }

  const supabaseSecretKey = readEnvVar('SUPABASE_SECRET_KEY');
  if (!supabaseSecretKey || isPlaceholderValue(supabaseSecretKey)) {
    errors.push(
      'SUPABASE_SECRET_KEY: missing or still a placeholder. Run `bunx supabase status --agent no -o env` and set sb_secret_... in .env.',
    );
  } else if (!supabaseSecretKey.startsWith('sb_secret_')) {
    errors.push(
      'SUPABASE_SECRET_KEY: must use modern sb_secret_... format (legacy service keys are forbidden).',
    );
  }

  const rawDatabaseUrl = readEnvVar('DATABASE_URL');
  if (!rawDatabaseUrl || !isValidPostgresUrl(rawDatabaseUrl)) {
    errors.push(
      'DATABASE_URL: missing or invalid Postgres connection string (expected postgresql://...).',
    );
  }

  const explicitSeedPassword = readEnvVar('CCS_SEED_PASSWORD');
  if (!explicitSeedPassword && (loaded.mode === 'staging' || loaded.mode === 'production')) {
    errors.push(
      `CCS_SEED_PASSWORD: required in '${loaded.mode}' mode (no default password allowed outside dev/test).`,
    );
  }

  if (errors.length > 0) {
    throw new Error(
      `Script environment validation failed (CCS_ENV=${loaded.mode}):\n` +
        errors.map((err) => `  - ${err}`).join('\n'),
    );
  }

  const supabasePublishableKey =
    readEnvVar('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY') || readEnvVar('SUPABASE_PUBLISHABLE_KEY');

  const rawApiUrl = readEnvVar('NEXT_PUBLIC_API_URL') || readEnvVar('API_BASE_URL');
  const apiOrigin = isValidHttpUrl(rawApiUrl)
    ? rawApiUrl.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '')
    : DEFAULT_DRY_RUN_API_ORIGIN;

  return {
    mode: loaded.mode,
    rootDir: loaded.rootDir,
    loadedFiles: loaded.loadedFiles,
    supabaseUrl,
    supabasePublishableKey,
    supabaseSecretKey,
    apiOrigin,
    databaseUrl: normalizePostgresUrl(rawDatabaseUrl),
    seedPassword: explicitSeedPassword || DEFAULT_LOCAL_SEED_SECRET,
  };
}

/**
 * Best-effort environment inspection for `--dry-run` previews when `.env` secrets may be unset.
 */
export function tryLoadScriptEnv(
  options: { readonly modeOverride?: string | undefined } = {},
): DryRunScriptEnv {
  const loaded = loadCcsDotenv({ modeOverride: options.modeOverride });

  const rawSupabaseUrl = readEnvVar('SUPABASE_URL') || readEnvVar('NEXT_PUBLIC_SUPABASE_URL');
  const rawSecretKey = readEnvVar('SUPABASE_SECRET_KEY');
  const rawDatabaseUrl = readEnvVar('DATABASE_URL');
  const explicitSeedPassword = readEnvVar('CCS_SEED_PASSWORD');

  return {
    mode: loaded.mode,
    rootDir: loaded.rootDir,
    loadedFiles: loaded.loadedFiles,
    supabaseUrl: isValidHttpUrl(rawSupabaseUrl) ? rawSupabaseUrl : DEFAULT_DRY_RUN_SUPABASE_URL,
    databaseUrl: isValidPostgresUrl(rawDatabaseUrl)
      ? normalizePostgresUrl(rawDatabaseUrl)
      : DEFAULT_DRY_RUN_DATABASE_URL,
    hasSupabaseSecretKey:
      rawSecretKey.startsWith('sb_secret_') && !isPlaceholderValue(rawSecretKey),
    hasDatabaseUrl: isValidPostgresUrl(rawDatabaseUrl),
    seedPasswordSource: explicitSeedPassword.length > 0 ? 'env' : 'local-default',
  };
}
