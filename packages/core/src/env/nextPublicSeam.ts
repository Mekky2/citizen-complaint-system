interface NextPublicProcessEnv {
  readonly CCS_ENV?: string | undefined;
  readonly NEXT_PUBLIC_CCS_ENV?: string | undefined;
  readonly NEXT_PUBLIC_API_URL?: string | undefined;
  readonly NEXT_PUBLIC_SUPABASE_URL?: string | undefined;
  readonly NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?: string | undefined;
}

declare const process: {
  readonly env: NextPublicProcessEnv;
};

export interface NextPublicRawEnv {
  readonly NEXT_PUBLIC_CCS_ENV: string | undefined;
  readonly NEXT_PUBLIC_API_URL: string | undefined;
  readonly NEXT_PUBLIC_SUPABASE_URL: string | undefined;
  readonly NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: string | undefined;
}

function normalizeRawEnvValue(value: string | undefined): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function readSafeEnvField(reader: () => string | undefined): string | undefined {
  try {
    return normalizeRawEnvValue(reader());
  } catch {
    return undefined;
  }
}

/**
 * Reads `NEXT_PUBLIC_*` environment variables via static dot notation ONLY so Next.js
 * client bundling (SWC/Turbopack/Webpack DefinePlugin) statically inlines every value.
 * Never refactor these reads to bracket notation `process.env['...']`.
 */
export function readNextPublicEnv(): NextPublicRawEnv {
  return {
    NEXT_PUBLIC_CCS_ENV: readSafeEnvField(() => process.env.NEXT_PUBLIC_CCS_ENV),
    NEXT_PUBLIC_API_URL: readSafeEnvField(() => process.env.NEXT_PUBLIC_API_URL),
    NEXT_PUBLIC_SUPABASE_URL: readSafeEnvField(() => process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: readSafeEnvField(
      () => process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
  };
}

/**
 * Reads the raw environment mode string, preferring server `CCS_ENV` when present and
 * falling back to the client-inlined `NEXT_PUBLIC_CCS_ENV`.
 */
export function readRawCcsEnvMode(): string | undefined {
  return (
    readSafeEnvField(() => process.env.CCS_ENV) ??
    readSafeEnvField(() => process.env.NEXT_PUBLIC_CCS_ENV)
  );
}
