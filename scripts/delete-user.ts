import { SQL } from 'bun';
import { loadScriptEnv, tryLoadScriptEnv } from './lib/scriptEnv';
import { type AdminSupabaseClient, createSupabaseAdminClient } from './lib/supabaseAdmin';

interface ParsedArgs {
  help: boolean;
  dryRun: boolean;
  hard: boolean;
  email: string;
  id: string;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function printHelp(): void {
  console.log(`Usage: bun run scripts/delete-user.ts [options]

Safely deactivates (default) or permanently deletes (--hard) a user via Supabase Auth Admin API
using SUPABASE_SECRET_KEY, and marks \`user_profile.is_active = false\` when reachable.

Options:
  --email=<email>   Target user email
  --id=<uuid>       Target Supabase auth.users UUID
  --hard            Permanently delete user from Supabase Auth (default: soft-deactivate)
  --dry-run         Print planned operation without mutating Auth or Postgres
  --help, -h        Show this help message

Examples:
  bun run scripts/delete-user.ts --email=roads.reviewer@civic.local
  bun run scripts/delete-user.ts --email=roads.reviewer@civic.local --hard --dry-run
`);
}

function getArg(argv: readonly string[], flag: string): string {
  const eq = argv.find((a) => a.startsWith(`--${flag}=`));
  if (eq) {
    return eq.slice(flag.length + 3).trim();
  }
  const idx = argv.indexOf(`--${flag}`);
  if (idx >= 0) {
    const next = argv[idx + 1];
    if (next && !next.startsWith('--')) {
      return next.trim();
    }
  }
  return '';
}

function hasFlag(argv: readonly string[], flag: string): boolean {
  return argv.includes(`--${flag}`);
}

function parseCliArgs(argv: readonly string[]): ParsedArgs {
  const help = hasFlag(argv, 'help') || argv.includes('-h');
  if (help) {
    return { help: true, dryRun: false, hard: false, email: '', id: '' };
  }

  const email = getArg(argv, 'email').toLowerCase();
  const id = getArg(argv, 'id');
  if (!email && !id) {
    throw new Error('Provide either --email=<email> or --id=<uuid>.');
  }
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`Invalid --email '${email}'.`);
  }
  if (id && !UUID_REGEX.test(id)) {
    throw new Error(`Invalid --id '${id}'. Expected UUID.`);
  }

  return {
    help: false,
    dryRun: hasFlag(argv, 'dry-run'),
    hard: hasFlag(argv, 'hard'),
    email,
    id,
  };
}

async function resolveUser(
  supabase: AdminSupabaseClient,
  email: string,
  id: string,
): Promise<{
  readonly id: string;
  readonly email: string | undefined;
  readonly appMetadata: Record<string, unknown>;
}> {
  if (id) {
    const { data, error } = await supabase.auth.admin.getUserById(id);
    if (error || !data.user) {
      throw new Error(`User id '${id}' not found: ${error?.message ?? 'missing'}`);
    }
    return {
      id: data.user.id,
      email: data.user.email,
      appMetadata: (data.user.app_metadata ?? {}) as Record<string, unknown>,
    };
  }

  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      throw new Error(`Supabase Auth listUsers failed: ${error.message}`);
    }
    const users = data.users ?? [];
    const hit = users.find((u) => (u.email ?? '').toLowerCase() === email);
    if (hit) {
      return {
        id: hit.id,
        email: hit.email,
        appMetadata: (hit.app_metadata ?? {}) as Record<string, unknown>,
      };
    }
    if (users.length < 200) {
      break;
    }
  }

  throw new Error(`User with email '${email}' not found in Supabase Auth.`);
}

async function tryDeactivateUserProfile(databaseUrl: string, userId: string): Promise<string> {
  const sql = new SQL(databaseUrl);
  try {
    const tables = await sql<{ table_name: string }[]>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'user_profile'
    `;
    if (tables.length === 0) {
      return 'Skipped user_profile update (`user_profile` table not present yet).';
    }
    await sql`
      UPDATE user_profile
      SET is_active = false
      WHERE id = ${userId}::uuid
    `;
    return `Marked user_profile.is_active = false for ${userId}.`;
  } catch (err) {
    return `Warning: could not update user_profile (${err instanceof Error ? err.message : String(err)}).`;
  } finally {
    await sql.close();
  }
}

async function main(): Promise<void> {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printHelp();
    return;
  }

  const modeLabel = args.hard ? 'HARD DELETE' : 'SOFT DEACTIVATE';
  const targetLabel = args.id ? `id=${args.id}` : `email=${args.email}`;

  if (args.dryRun) {
    const dryEnv = tryLoadScriptEnv();
    console.log(`[DRY-RUN] delete-user (${modeLabel})`);
    console.log(`  CCS_ENV: ${dryEnv.mode}`);
    console.log(`  Supabase URL: ${dryEnv.supabaseUrl}`);
    console.log(`  Target: ${targetLabel}`);
    console.log(
      args.hard
        ? '  Action: admin.deleteUser(id) + mark user_profile.is_active = false'
        : '  Action: admin.updateUserById(id, { ban_duration: "876000h", app_metadata.is_active: false }) + mark user_profile.is_active = false',
    );
    return;
  }

  const env = loadScriptEnv();
  const supabase = createSupabaseAdminClient(env);
  const target = await resolveUser(supabase, args.email, args.id);

  if (args.hard) {
    const { error } = await supabase.auth.admin.deleteUser(target.id);
    if (error) {
      throw new Error(`Hard delete failed: ${error.message}`);
    }
    console.log(
      `Hard-deleted Supabase Auth user '${target.email ?? target.id}' (id=${target.id}).`,
    );
  } else {
    const { error } = await supabase.auth.admin.updateUserById(target.id, {
      ban_duration: '876000h',
      app_metadata: {
        ...target.appMetadata,
        is_active: false,
      },
    });
    if (error) {
      throw new Error(`Deactivation failed: ${error.message}`);
    }
    console.log(
      `Soft-deactivated Supabase Auth user '${target.email ?? target.id}' (id=${target.id}).`,
    );
  }

  const dbNote = await tryDeactivateUserProfile(env.databaseUrl, target.id);
  console.log(dbNote);
}

main().catch((err) => {
  console.error(`delete-user failed: ${err instanceof Error ? err.message : String(err)}`);
  process.exitCode = 1;
});
