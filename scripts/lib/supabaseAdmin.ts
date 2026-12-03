import {
  createClient,
  type SupabaseClient,
} from '../../packages/core/node_modules/@supabase/supabase-js';
import type { ScriptEnv } from './scriptEnv';

export type AdminSupabaseClient = SupabaseClient;

/**
 * Creates a server-only Supabase Admin client using `SUPABASE_SECRET_KEY` (`sb_secret_...`).
 * Never persists sessions or uses legacy keys.
 */
export function createSupabaseAdminClient(
  env: Pick<ScriptEnv, 'supabaseUrl' | 'supabaseSecretKey'>,
): AdminSupabaseClient {
  return createClient(env.supabaseUrl, env.supabaseSecretKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
