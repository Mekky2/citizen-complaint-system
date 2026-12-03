import { type PublicEnv, PublicEnvSchema } from '../schemas';

export type PublicEnvOverrides = Partial<Record<keyof PublicEnv, string | undefined>>;

/**
 * Single centralized reader for Next.js `NEXT_PUBLIC_*` variables.
 * Fails fast on missing or invalid values (never prints secret values).
 */
export function getPublicEnv(overrides?: PublicEnvOverrides): PublicEnv {
  const raw: Record<keyof PublicEnv, string | undefined> = {
    NEXT_PUBLIC_API_URL: overrides?.NEXT_PUBLIC_API_URL ?? process.env['NEXT_PUBLIC_API_URL'],
    NEXT_PUBLIC_SUPABASE_URL:
      overrides?.NEXT_PUBLIC_SUPABASE_URL ?? process.env['NEXT_PUBLIC_SUPABASE_URL'],
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:
      overrides?.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      process.env['NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'],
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
